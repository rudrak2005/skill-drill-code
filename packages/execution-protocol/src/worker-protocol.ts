import {
  EXECUTION_PROTOCOL_VERSION,
  MAX_TEST_CASES_PER_JOB,
  type ExecutionLanguage,
  type ExecutionMode,
} from "./constants.js";
import {
  createProtocolError,
  isExecutionVerdict,
  type ExecutionFailureCategory,
  type ExecutionProtocolErrorCode,
  type ExecutionVerdict,
} from "./errors.js";
import {
  isExecutionLanguage,
  isExecutionMode,
  normalizeResourceLimits,
  type ExecutionResourceLimits,
  type ValidationResult,
} from "./request.js";
import {
  OUTPUT_COMPARATORS,
  TEST_CASE_VISIBILITIES,
  type OutputComparator,
  type TestCaseVisibility,
} from "./response.js";

export interface RunnerTestCaseSpec {
  id: string;
  sortOrder: number;
  visibility: TestCaseVisibility;
  input: string;
  expectedOutput: string;
  comparator: OutputComparator;
  floatTolerance?: number;
}

export interface RunnerExecuteRequest {
  protocolVersion: typeof EXECUTION_PROTOCOL_VERSION;
  executionId: string;
  jobId: string;
  mode: ExecutionMode;
  language: ExecutionLanguage;
  sourceCode: string;
  stdin?: string;
  limits: ExecutionResourceLimits;
  testCases: RunnerTestCaseSpec[];
  failFast: boolean;
}

export interface RunnerCompileOutcome {
  succeeded: boolean;
  durationMs: number;
  output: string;
}

export interface RunnerTestCaseOutcome {
  id: string;
  sortOrder: number;
  visibility: TestCaseVisibility;
  verdict: ExecutionVerdict;
  executionTimeMs: number;
  memoryUsedKb: number | null;
  exitCode: number | null;
  signal: string | null;
  stdout: string;
  stderr: string;
}

export interface RunnerAggregateMetrics {
  passedTests: number;
  totalTests: number;
  executionTimeMs: number;
  peakMemoryKb: number | null;
}

export interface RunnerInfraError {
  category: ExecutionFailureCategory;
  code: ExecutionProtocolErrorCode;
  message: string;
  retryable: boolean;
}

export type RunnerResultStatus = "COMPLETED" | "CANCELLED" | "INFRA_ERROR";

export interface RunnerExecuteResponse {
  protocolVersion: typeof EXECUTION_PROTOCOL_VERSION;
  executionId: string;
  runnerId: string;
  status: RunnerResultStatus;
  verdict?: ExecutionVerdict;
  compile: RunnerCompileOutcome;
  testResults: RunnerTestCaseOutcome[];
  aggregate: RunnerAggregateMetrics;
  infraError?: RunnerInfraError;
}

export interface RunnerCompilerVersionInfo {
  language: ExecutionLanguage;
  compilerVersion: string;
  available: boolean;
}

export interface RunnerHealthResponse {
  protocolVersion: typeof EXECUTION_PROTOCOL_VERSION;
  runnerId: string;
  status: "ok" | "degraded";
  cgroupV2Enabled: boolean;
  namespacesEnabled: boolean;
  seccompEnabled: boolean;
  activeSandboxes: number;
  maxConcurrentSandboxes: number;
  languages: RunnerCompilerVersionInfo[];
}

