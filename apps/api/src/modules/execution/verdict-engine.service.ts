import { Injectable } from "@nestjs/common";
import {
  aggregateVerdictFromOutcomes,
  sanitizeCompileOutput,
  sanitizePublicTestCaseSummary,
  sanitizeStderrOutput,
  toVerdictShortCode,
  type ExecutionMode,
  type ExecutionVerdict,
  type PublicExecutionResult,
  type RunnerExecuteResponse,
} from "@algoarenaai/execution-protocol";

export interface VerdictOptions {
  partialScoring?: boolean;
  maxScore?: number;
  submissionId?: string;
}

@Injectable()
export class VerdictEngineService {
  calculateScore(
    passedTests: number,
    totalTests: number,
    verdict: ExecutionVerdict,
    options: VerdictOptions = {},
  ): { score: number; maxScore: number } {
    const maxScore = options.maxScore ?? 100;
    if (verdict === "ACCEPTED") {
      return { score: maxScore, maxScore };
    }
    if (!options.partialScoring || totalTests <= 0) {
      return { score: 0, maxScore };
    }
    const clampedPassed = Math.max(0, Math.min(totalTests, passedTests));
    return {
      score: Math.round((clampedPassed / totalTests) * maxScore),
      maxScore,
    };
  }

  buildNormalizedResult(
    executionId: string,
    mode: ExecutionMode,
    runnerRes: RunnerExecuteResponse,
    options: VerdictOptions = {},
  ): PublicExecutionResult {
    const agg =
      runnerRes.testResults.length > 0
        ? aggregateVerdictFromOutcomes(runnerRes.testResults)
        : {
            verdict: (runnerRes.verdict ?? "ACCEPTED") as ExecutionVerdict,
            shortVerdict: toVerdictShortCode(
              (runnerRes.verdict ?? "ACCEPTED") as ExecutionVerdict,
            ),
            passedTests: runnerRes.aggregate.passedTests,
            totalTests: runnerRes.aggregate.totalTests,
          };

    // Compilation errors always outrank empty test results.
    const verdict: ExecutionVerdict =
      !runnerRes.compile.succeeded && runnerRes.verdict === "COMPILATION_ERROR"
        ? "COMPILATION_ERROR"
        : (runnerRes.verdict ?? agg.verdict);

    const totalTests = Math.max(
      runnerRes.aggregate.totalTests,
      runnerRes.testResults.length,
    );
    const passedTests =
      verdict === "COMPILATION_ERROR" ? 0 : agg.passedTests;

    const { score, maxScore } = this.calculateScore(
      passedTests,
      totalTests,
      verdict,
      options,
    );

    const firstCase = runnerRes.testResults[0];

    return {
      executionId,
      mode,
      status: "COMPLETED",
      verdict,
      shortVerdict: toVerdictShortCode(verdict),
      passedTests,
      totalTests,
      score,
      maxScore,
      executionTimeMs: runnerRes.aggregate.executionTimeMs,
      compileTimeMs: runnerRes.compile.durationMs,
      memoryUsedKb: runnerRes.aggregate.peakMemoryKb,
      stdout:
        firstCase && firstCase.visibility === "SAMPLE" ? firstCase.stdout : "",
      stderr: sanitizeStderrOutput(
        firstCase && firstCase.visibility === "SAMPLE" ? firstCase.stderr : "",
      ),
      compileOutput: sanitizeCompileOutput(runnerRes.compile.output),
      testCases: runnerRes.testResults.map((tc) =>
        sanitizePublicTestCaseSummary({
          index: tc.sortOrder,
          visibility: tc.visibility,
          verdict: tc.verdict,
          executionTimeMs: tc.executionTimeMs,
          memoryUsedKb: tc.memoryUsedKb,
          stdout: tc.stdout,
          expectedOutput: undefined,
        }),
      ),
      ...(options.submissionId ? { submissionId: options.submissionId } : {}),
      completedAt: new Date().toISOString(),
    };
  }
}
