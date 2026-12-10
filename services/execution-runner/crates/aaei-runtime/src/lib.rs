use aaei_evaluator::{aggregate_verdict, evaluate_test_verdict};
use aaei_protocol::{
    ExecutionFailureCategory, ExecutionLanguage, ExecutionProtocolErrorCode, ExecutionVerdict,
    OutputComparator, RunnerAggregateMetrics, RunnerCompileOutcome, RunnerCompilerVersionInfo,
    RunnerExecuteRequest, RunnerExecuteResponse, RunnerInfraError, RunnerResultStatus,
    RunnerTestCaseOutcome, TestCaseVisibility, EXECUTION_PROTOCOL_VERSION,
};
use aaei_sandbox::{run_in_sandbox, SandboxError, SandboxOutcome, SandboxSpec};
use serde::Deserialize;
use std::collections::HashMap;
use std::process::Command;
use tokio::sync::watch;

const REGISTRY_JSON: &str = include_str!("../../../../packages/language-registry/registry.v1.json");

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LanguageRuntimeProfile {
    pub language: ExecutionLanguage,
    pub display_name: String,
    pub enabled: bool,
    pub source_file_name: String,
    pub artifact_file_name: Option<String>,
    pub compiler_binary: Option<String>,
    pub compile_args: Vec<String>,
    pub runtime_binary: String,
    pub runtime_args: Vec<String>,
    pub version_probe_args: Vec<String>,
    pub default_time_limit_ms: u32,
    pub default_compile_timeout_ms: u32,
    pub default_memory_limit_mb: u32,
    pub compile_memory_limit_mb: u32,
    pub compile_max_processes: u32,
    pub runtime_max_processes: u32,
}

#[derive(Debug, Deserialize)]
struct RegistryManifest {
    version: String,
    languages: Vec<LanguageRuntimeProfile>,
}

pub struct RuntimeRegistry {
    pub version: String,
    profiles: HashMap<ExecutionLanguage, LanguageRuntimeProfile>,
}

impl RuntimeRegistry {
    pub fn load() -> Self {
        let manifest: RegistryManifest =
            serde_json::from_str(REGISTRY_JSON).expect("Valid registry.v1.json");
        let mut profiles = HashMap::new();
        for profile in manifest.languages {
            profiles.insert(profile.language, profile);
        }
        Self {
            version: manifest.version,
            profiles,
        }
    }

    pub fn get(&self, language: ExecutionLanguage) -> Option<&LanguageRuntimeProfile> {
        self.profiles.get(&language).filter(|p| p.enabled)
    }

    pub fn probe_installed_runtimes(&self) -> Vec<RunnerCompilerVersionInfo> {
        let mut out = Vec::new();
        for profile in self.profiles.values() {
            if !profile.enabled {
                continue;
            }
            let binary = profile
                .compiler_binary
                .as_deref()
                .unwrap_or(&profile.runtime_binary);
            let probe = Command::new(binary)
                .args(&profile.version_probe_args)
                .output();
            let (available, compiler_version) = match probe {
                Ok(res) if res.status.success() => {
                    let stdout = String::from_utf8_lossy(&res.stdout);
                    let stderr = String::from_utf8_lossy(&res.stderr);
                    let first_line = stdout
                        .lines()
                        .chain(stderr.lines())
                        .find(|l| !l.trim().is_empty())
                        .unwrap_or("available")
                        .trim()
                        .to_string();
                    (true, first_line)
                }
                _ => (false, "unavailable".to_string()),
            };
            out.push(RunnerCompilerVersionInfo {
                language: profile.language,
                compiler_version,
                available,
            });
        }
        out
    }
}

pub fn resolve_runtime_args(profile: &LanguageRuntimeProfile, memory_limit_mb: u32) -> Vec<String> {
    let mem_str = memory_limit_mb.clamp(16, 1024).to_string();
    profile
        .runtime_args
        .iter()
        .map(|arg| arg.replace("{memoryLimitMb}", &mem_str))
        .collect()
}

pub fn sanitize_diagnostic(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len().min(16_384));
    for line in raw.lines() {
        let cleaned = if let Some(idx) = line.find("/tmp/aaei-") {
            let suffix_start = line[idx..]
                .find('/')
                .and_then(|_| line[idx + 5..].find('/').map(|p| idx + 5 + p))
                .unwrap_or(line.len());
            format!("{}/sandbox{}", &line[..idx], &line[suffix_start..])
        } else {
            line.to_string()
        };
        if out.len() + cleaned.len() + 1 > 16_384 {
            out.push_str("\n[truncated]");
            break;
        }
        if !out.is_empty() {
            out.push('\n');
        }
        out.push_str(&cleaned);
    }
    out
}

