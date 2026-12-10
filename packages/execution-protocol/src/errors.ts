export const EXECUTION_VERDICTS = [
  "ACCEPTED",
  "WRONG_ANSWER",
  "COMPILATION_ERROR",
  "TIME_LIMIT_EXCEEDED",
  "MEMORY_LIMIT_EXCEEDED",
  "RUNTIME_ERROR",
  "OUTPUT_LIMIT_EXCEEDED",
  "INTERNAL_ERROR",
] as const;

export type ExecutionVerdict = (typeof EXECUTION_VERDICTS)[number];

export const VERDICT_SHORT_CODES = [
  "AC",
  "WA",
  "CE",
  "TLE",
  "MLE",
  "RE",
  "OLE",
  "IE",
] as const;

export type VerdictShortCode = (typeof VERDICT_SHORT_CODES)[number];

const VERDICT_TO_SHORT: Readonly<Record<ExecutionVerdict, VerdictShortCode>> = {
  ACCEPTED: "AC",
  WRONG_ANSWER: "WA",
  COMPILATION_ERROR: "CE",
  TIME_LIMIT_EXCEEDED: "TLE",
  MEMORY_LIMIT_EXCEEDED: "MLE",
  RUNTIME_ERROR: "RE",
  OUTPUT_LIMIT_EXCEEDED: "OLE",
  INTERNAL_ERROR: "IE",
};

const SHORT_TO_VERDICT: Readonly<Record<VerdictShortCode, ExecutionVerdict>> = {
  AC: "ACCEPTED",
  WA: "WRONG_ANSWER",
  CE: "COMPILATION_ERROR",
  TLE: "TIME_LIMIT_EXCEEDED",
  MLE: "MEMORY_LIMIT_EXCEEDED",
  RE: "RUNTIME_ERROR",
  OLE: "OUTPUT_LIMIT_EXCEEDED",
  IE: "INTERNAL_ERROR",
};

/**
 * Higher rank wins when aggregating multiple test-case outcomes into one final verdict.
 * Infrastructure/internal failure outranks all user verdicts so infra errors never
 * masquerade as user wrong-answer verdicts.
 */
export const VERDICT_PRECEDENCE: Readonly<Record<ExecutionVerdict, number>> = {
  INTERNAL_ERROR: 100,
  COMPILATION_ERROR: 90,
  TIME_LIMIT_EXCEEDED: 80,
  MEMORY_LIMIT_EXCEEDED: 70,
  OUTPUT_LIMIT_EXCEEDED: 60,
  RUNTIME_ERROR: 50,
  WRONG_ANSWER: 40,
  ACCEPTED: 10,
};

export const EXECUTION_FAILURE_CATEGORIES = [
  "USER_CODE_VERDICT",
  "VALIDATION_ERROR",
  "RATE_LIMIT_ERROR",
  "CAPACITY_ERROR",
  "SANDBOX_INFRA_ERROR",
  "RUNNER_COMMUNICATION_ERROR",
  "TIMEOUT_INFRA_ERROR",
  "CANCELLED",
] as const;

export type ExecutionFailureCategory =
  (typeof EXECUTION_FAILURE_CATEGORIES)[number];

export const EXECUTION_PROTOCOL_ERROR_CODES = [
  "INVALID_REQUEST",
  "INVALID_LANGUAGE",
  "PAYLOAD_TOO_LARGE",
  "INVALID_IDEMPOTENCY_KEY",
  "IDEMPOTENCY_CONFLICT",
  "PROBLEM_NOT_FOUND",
  "CONTEST_INACTIVE",
  "RATE_LIMITED",
  "EXECUTION_QUEUE_OVERLOADED",
  "EXECUTION_NOT_CANCELLABLE",
  "SANDBOX_BOOT_FAILED",
  "COMPILER_UNAVAILABLE",
  "RUNNER_UNREACHABLE",
  "RUNNER_TIMEOUT",
  "RUNNER_AUTH_FAILED",
  "INTERNAL_ERROR",
] as const;

export type ExecutionProtocolErrorCode =
  (typeof EXECUTION_PROTOCOL_ERROR_CODES)[number];

export interface ExecutionProtocolError {
  category: ExecutionFailureCategory;
  code: ExecutionProtocolErrorCode;
  message: string;
  retryable: boolean;
}

export function isExecutionVerdict(value: unknown): value is ExecutionVerdict {
  return (
    typeof value === "string" &&
    (EXECUTION_VERDICTS as readonly string[]).includes(value)
  );
}

export function toVerdictShortCode(verdict: ExecutionVerdict): VerdictShortCode {
  return VERDICT_TO_SHORT[verdict];
}

export function fromVerdictShortCode(code: VerdictShortCode): ExecutionVerdict {
  return SHORT_TO_VERDICT[code];
}

export function isUserCodeVerdict(verdict: ExecutionVerdict): boolean {
  return verdict !== "INTERNAL_ERROR";
}

export function isRetryableFailureCategory(
  category: ExecutionFailureCategory,
): boolean {
  return (
    category === "SANDBOX_INFRA_ERROR" ||
    category === "RUNNER_COMMUNICATION_ERROR" ||
    category === "TIMEOUT_INFRA_ERROR"
  );
}

export function createProtocolError(
  category: ExecutionFailureCategory,
  code: ExecutionProtocolErrorCode,
  message: string,
  retryable = isRetryableFailureCategory(category),
): ExecutionProtocolError {
  return { category, code, message, retryable };
}
