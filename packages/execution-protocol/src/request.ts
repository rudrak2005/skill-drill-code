import {
  EXECUTION_LANGUAGES,
  EXECUTION_MODES,
  MAX_SOURCE_CODE_CHARS,
  MAX_STDIN_CHARS,
  SERVER_LIMIT_BOUNDS,
  type ExecutionLanguage,
  type ExecutionMode,
} from "./constants.js";
import { createProtocolError, type ExecutionProtocolError } from "./errors.js";

export interface ExecutionResourceLimits {
  timeLimitMs: number;
  compileTimeoutMs: number;
  memoryLimitMb: number;
  outputLimitBytes: number;
  maxProcesses: number;
}

export interface PublicRunExecutionRequest {
  problemSlug?: string;
  mode?: Extract<ExecutionMode, "QUICK_RUN" | "SIMULATION_RUN">;
  language: ExecutionLanguage;
  sourceCode: string;
  stdin?: string;
}

export interface PublicSubmitExecutionRequest {
  problemSlug: string;
  mode?: Extract<
    ExecutionMode,
    "SUBMISSION" | "CONTEST_SUBMISSION" | "SIMULATION_SUBMISSION"
  >;
  contestSlug?: string;
  language: ExecutionLanguage;
  sourceCode: string;
}

export interface ValidatedRunExecutionRequest {
  problemSlug?: string;
  mode: Extract<ExecutionMode, "QUICK_RUN" | "SIMULATION_RUN">;
  language: ExecutionLanguage;
  sourceCode: string;
  stdin: string;
}

export interface ValidatedSubmitExecutionRequest {
  problemSlug: string;
  mode: Extract<
    ExecutionMode,
    "SUBMISSION" | "CONTEST_SUBMISSION" | "SIMULATION_SUBMISSION"
  >;
  contestSlug?: string;
  language: ExecutionLanguage;
  sourceCode: string;
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: ExecutionProtocolError };

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const IDEMPOTENCY_KEY_REGEX = /^[A-Za-z0-9._:-]{8,100}$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function clampInteger(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  const rounded = Math.round(value);
  return Math.min(max, Math.max(min, rounded));
}

/**
 * Clamps execution resource limits strictly to server-controlled ceilings.
 * Untrusted callers cannot override these bounds.
 */
export function normalizeResourceLimits(
  input?: Partial<ExecutionResourceLimits> | null,
): ExecutionResourceLimits {
  return {
    timeLimitMs: clampInteger(
      input?.timeLimitMs,
      SERVER_LIMIT_BOUNDS.timeLimitMs.min,
      SERVER_LIMIT_BOUNDS.timeLimitMs.max,
      SERVER_LIMIT_BOUNDS.timeLimitMs.default,
    ),
    compileTimeoutMs: clampInteger(
      input?.compileTimeoutMs,
      SERVER_LIMIT_BOUNDS.compileTimeoutMs.min,
      SERVER_LIMIT_BOUNDS.compileTimeoutMs.max,
      SERVER_LIMIT_BOUNDS.compileTimeoutMs.default,
    ),
    memoryLimitMb: clampInteger(
      input?.memoryLimitMb,
      SERVER_LIMIT_BOUNDS.memoryLimitMb.min,
      SERVER_LIMIT_BOUNDS.memoryLimitMb.max,
      SERVER_LIMIT_BOUNDS.memoryLimitMb.default,
    ),
    outputLimitBytes: clampInteger(
      input?.outputLimitBytes,
      SERVER_LIMIT_BOUNDS.outputLimitBytes.min,
      SERVER_LIMIT_BOUNDS.outputLimitBytes.max,
      SERVER_LIMIT_BOUNDS.outputLimitBytes.default,
    ),
    maxProcesses: clampInteger(
      input?.maxProcesses,
      SERVER_LIMIT_BOUNDS.maxProcesses.min,
      SERVER_LIMIT_BOUNDS.maxProcesses.max,
      SERVER_LIMIT_BOUNDS.maxProcesses.default,
    ),
  };
}

export function isExecutionLanguage(value: unknown): value is ExecutionLanguage {
  return (
    typeof value === "string" &&
    (EXECUTION_LANGUAGES as readonly string[]).includes(value)
  );
}

export function isExecutionMode(value: unknown): value is ExecutionMode {
  return (
    typeof value === "string" &&
    (EXECUTION_MODES as readonly string[]).includes(value)
  );
}

