import { Injectable } from "@nestjs/common";
import {
  MAX_TEST_CASES_PER_JOB,
  normalizeResourceLimits,
  type ExecutionResourceLimits,
  type OutputComparator,
  type RunnerTestCaseSpec,
  type TestCaseVisibility,
} from "@algoarenaai/execution-protocol";

export interface ProblemVersionTestCaseRow {
  id: string;
  sortOrder: number;
  visibility: TestCaseVisibility;
  input: string;
  expectedOutput: string;
}

export interface SimulationSampleTestItem {
  input?: unknown;
  expectedOutput?: unknown;
  output?: unknown;
}

@Injectable()
export class TestCaseEngineService {
  /**
   * Normalizes LeetCode-style variable assignments (e.g. `nums = [2,7,8], target = 9`)
   * into standard competitive-programming stdin (`3 9\n2 7 8\n`).
   */
  normalizeCompetitiveStdin(rawStdin: string): string {
    const trimmed = rawStdin.trim();
    if (!trimmed || !/^[a-zA-Z_]\w*\s*=/.test(trimmed)) {
      return rawStdin;
    }

    const arrayMatch = trimmed.match(/\[([^\]]*)\]/);
    if (!arrayMatch) {
      const strMatch = trimmed.match(/=\s*"([^"]*)"/);
      if (strMatch) {
        return strMatch[1];
      }
      return rawStdin;
    }

    const elements = arrayMatch[1]
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    const withoutArray = trimmed.replace(arrayMatch[0], "");
    const scalars = Array.from(
      withoutArray.matchAll(/[a-zA-Z_]\w*\s*=\s*(-?\d+(?:\.\d+)?)/g),
    ).map((m) => m[1]);

    const header = [String(elements.length), ...scalars].join(" ");
    return `${header}\n${elements.join(" ")}\n`;
  }

  prepareProblemTestCases(params: {
    timeLimitMs?: number;
    memoryLimitMb?: number;
    testCases: readonly ProblemVersionTestCaseRow[];
    comparator?: OutputComparator;
    floatTolerance?: number;
    preserveRawInput?: boolean;
  }): { limits: ExecutionResourceLimits; testCases: RunnerTestCaseSpec[] } {
    if (params.testCases.length > MAX_TEST_CASES_PER_JOB) {
      throw new Error(
        `Problem exceeds limit of ${MAX_TEST_CASES_PER_JOB} test cases.`,
      );
    }

    const comparator = params.comparator ?? "WHITESPACE_NORMALIZED";

    return {
      limits: normalizeResourceLimits({
        timeLimitMs: params.timeLimitMs,
        memoryLimitMb: params.memoryLimitMb,
      }),
      testCases: params.testCases.map((tc) => ({
        id: tc.id,
        sortOrder: tc.sortOrder,
        visibility: tc.visibility,
        input: params.preserveRawInput
          ? tc.input
          : this.normalizeCompetitiveStdin(tc.input),
        expectedOutput: tc.expectedOutput,
        comparator,
        ...(params.floatTolerance !== undefined
          ? { floatTolerance: params.floatTolerance }
          : {}),
      })),
    };
  }

  prepareSimulationTestCases(
    sampleTestsJson: unknown,
  ): { limits: ExecutionResourceLimits; testCases: RunnerTestCaseSpec[] } {
    const items = Array.isArray(sampleTestsJson)
      ? (sampleTestsJson as SimulationSampleTestItem[]).slice(
          0,
          MAX_TEST_CASES_PER_JOB,
        )
      : [];

    const testCases: RunnerTestCaseSpec[] = items.map((item, idx) => ({
      id: `sim-tc-${idx + 1}`,
      sortOrder: idx + 1,
      visibility: "SAMPLE",
      input:
        typeof item.input === "string"
          ? this.normalizeCompetitiveStdin(item.input)
          : "",
      expectedOutput:
        typeof item.expectedOutput === "string"
          ? item.expectedOutput
          : typeof item.output === "string"
            ? item.output
            : "",
      comparator: "WHITESPACE_NORMALIZED",
    }));

    return {
      limits: normalizeResourceLimits(),
      testCases,
    };
  }

  compareOutputs(
    actualStdout: string,
    expectedOutput: string,
    comparator: OutputComparator = "WHITESPACE_NORMALIZED",
    floatTolerance = 1e-6,
  ): boolean {
    if (comparator === "EXACT") {
      const normActual = actualStdout.replace(/\r\n/g, "\n").replace(/\n+$/, "");
      const normExpected = expectedOutput
        .replace(/\r\n/g, "\n")
        .replace(/\n+$/, "");
      return normActual === normExpected;
    }

    const actualTokens = actualStdout.trim().split(/\s+/).filter(Boolean);
    const expectedTokens = expectedOutput.trim().split(/\s+/).filter(Boolean);
    if (actualTokens.length !== expectedTokens.length) {
      return false;
    }

    if (comparator === "FLOAT_TOLERANCE") {
      const tol = Math.max(0, floatTolerance);
      for (let i = 0; i < actualTokens.length; i += 1) {
        if (actualTokens[i] === expectedTokens[i]) continue;
        const aNum = Number(actualTokens[i]);
        const eNum = Number(expectedTokens[i]);
        if (!Number.isFinite(aNum) || !Number.isFinite(eNum)) {
          return false;
        }
        const limit = Math.max(tol, tol * Math.abs(eNum));
        if (Math.abs(aNum - eNum) > limit) {
          return false;
        }
      }
      return true;
    }

    for (let i = 0; i < actualTokens.length; i += 1) {
      if (actualTokens[i] !== expectedTokens[i]) {
        return false;
      }
    }
    return true;
  }
}