pub fn map_sandbox_outcome_to_verdict(outcome: &SandboxOutcome) -> ExecutionVerdict {
    if outcome.timed_out {
        return ExecutionVerdict::TimeLimitExceeded;
    }
    if outcome.oom_killed {
        return ExecutionVerdict::MemoryLimitExceeded;
    }
    if outcome.output_limit_exceeded {
        return ExecutionVerdict::OutputLimitExceeded;
    }
    if outcome.exit_code != Some(0) || outcome.signal.is_some() {
        return ExecutionVerdict::RuntimeError;
    }
    ExecutionVerdict::Accepted
}

fn infra_error_response(
    execution_id: String,
    runner_id: String,
    total_tests: u32,
    code: ExecutionProtocolErrorCode,
    message: impl Into<String>,
) -> RunnerExecuteResponse {
    RunnerExecuteResponse {
        protocol_version: EXECUTION_PROTOCOL_VERSION.to_string(),
        execution_id,
        runner_id,
        status: RunnerResultStatus::InfraError,
        verdict: None,
        compile: RunnerCompileOutcome {
            succeeded: false,
            duration_ms: 0,
            output: String::new(),
        },
        test_results: vec![],
        aggregate: RunnerAggregateMetrics {
            passed_tests: 0,
            total_tests,
            execution_time_ms: 0,
            peak_memory_kb: None,
        },
        infra_error: Some(RunnerInfraError {
            category: ExecutionFailureCategory::SandboxInfraError,
            code,
            message: message.into(),
            retryable: true,
        }),
    }
}