export function validateIdempotencyKey(
  rawKey: unknown,
): ValidationResult<string> {
  if (typeof rawKey !== "string") {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_IDEMPOTENCY_KEY",
        "A valid Idempotency-Key header with 8-100 safe characters is required.",
      ),
    };
  }
  const trimmed = rawKey.trim();
  if (!IDEMPOTENCY_KEY_REGEX.test(trimmed)) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_IDEMPOTENCY_KEY",
        "Idempotency-Key must contain 8-100 characters from [A-Za-z0-9._:-].",
      ),
    };
  }
  return { ok: true, value: trimmed };
}

function validateCommonLanguageAndCode(
  body: Record<string, unknown>,
): ValidationResult<{ language: ExecutionLanguage; sourceCode: string }> {
  if (!isExecutionLanguage(body.language)) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_LANGUAGE",
        "Choose a supported programming language.",
      ),
    };
  }

  if (typeof body.sourceCode !== "string" || !body.sourceCode.trim()) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_REQUEST",
        "Source code cannot be empty.",
      ),
    };
  }

  if (body.sourceCode.length > MAX_SOURCE_CODE_CHARS) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "PAYLOAD_TOO_LARGE",
        `Source code must not exceed ${MAX_SOURCE_CODE_CHARS} characters.`,
      ),
    };
  }

  return {
    ok: true,
    value: {
      language: body.language,
      sourceCode: body.sourceCode,
    },
  };
}

function validateOptionalSlug(rawSlug: unknown): ValidationResult<string | undefined> {
  if (rawSlug === undefined || rawSlug === null || rawSlug === "") {
    return { ok: true, value: undefined };
  }
  if (typeof rawSlug !== "string") {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_REQUEST",
        "Slug must be a string.",
      ),
    };
  }
  const normalized = rawSlug.trim().toLowerCase();
  if (!SLUG_REGEX.test(normalized) || normalized.length > 160) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_REQUEST",
        "Invalid problem or contest slug format.",
      ),
    };
  }
  return { ok: true, value: normalized };
}

export function validateRunExecutionRequest(
  rawBody: unknown,
): ValidationResult<ValidatedRunExecutionRequest> {
  if (!isPlainObject(rawBody)) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_REQUEST",
        "Execution payload must be a JSON object.",
      ),
    };
  }

  const common = validateCommonLanguageAndCode(rawBody);
  if (!common.ok) return common;

  const slugResult = validateOptionalSlug(rawBody.problemSlug);
  if (!slugResult.ok) return slugResult;

  const rawMode = rawBody.mode ?? "QUICK_RUN";
  if (rawMode !== "QUICK_RUN" && rawMode !== "SIMULATION_RUN") {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_REQUEST",
        "Run mode must be QUICK_RUN or SIMULATION_RUN.",
      ),
    };
  }

  const rawStdin = rawBody.stdin ?? "";
  if (typeof rawStdin !== "string") {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_REQUEST",
        "stdin must be a string.",
      ),
    };
  }
  if (rawStdin.length > MAX_STDIN_CHARS) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "PAYLOAD_TOO_LARGE",
        `Custom input must not exceed ${MAX_STDIN_CHARS} characters.`,
      ),
    };
  }

  return {
    ok: true,
    value: {
      problemSlug: slugResult.value,
      mode: rawMode,
      language: common.value.language,
      sourceCode: common.value.sourceCode,
      stdin: rawStdin,
    },
  };
}

export function validateSubmitExecutionRequest(
  rawBody: unknown,
): ValidationResult<ValidatedSubmitExecutionRequest> {
  if (!isPlainObject(rawBody)) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_REQUEST",
        "Submission payload must be a JSON object.",
      ),
    };
  }

  const common = validateCommonLanguageAndCode(rawBody);
  if (!common.ok) return common;

  const slugResult = validateOptionalSlug(rawBody.problemSlug);
  if (!slugResult.ok || !slugResult.value) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_REQUEST",
        "A valid problemSlug is required for submissions.",
      ),
    };
  }

  const rawMode = rawBody.mode ?? "SUBMISSION";
  if (
    rawMode !== "SUBMISSION" &&
    rawMode !== "CONTEST_SUBMISSION" &&
    rawMode !== "SIMULATION_SUBMISSION"
  ) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_REQUEST",
        "Submit mode must be SUBMISSION, CONTEST_SUBMISSION, or SIMULATION_SUBMISSION.",
      ),
    };
  }

  const contestResult = validateOptionalSlug(rawBody.contestSlug);
  if (!contestResult.ok) return contestResult;

  if (rawMode === "CONTEST_SUBMISSION" && !contestResult.value) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_REQUEST",
        "contestSlug is required when mode is CONTEST_SUBMISSION.",
      ),
    };
  }

  return {
    ok: true,
    value: {
      problemSlug: slugResult.value,
      mode: rawMode,
      contestSlug: contestResult.value,
      language: common.value.language,
      sourceCode: common.value.sourceCode,
    },
  };
}
