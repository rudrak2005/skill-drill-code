export const EXECUTION_PROTOCOL_VERSION = "aaei/v1" as const;

export const EXECUTION_MODES = [
  "QUICK_RUN",
  "SUBMISSION",
  "CONTEST_SUBMISSION",
  "SIMULATION_RUN",
  "SIMULATION_SUBMISSION",
] as const;

export type ExecutionMode = (typeof EXECUTION_MODES)[number];

export const EXECUTION_LANGUAGES = [
  "CPP",
  "CPP20",
  "C",
  "PYTHON",
  "JAVA",
  "JAVASCRIPT",
  "RUST",
  "GO",
  "CSHARP",
  "KOTLIN",
] as const;

export type ExecutionLanguage = (typeof EXECUTION_LANGUAGES)[number];

/** Initial languages targeted for Phase 7a/7b rollout. */
export const INITIAL_SUPPORTED_LANGUAGES = [
  "CPP",
  "CPP20",
  "C",
  "PYTHON",
  "JAVA",
  "JAVASCRIPT",
] as const;

export type InitialSupportedLanguage =
  (typeof INITIAL_SUPPORTED_LANGUAGES)[number];

export const MAX_SOURCE_CODE_CHARS = 50_000;
export const MAX_STDIN_CHARS = 64_000;
export const MAX_COMPILATION_OUTPUT_CHARS = 16_384;
export const MAX_STDERR_OUTPUT_CHARS = 16_384;
export const MAX_SAMPLE_PREVIEW_CHARS = 4_096;
export const MAX_TEST_CASES_PER_JOB = 100;

export const SERVER_LIMIT_BOUNDS = {
  timeLimitMs: { min: 200, max: 15_000, default: 2_000 },
  compileTimeoutMs: { min: 1_000, max: 30_000, default: 10_000 },
  memoryLimitMb: { min: 16, max: 1_024, default: 256 },
  outputLimitBytes: { min: 1_024, max: 262_144, default: 65_536 },
  maxProcesses: { min: 1, max: 128, default: 32 },
} as const;

export const INTERNAL_AUTH_MAX_CLOCK_SKEW_SECONDS = 30;