pub async fn execute_job(
    registry: &RuntimeRegistry,
    runner_id: &str,
    req: RunnerExecuteRequest,
    cancel_rx: watch::Receiver<bool>,
) -> RunnerExecuteResponse {
    let Some(profile) = registry.get(req.language) else {
        return infra_error_response(
            req.execution_id,
            runner_id.to_string(),
            req.test_cases.len() as u32,
            ExecutionProtocolErrorCode::InvalidLanguage,
            "Requested programming language is not enabled on this runner.",
        );
    };

    let limits = req.limits.clone().clamp_to_server_bounds();
    let mut compile_outcome = RunnerCompileOutcome {
        succeeded: true,
        duration_ms: 0,
        output: String::new(),
    };

    // Compile stage for compiled languages
    if let Some(compiler) = &profile.compiler_binary {
        let compile_spec = SandboxSpec {
            execution_id: req.execution_id.clone(),
            command: compiler.clone(),
            args: profile.compile_args.clone(),
            stdin: String::new(),
            files: vec![(profile.source_file_name.clone(), req.source_code.clone())],
            binary_files: vec![],
            time_limit_ms: limits.compile_timeout_ms,
            memory_limit_mb: profile.compile_memory_limit_mb,
            output_limit_bytes: limits.output_limit_bytes,
            max_processes: profile.compile_max_processes,
        };

        match run_in_sandbox(compile_spec, cancel_rx.clone()).await {
            Ok(out) if out.cancelled => {
                return RunnerExecuteResponse {
                    protocol_version: EXECUTION_PROTOCOL_VERSION.to_string(),
                    execution_id: req.execution_id,
                    runner_id: runner_id.to_string(),
                    status: RunnerResultStatus::Cancelled,
                    verdict: None,
                    compile: RunnerCompileOutcome {
                        succeeded: false,
                        duration_ms: out.wall_time_ms,
                        output: String::new(),
                    },
                    test_results: vec![],
                    aggregate: RunnerAggregateMetrics {
                        passed_tests: 0,
                        total_tests: req.test_cases.len() as u32,
                        execution_time_ms: 0,
                        peak_memory_kb: out.peak_memory_kb,
                    },
                    infra_error: None,
                };
            }
            Ok(out) if out.timed_out || out.exit_code != Some(0) => {
                let msg = if out.timed_out {
                    "Compilation timed out.".to_string()
                } else {
                    sanitize_diagnostic(&format!("{}{}", out.stderr, out.stdout))
                };
                return RunnerExecuteResponse {
                    protocol_version: EXECUTION_PROTOCOL_VERSION.to_string(),
                    execution_id: req.execution_id,
                    runner_id: runner_id.to_string(),
                    status: RunnerResultStatus::Completed,
                    verdict: Some(ExecutionVerdict::CompilationError),
                    compile: RunnerCompileOutcome {
                        succeeded: false,
                        duration_ms: out.wall_time_ms,
                        output: msg,
                    },
                    test_results: vec![],
                    aggregate: RunnerAggregateMetrics {
                        passed_tests: 0,
                        total_tests: req.test_cases.len() as u32,
                        execution_time_ms: 0,
                        peak_memory_kb: out.peak_memory_kb,
                    },
                    infra_error: None,
                };
            }
            Ok(out) => {
                compile_outcome = RunnerCompileOutcome {
                    succeeded: true,
                    duration_ms: out.wall_time_ms,
                    output: sanitize_diagnostic(&out.stderr),
                };
            }
            Err(SandboxError::UnsupportedHostOs(msg)) => {
                return infra_error_response(
                    req.execution_id,
                    runner_id.to_string(),
                    req.test_cases.len() as u32,
                    ExecutionProtocolErrorCode::SandboxBootFailed,
                    msg,
                );
            }
            Err(e) => {
                return infra_error_response(
                    req.execution_id,
                    runner_id.to_string(),
                    req.test_cases.len() as u32,
                    ExecutionProtocolErrorCode::SandboxBootFailed,
                    e.to_string(),
                );
            }
        }
    }

    // Runtime stage: single quick run or evaluated test-case batch
    let runtime_args = resolve_runtime_args(profile, limits.memory_limit_mb);
    let runtime_max_procs = limits.max_processes.min(profile.runtime_max_processes);

    struct EvalCase {
        id: String,
        sort_order: i32,
        visibility: TestCaseVisibility,
        input: String,
        expected_output: Option<String>,
        comparator: OutputComparator,
        float_tolerance: Option<f64>,
    }

    let run_inputs: Vec<EvalCase> = if req.test_cases.is_empty() {
        vec![EvalCase {
            id: "quick-run".to_string(),
            sort_order: 1,
            visibility: TestCaseVisibility::Sample,
            input: req.stdin.clone().unwrap_or_default(),
            expected_output: None,
            comparator: OutputComparator::WhitespaceNormalized,
            float_tolerance: None,
        }]
    } else {
        req.test_cases
            .iter()
            .map(|tc| EvalCase {
                id: tc.id.clone(),
                sort_order: tc.sort_order,
                visibility: tc.visibility,
                input: tc.input.clone(),
                expected_output: Some(tc.expected_output.clone()),
                comparator: tc.comparator,
                float_tolerance: tc.float_tolerance,
            })
            .collect()
    };

    let mut outcomes = Vec::with_capacity(run_inputs.len());
    let mut total_time_ms = 0u64;
    let mut peak_mem_kb: Option<u64> = None;

    for tc in run_inputs {
        let spec = SandboxSpec {
            execution_id: req.execution_id.clone(),
            command: profile.runtime_binary.clone(),
            args: runtime_args.clone(),
            stdin: tc.input,
            files: vec![(profile.source_file_name.clone(), req.source_code.clone())],
            binary_files: vec![],
            time_limit_ms: limits.time_limit_ms,
            memory_limit_mb: limits.memory_limit_mb,
            output_limit_bytes: limits.output_limit_bytes,
            max_processes: runtime_max_procs,
        };

        match run_in_sandbox(spec, cancel_rx.clone()).await {
            Ok(out) if out.cancelled => {
                return RunnerExecuteResponse {
                    protocol_version: EXECUTION_PROTOCOL_VERSION.to_string(),
                    execution_id: req.execution_id,
                    runner_id: runner_id.to_string(),
                    status: RunnerResultStatus::Cancelled,
                    verdict: None,
                    compile: compile_outcome,
                    test_results: outcomes,
                    aggregate: RunnerAggregateMetrics {
                        passed_tests: 0,
                        total_tests: req.test_cases.len() as u32,
                        execution_time_ms: total_time_ms,
                        peak_memory_kb: peak_mem_kb,
                    },
                    infra_error: None,
                };
            }
            Ok(out) => {
                let runtime_verdict = map_sandbox_outcome_to_verdict(&out);
                let verdict = match tc.expected_output.as_deref() {
                    Some(expected) => evaluate_test_verdict(
                        runtime_verdict,
                        &out.stdout,
                        expected,
                        tc.comparator,
                        tc.float_tolerance,
                        None,
                    ),
                    None => runtime_verdict,
                };
                total_time_ms += out.wall_time_ms;
                if let Some(m) = out.peak_memory_kb {
                    peak_mem_kb = Some(peak_mem_kb.map_or(m, |cur| cur.max(m)));
                }
                let is_hidden = tc.visibility == TestCaseVisibility::Hidden;
                outcomes.push(RunnerTestCaseOutcome {
                    id: tc.id,
                    sort_order: tc.sort_order,
                    visibility: tc.visibility,
                    verdict,
                    execution_time_ms: out.wall_time_ms,
                    memory_used_kb: out.peak_memory_kb,
                    exit_code: out.exit_code,
                    signal: out.signal,
                    stdout: if is_hidden { String::new() } else { out.stdout },
                    stderr: if is_hidden { String::new() } else { sanitize_diagnostic(&out.stderr) },
                });
                if req.fail_fast && verdict != ExecutionVerdict::Accepted {
                    break;
                }
            }
            Err(e) => {
                return infra_error_response(
                    req.execution_id,
                    runner_id.to_string(),
                    req.test_cases.len() as u32,
                    ExecutionProtocolErrorCode::SandboxBootFailed,
                    e.to_string(),
                );
            }
        }
    }

    let final_verdict = aggregate_verdict(&outcomes);
    let passed = outcomes
        .iter()
        .filter(|o| o.verdict == ExecutionVerdict::Accepted)
        .count() as u32;

    RunnerExecuteResponse {
        protocol_version: EXECUTION_PROTOCOL_VERSION.to_string(),
        execution_id: req.execution_id,
        runner_id: runner_id.to_string(),
        status: RunnerResultStatus::Completed,
        verdict: Some(final_verdict),
        compile: compile_outcome,
        test_results: outcomes,
        aggregate: RunnerAggregateMetrics {
            passed_tests: passed,
            total_tests: req.test_cases.len().max(1) as u32,
            execution_time_ms: total_time_ms,
            peak_memory_kb: peak_mem_kb,
        },
        infra_error: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn loads_centralized_registry_and_resolves_memory_flags() {
        let reg = RuntimeRegistry::load();
        assert_eq!(reg.version, "1.0.0");
        assert!(reg.get(ExecutionLanguage::Cpp).is_some());
        assert!(reg.get(ExecutionLanguage::Python).is_some());
        assert!(reg.get(ExecutionLanguage::Rust).is_none());

        let java = reg.get(ExecutionLanguage::Java).unwrap();
        let args = resolve_runtime_args(java, 384);
        assert!(args.iter().any(|a| a == "-Xmx384m"));
    }

    #[test]
    fn maps_sandbox_outcomes_accurately() {
        let base = SandboxOutcome {
            exit_code: Some(0),
            signal: None,
            timed_out: false,
            cancelled: false,
            oom_killed: false,
            output_limit_exceeded: false,
            wall_time_ms: 15,
            peak_memory_kb: Some(1024),
            stdout: String::new(),
            stderr: String::new(),
        };
        assert_eq!(map_sandbox_outcome_to_verdict(&base), ExecutionVerdict::Accepted);

        let mut tle = base.clone();
        tle.timed_out = true;
        assert_eq!(map_sandbox_outcome_to_verdict(&tle), ExecutionVerdict::TimeLimitExceeded);

        let mut mle = base.clone();
        mle.oom_killed = true;
        assert_eq!(map_sandbox_outcome_to_verdict(&mle), ExecutionVerdict::MemoryLimitExceeded);

        let mut ole = base.clone();
        ole.output_limit_exceeded = true;
        assert_eq!(map_sandbox_outcome_to_verdict(&ole), ExecutionVerdict::OutputLimitExceeded);

        let mut re = base;
        re.exit_code = Some(1);
        assert_eq!(map_sandbox_outcome_to_verdict(&re), ExecutionVerdict::RuntimeError);
    }

    #[test]
    fn redacts_internal_sandbox_paths() {
        let cleaned = sanitize_diagnostic("/tmp/aaei-sbx-99/main.cpp:3: error");
        assert_eq!(cleaned, "/sandbox/main.cpp:3: error");
    }
}