export interface WorkerHeartbeatPayload {
  workerId: string;
  hostname: string;
  pid: number;
  activeJobs: number;
  maxConcurrency: number;
  runnerStatus: "ok" | "degraded" | "unreachable";
  updatedAt: string;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateRunnerExecuteRequest(
  raw: unknown,
): ValidationResult<RunnerExecuteRequest> {
  if (!isObject(raw)) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_REQUEST",
        "RunnerExecuteRequest must be a JSON object.",
      ),
    };
  }

  if (raw.protocolVersion !== EXECUTION_PROTOCOL_VERSION) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_REQUEST",
        `Unsupported protocolVersion: expected ${EXECUTION_PROTOCOL_VERSION}.`,
      ),
    };
  }

  if (
    typeof raw.executionId !== "string" ||
    !raw.executionId.trim() ||
    typeof raw.jobId !== "string" ||
    !raw.jobId.trim()
  ) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_REQUEST",
        "executionId and jobId are required.",
      ),
    };
  }

  if (!isExecutionMode(raw.mode)) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_REQUEST",
        "Invalid execution mode.",
      ),
    };
  }

  if (!isExecutionLanguage(raw.language)) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_LANGUAGE",
        "Unsupported programming language.",
      ),
    };
  }

  if (typeof raw.sourceCode !== "string" || !raw.sourceCode.trim()) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_REQUEST",
        "sourceCode must be a non-empty string.",
      ),
    };
  }

  if (!Array.isArray(raw.testCases) || raw.testCases.length > MAX_TEST_CASES_PER_JOB) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "PAYLOAD_TOO_LARGE",
        `testCases must be an array of at most ${MAX_TEST_CASES_PER_JOB} cases.`,
      ),
    };
  }

  const normalizedTests: RunnerTestCaseSpec[] = [];
  for (const tc of raw.testCases) {
    if (
      !isObject(tc) ||
      typeof tc.id !== "string" ||
      typeof tc.sortOrder !== "number" ||
      typeof tc.input !== "string" ||
      typeof tc.expectedOutput !== "string" ||
      !(TEST_CASE_VISIBILITIES as readonly string[]).includes(
        String(tc.visibility),
      ) ||
      !(OUTPUT_COMPARATORS as readonly string[]).includes(String(tc.comparator))
    ) {
      return {
        ok: false,
        error: createProtocolError(
          "VALIDATION_ERROR",
          "INVALID_REQUEST",
          "Malformed test case entry in RunnerExecuteRequest.",
        ),
      };
    }
    normalizedTests.push({
      id: tc.id,
      sortOrder: tc.sortOrder,
      visibility: tc.visibility as TestCaseVisibility,
      input: tc.input,
      expectedOutput: tc.expectedOutput,
      comparator: tc.comparator as OutputComparator,
      floatTolerance:
        typeof tc.floatTolerance === "number" ? tc.floatTolerance : undefined,
    });
  }

  return {
    ok: true,
    value: {
      protocolVersion: EXECUTION_PROTOCOL_VERSION,
      executionId: raw.executionId,
      jobId: raw.jobId,
      mode: raw.mode,
      language: raw.language,
      sourceCode: raw.sourceCode,
      stdin: typeof raw.stdin === "string" ? raw.stdin : undefined,
      limits: normalizeResourceLimits(
        isObject(raw.limits)
          ? (raw.limits as Partial<ExecutionResourceLimits>)
          : undefined,
      ),
      testCases: normalizedTests,
      failFast: typeof raw.failFast === "boolean" ? raw.failFast : true,
    },
  };
}

export function validateRunnerExecuteResponse(
  raw: unknown,
): ValidationResult<RunnerExecuteResponse> {
  if (!isObject(raw)) {
    return {
      ok: false,
      error: createProtocolError(
        "RUNNER_COMMUNICATION_ERROR",
        "INTERNAL_ERROR",
        "Runner response is not a JSON object.",
      ),
    };
  }

  if (raw.protocolVersion !== EXECUTION_PROTOCOL_VERSION) {
    return {
      ok: false,
      error: createProtocolError(
        "RUNNER_COMMUNICATION_ERROR",
        "INTERNAL_ERROR",
        "Runner protocolVersion mismatch.",
      ),
    };
  }

  const status = raw.status;
  if (
    status !== "COMPLETED" &&
    status !== "CANCELLED" &&
    status !== "INFRA_ERROR"
  ) {
    return {
      ok: false,
      error: createProtocolError(
        "RUNNER_COMMUNICATION_ERROR",
        "INTERNAL_ERROR",
        "Invalid runner response status.",
      ),
    };
  }

  if (status === "COMPLETED" && !isExecutionVerdict(raw.verdict)) {
    return {
      ok: false,
      error: createProtocolError(
        "RUNNER_COMMUNICATION_ERROR",
        "INTERNAL_ERROR",
        "Completed runner response is missing a valid verdict.",
      ),
    };
  }

  if (
    typeof raw.executionId !== "string" ||
    typeof raw.runnerId !== "string" ||
    !isObject(raw.compile) ||
    !Array.isArray(raw.testResults) ||
    !isObject(raw.aggregate)
  ) {
    return {
      ok: false,
      error: createProtocolError(
        "RUNNER_COMMUNICATION_ERROR",
        "INTERNAL_ERROR",
        "Runner response is missing required payload fields.",
      ),
    };
  }

  return { ok: true, value: raw as unknown as RunnerExecuteResponse };
}
