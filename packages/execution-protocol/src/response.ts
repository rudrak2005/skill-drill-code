import {
  MAX_COMPILATION_OUTPUT_CHARS,
  MAX_SAMPLE_PREVIEW_CHARS,
  MAX_STDERR_OUTPUT_CHARS,
  type ExecutionLanguage,
  type ExecutionMode,
} from "./constants.js";
import {
  VERDICT_PRECEDENCE,
  toVerdictShortCode,
  type ExecutionVerdict,
  type VerdictShortCode,
} from "./errors.js";
import type { DurableJobStatus, ExecutionPhase } from "./state.js";

export const TEST_CASE_VISIBILITIES = ["SAMPLE", "HIDDEN"] as const;
export type TestCaseVisibility = (typeof TEST_CASE_VISIBILITIES)[number];

export const OUTPUT_COMPARATORS = [
  "EXACT",
  "WHITESPACE_NORMALIZED",
  "FLOAT_TOLERANCE",
  "CUSTOM_CHECKER",
] as const;
export type OutputComparator = (typeof OUTPUT_COMPARATORS)[number];

export interface RawTestCaseVerdictInput {
  index: number;
  visibility: TestCaseVisibility;
  verdict: ExecutionVerdict;
  executionTimeMs: number;
  memoryUsedKb: number | null;
  stdout?: string;
  expectedOutput?: string;
}

export interface TestCaseVerdictSummary {
  index: number;
  visibility: TestCaseVisibility;
  verdict: ExecutionVerdict;
  shortVerdict: VerdictShortCode;
  executionTimeMs: number;
  memoryUsedKb: number | null;
  /** Exposed only for SAMPLE test cases; always omitted for HIDDEN test cases. */
  stdoutPreview?: string;
  /** Exposed only for SAMPLE test cases; always omitted for HIDDEN test cases. */
  expectedPreview?: string;
}

export interface PublicExecutionResult {
  executionId: string;
  mode: ExecutionMode;
  status: Extract<DurableJobStatus, "COMPLETED">;
  verdict: ExecutionVerdict;
  shortVerdict: VerdictShortCode;
  passedTests: number;
  totalTests: number;
  score: number;
  maxScore: number;
  executionTimeMs: number;
  compileTimeMs: number;
  memoryUsedKb: number | null;
  stdout: string;
  stderr: string;
  compileOutput: string;
  testCases: TestCaseVerdictSummary[];
  submissionId?: string;
  completedAt: string;
}

export interface AcceptedExecutionEnqueueResponse {
  executionId: string;
  jobId: string;
  problemSlug?: string;
  mode: ExecutionMode;
  language: ExecutionLanguage;
  status: DurableJobStatus;
  phase: ExecutionPhase;
  statusUrl: string;
  eventsUrl: string;
  cancelUrl: string;
  idempotentReplay: boolean;
  createdAt: string;
}

export interface PublicExecutionStatusResponse {
  executionId: string;
  jobId: string;
  problemSlug?: string;
  mode: ExecutionMode;
  language: ExecutionLanguage;
  status: DurableJobStatus;
  phase: ExecutionPhase;
  attempts: number;
  maxAttempts: number;
  result: PublicExecutionResult | null;
  errorMessage: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  eventsUrl: string;
  cancelUrl: string;
  idempotentReplay: boolean;
}

export function truncateSafeOutput(value: string, maxChars: number): string {
  if (value.length <= maxChars) return value;
  return `${value.slice(0, maxChars)}\n[truncated]`;
}

export function sanitizeCompileOutput(raw: string | undefined | null): string {
  if (!raw) return "";
  return truncateSafeOutput(raw, MAX_COMPILATION_OUTPUT_CHARS);
}

export function sanitizeStderrOutput(raw: string | undefined | null): string {
  if (!raw) return "";
  return truncateSafeOutput(raw, MAX_STDERR_OUTPUT_CHARS);
}

/**
 * Strips hidden test case stdout and expected output so private grading data
 * never leaks through public execution or submission endpoints.
 */
export function sanitizePublicTestCaseSummary(
  raw: RawTestCaseVerdictInput,
): TestCaseVerdictSummary {
  const base: TestCaseVerdictSummary = {
    index: raw.index,
    visibility: raw.visibility,
    verdict: raw.verdict,
    shortVerdict: toVerdictShortCode(raw.verdict),
    executionTimeMs: Math.max(0, Math.round(raw.executionTimeMs)),
    memoryUsedKb:
      raw.memoryUsedKb == null ? null : Math.max(0, Math.round(raw.memoryUsedKb)),
  };

  if (raw.visibility === "SAMPLE") {
    if (typeof raw.stdout === "string") {
      base.stdoutPreview = truncateSafeOutput(
        raw.stdout,
        MAX_SAMPLE_PREVIEW_CHARS,
      );
    }
    if (typeof raw.expectedOutput === "string") {
      base.expectedPreview = truncateSafeOutput(
        raw.expectedOutput,
        MAX_SAMPLE_PREVIEW_CHARS,
      );
    }
  }

  return base;
}

export function selectWorstVerdict(
  verdicts: readonly ExecutionVerdict[],
): ExecutionVerdict {
  if (verdicts.length === 0) return "ACCEPTED";
  let worst: ExecutionVerdict = verdicts[0];
  for (const candidate of verdicts) {
    if (VERDICT_PRECEDENCE[candidate] > VERDICT_PRECEDENCE[worst]) {
      worst = candidate;
    }
  }
  return worst;
}

export function aggregateVerdictFromOutcomes(
  outcomes: ReadonlyArray<{ verdict: ExecutionVerdict }>,
): {
  verdict: ExecutionVerdict;
  shortVerdict: VerdictShortCode;
  passedTests: number;
  totalTests: number;
} {
  const verdict = selectWorstVerdict(outcomes.map((o) => o.verdict));
  const passedTests = outcomes.filter((o) => o.verdict === "ACCEPTED").length;
  return {
    verdict,
    shortVerdict: toVerdictShortCode(verdict),
    passedTests,
    totalTests: outcomes.length,
  };
}
