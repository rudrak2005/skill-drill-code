use serde::{Deserialize, Serialize};

pub const EXECUTION_PROTOCOL_VERSION: &str = "aaei/v1";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ExecutionMode {
    QuickRun,
    Submission,
    ContestSubmission,
    SimulationRun,
    SimulationSubmission,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ExecutionLanguage {
    Cpp,
    Cpp20,
    C,
    Python,
    Java,
    Javascript,
    Rust,
    Go,
    Csharp,
    Kotlin,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum DurableJobStatus {
    Queued,
    Processing,
    Completed,
    Failed,
    Cancelled,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ExecutionPhase {
    Queued,
    Assigned,
    Compiling,
    Running,
    Testing,
    Completed,
    Failed,
    Cancelled,
}

impl ExecutionPhase {
    pub fn is_terminal(self) -> bool {
        matches!(
            self,
            Self::Completed | Self::Failed | Self::Cancelled
        )
    }

    pub fn can_transition_to(self, next: Self) -> bool {
        match self {
            Self::Queued => matches!(next, Self::Assigned | Self::Cancelled | Self::Failed),
            Self::Assigned => matches!(
                next,
                Self::Compiling | Self::Running | Self::Testing | Self::Queued | Self::Cancelled | Self::Failed
            ),
            Self::Compiling => matches!(
                next,
                Self::Running | Self::Testing | Self::Completed | Self::Queued | Self::Cancelled | Self::Failed
            ),
            Self::Running => matches!(next, Self::Completed | Self::Queued | Self::Cancelled | Self::Failed),
            Self::Testing => matches!(next, Self::Completed | Self::Queued | Self::Cancelled | Self::Failed),
            Self::Completed | Self::Failed | Self::Cancelled => false,
        }
    }

    pub fn to_durable_status(self) -> DurableJobStatus {
        match self {
            Self::Queued => DurableJobStatus::Queued,
            Self::Assigned | Self::Compiling | Self::Running | Self::Testing => {
                DurableJobStatus::Processing
            }
            Self::Completed => DurableJobStatus::Completed,
            Self::Failed => DurableJobStatus::Failed,
            Self::Cancelled => DurableJobStatus::Cancelled,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ExecutionVerdict {
    Accepted,
    WrongAnswer,
    CompilationError,
    TimeLimitExceeded,
    MemoryLimitExceeded,
    RuntimeError,
    OutputLimitExceeded,
    InternalError,
}

impl ExecutionVerdict {
    pub fn precedence(self) -> u8 {
        match self {
            Self::InternalError => 100,
            Self::CompilationError => 90,
            Self::TimeLimitExceeded => 80,
            Self::MemoryLimitExceeded => 70,
            Self::OutputLimitExceeded => 60,
            Self::RuntimeError => 50,
            Self::WrongAnswer => 40,
            Self::Accepted => 10,
        }
    }

    pub fn short_code(self) -> VerdictShortCode {
        match self {
            Self::Accepted => VerdictShortCode::Ac,
            Self::WrongAnswer => VerdictShortCode::Wa,
            Self::CompilationError => VerdictShortCode::Ce,
            Self::TimeLimitExceeded => VerdictShortCode::Tle,
            Self::MemoryLimitExceeded => VerdictShortCode::Mle,
            Self::RuntimeError => VerdictShortCode::Re,
            Self::OutputLimitExceeded => VerdictShortCode::Ole,
            Self::InternalError => VerdictShortCode::Ie,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "UPPERCASE")]
pub enum VerdictShortCode {
    Ac,
    Wa,
    Ce,
    Tle,
    Mle,
    Re,
    Ole,
    Ie,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ExecutionFailureCategory {
    UserCodeVerdict,
    ValidationError,
    RateLimitError,
    CapacityError,
    SandboxInfraError,
    RunnerCommunicationError,
    TimeoutInfraError,
    Cancelled,
}

impl ExecutionFailureCategory {
    pub fn is_retryable(self) -> bool {
        matches!(
            self,
            Self::SandboxInfraError | Self::RunnerCommunicationError | Self::TimeoutInfraError
        )
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ExecutionProtocolErrorCode {
    InvalidRequest,
    InvalidLanguage,
    PayloadTooLarge,
    InvalidIdempotencyKey,
    IdempotencyConflict,
    ProblemNotFound,
    ContestInactive,
    RateLimited,
    ExecutionQueueOverloaded,
    ExecutionNotCancellable,
    SandboxBootFailed,
    CompilerUnavailable,
    RunnerUnreachable,
    RunnerTimeout,
    RunnerAuthFailed,
    InternalError,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum TestCaseVisibility {
    Sample,
    Hidden,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum OutputComparator {
    Exact,
    WhitespaceNormalized,
    FloatTolerance,
    CustomChecker,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum CancellationReason {
    UserRequested,
    ClientDisconnected,
    TimeoutWatchdog,
    AdminAbort,
    WorkerShutdown,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExecutionResourceLimits {
    pub time_limit_ms: u32,
    pub compile_timeout_ms: u32,
    pub memory_limit_mb: u32,
    pub output_limit_bytes: u32,
    pub max_processes: u32,
}

impl ExecutionResourceLimits {
    pub fn clamp_to_server_bounds(self) -> Self {
        Self {
            time_limit_ms: self.time_limit_ms.clamp(200, 15_000),
            compile_timeout_ms: self.compile_timeout_ms.clamp(1_000, 30_000),
            memory_limit_mb: self.memory_limit_mb.clamp(16, 1_024),
            output_limit_bytes: self.output_limit_bytes.clamp(1_024, 262_144),
            max_processes: self.max_processes.clamp(1, 128),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunnerTestCaseSpec {
    pub id: String,
    pub sort_order: i32,
    pub visibility: TestCaseVisibility,
    pub input: String,
    pub expected_output: String,
    pub comparator: OutputComparator,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub float_tolerance: Option<f64>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunnerExecuteRequest {
    pub protocol_version: String,
    pub execution_id: String,
    pub job_id: String,
    pub mode: ExecutionMode,
    pub language: ExecutionLanguage,
    pub source_code: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stdin: Option<String>,
    pub limits: ExecutionResourceLimits,
    pub test_cases: Vec<RunnerTestCaseSpec>,
    pub fail_fast: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunnerCompileOutcome {
    pub succeeded: bool,
    pub duration_ms: u64,
    pub output: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunnerTestCaseOutcome {
    pub id: String,
    pub sort_order: i32,
    pub visibility: TestCaseVisibility,
    pub verdict: ExecutionVerdict,
    pub execution_time_ms: u64,
    pub memory_used_kb: Option<u64>,
    pub exit_code: Option<i32>,
    pub signal: Option<String>,
    pub stdout: String,
    pub stderr: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunnerAggregateMetrics {
    pub passed_tests: u32,
    pub total_tests: u32,
    pub execution_time_ms: u64,
    pub peak_memory_kb: Option<u64>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunnerInfraError {
    pub category: ExecutionFailureCategory,
    pub code: ExecutionProtocolErrorCode,
    pub message: String,
    pub retryable: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum RunnerResultStatus {
    Completed,
    Cancelled,
    InfraError,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunnerExecuteResponse {
    pub protocol_version: String,
    pub execution_id: String,
    pub runner_id: String,
    pub status: RunnerResultStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub verdict: Option<ExecutionVerdict>,
    pub compile: RunnerCompileOutcome,
    pub test_results: Vec<RunnerTestCaseOutcome>,
    pub aggregate: RunnerAggregateMetrics,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub infra_error: Option<RunnerInfraError>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunnerCancelRequest {
    pub protocol_version: String,
    pub execution_id: String,
    pub reason: CancellationReason,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunnerCancelResponse {
    pub protocol_version: String,
    pub execution_id: String,
    pub found: bool,
    pub terminated: bool,
    pub killed_processes: u32,
    pub cgroup_destroyed: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunnerCompilerVersionInfo {
    pub language: ExecutionLanguage,
    pub compiler_version: String,
    pub available: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunnerHealthResponse {
    pub protocol_version: String,
    pub runner_id: String,
    pub status: String,
    pub cgroup_v2_enabled: bool,
    pub namespaces_enabled: bool,
    pub seccomp_enabled: bool,
    pub active_sandboxes: u32,
    pub max_concurrent_sandboxes: u32,
    pub languages: Vec<RunnerCompilerVersionInfo>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExecutionStatusEvent {
    pub protocol_version: String,
    pub event_id: String,
    pub execution_id: String,
    pub sequence: u64,
    pub timestamp: String,
    pub phase: ExecutionPhase,
    pub durable_status: DurableJobStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub message: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub compile_time_ms: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub completed_tests: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub total_tests: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub verdict: Option<ExecutionVerdict>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub short_verdict: Option<VerdictShortCode>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub execution_time_ms: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub memory_used_kb: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub submission_id: Option<String>,
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde::Deserialize;

    #[derive(Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct ParityFixtures {
        runner_execute_request: RunnerExecuteRequest,
        runner_execute_response: RunnerExecuteResponse,
        runner_cancel_request: RunnerCancelRequest,
        runner_cancel_response: RunnerCancelResponse,
        execution_status_event: ExecutionStatusEvent,
    }

    #[test]
    fn phase_transitions_enforce_terminal_invariants() {
        assert!(ExecutionPhase::Queued.can_transition_to(ExecutionPhase::Assigned));
        assert!(ExecutionPhase::Compiling.can_transition_to(ExecutionPhase::Testing));
        assert!(!ExecutionPhase::Completed.can_transition_to(ExecutionPhase::Running));
        assert!(!ExecutionPhase::Cancelled.can_transition_to(ExecutionPhase::Completed));
        assert_eq!(
            ExecutionPhase::Testing.to_durable_status(),
            DurableJobStatus::Processing
        );
    }

    #[test]
    fn shared_json_fixtures_roundtrip_cleanly() {
        let raw = include_str!("../../../../packages/execution-protocol/fixtures/protocol-parity.json");
        let parsed: ParityFixtures = serde_json::from_str(raw).expect("valid parity fixture JSON");
        assert_eq!(parsed.runner_execute_request.protocol_version, EXECUTION_PROTOCOL_VERSION);
        assert_eq!(parsed.runner_execute_response.verdict, Some(ExecutionVerdict::Accepted));
        assert_eq!(parsed.runner_cancel_request.reason, CancellationReason::UserRequested);
        assert!(parsed.runner_cancel_response.cgroup_destroyed);
        assert_eq!(parsed.execution_status_event.phase, ExecutionPhase::Testing);

        let reserialized = serde_json::to_value(&parsed.runner_execute_request).unwrap();
        let original: serde_json::Value = serde_json::from_str(raw).unwrap();
        assert_eq!(reserialized, original["runnerExecuteRequest"]);
    }
}
