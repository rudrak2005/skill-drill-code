/**
 * Day 43: deterministic reference validation for the supported fixed-size
 * sliding-window sum family. This deliberately does not execute generated code
 * or eval test assertions; it runs a trusted, bounded reference implementation.
 * Extend the registry before marking other algorithm families as supported.
 */
export const AI_PROBLEM_TEST_VALIDATION_STRATEGY = "TRUSTED_REFERENCE" as const;

export type AiProblemTestValidationCaseStatus =
  | "VERIFIED"
  | "MISMATCH"
  | "INVALID_INPUT"
  | "UNSUPPORTED"
  | "CONTRADICTION";

export type AiProblemTestValidationCase = {
  id: string;
  category: string;
  title: string;
  inputDataJson: string;
  expectedOutputJson: string;
  oracleType: string;
  property: string | null;
  assertions: string[];
};

export type AiProblemTestValidationCaseResult = {
  testCaseId: string;
  status: AiProblemTestValidationCaseStatus;
  expectedOutputJson: string | null;
  actualOutputJson: string | null;
  details: string;
  checkedAssertions: string[];
};

export type AiProblemTestValidationResult = {
  strategy: typeof AI_PROBLEM_TEST_VALIDATION_STRATEGY;
  status: "PASSED" | "FAILED" | "BLOCKED" | "UNSUPPORTED" | "PARTIAL";
  totalCases: number;
  passedCases: number;
  failedCases: number;
  invalidCases: number;
  unsupportedCases: number;
  contradictionCount: number;
  contradictionIssues: string[];
  caseResults: AiProblemTestValidationCaseResult[];
  summary: string;
};

type VariantValidationContext = {
  algorithm: string;
  inputSpec: string;
  outputSpec: string;
  constraints: string[];
  testCases: AiProblemTestValidationCase[];
};

type ParsedInput = { values: number[]; windowSize: number };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (isRecord(value)) {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "undefined";
}

function parseJson(raw: string): unknown | null {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

/** Detect direct numeric-bound contradictions such as `5 <= k` and `k <= 2`. */
export function detectProblemConstraintContradictions(constraints: string[]): string[] {
  const lower = new Map<string, number>();
  const upper = new Map<string, number>();
  const equal = new Map<string, number>();
  const addLower = (name: string, value: number) => lower.set(name, Math.max(lower.get(name) ?? Number.NEGATIVE_INFINITY, value));
  const addUpper = (name: string, value: number) => upper.set(name, Math.min(upper.get(name) ?? Number.POSITIVE_INFINITY, value));

  for (const raw of constraints) {
    const text = String(raw ?? "");
    for (const match of text.matchAll(/(-?\d+)\s*(<=|<)\s*([A-Za-z_]\w*)/g)) {
      addLower(match[3]!, Number(match[1]) + (match[2] === "<" ? 1 : 0));
    }
    for (const match of text.matchAll(/([A-Za-z_]\w*)\s*(<=|<)\s*(-?\d+)/g)) {
      addUpper(match[1]!, Number(match[3]) - (match[2] === "<" ? 1 : 0));
    }
    for (const match of text.matchAll(/([A-Za-z_]\w*)\s*(>=|>)\s*(-?\d+)/g)) {
      addLower(match[1]!, Number(match[3]) + (match[2] === ">" ? 1 : 0));
    }
    for (const match of text.matchAll(/(-?\d+)\s*(>=|>)\s*([A-Za-z_]\w*)/g)) {
      addUpper(match[3]!, Number(match[1]) - (match[2] === ">" ? 1 : 0));
    }
    for (const match of text.matchAll(/([A-Za-z_]\w*)\s*(?:==|=)\s*(-?\d+)/g)) {
      const name = match[1]!;
      const value = Number(match[2]);
      const prior = equal.get(name);
      if (prior !== undefined && prior !== value) {
        return [`Constraint set assigns incompatible exact values to ${name}.`];
      }
      equal.set(name, value);
      addLower(name, value);
      addUpper(name, value);
    }
  }

  const issues: string[] = [];
  for (const name of new Set([...lower.keys(), ...upper.keys()])) {
    const min = lower.get(name) ?? Number.NEGATIVE_INFINITY;
    const max = upper.get(name) ?? Number.POSITIVE_INFINITY;
    if (min > max) issues.push(`Contradictory numeric bounds for ${name}: minimum ${min} exceeds maximum ${max}.`);
  }
  return issues;
}

function parseSlidingWindowInput(raw: string, constraints: string[]): { parsed?: ParsedInput; error?: string } {
  const value = parseJson(raw);
  if (!isRecord(value)) return { error: "Input must be a JSON object." };
  const arrayKey = ["readings", "nums", "arr", "array", "values"].find((key) => Array.isArray(value[key]));
  if (!arrayKey) return { error: "Could not find an integer array (readings, nums, arr, array, or values)." };
  const rawValues = value[arrayKey];
  if (!Array.isArray(rawValues) || rawValues.length === 0 || !rawValues.every((item) => Number.isSafeInteger(item))) {
    return { error: "Array must contain at least one safe integer." };
  }
  const kKey = ["k", "windowSize", "window_size", "window"].find((key) => Object.prototype.hasOwnProperty.call(value, key));
  if (!kKey || !Number.isSafeInteger(value[kKey])) return { error: "Input must provide an integer k or windowSize." };
  const windowSize = value[kKey] as number;
  if (windowSize < 1 || windowSize > rawValues.length) {
    return { error: `Window size must satisfy 1 <= k <= array length (${rawValues.length}).` };
  }

  const maxN = [...constraints.join(" ").matchAll(/\bn\s*<=\s*(\d+)/gi)]
    .map((match) => Number(match[1]))
    .reduce((min, next) => Math.min(min, next), Number.POSITIVE_INFINITY);
  if (Number.isFinite(maxN) && rawValues.length > maxN) {
    return { error: `Array length ${rawValues.length} exceeds the declared maximum n=${maxN}.` };
  }
  const valueBounds = [...constraints.join(" ").matchAll(/(-?\d+)\s*<=\s*[A-Za-z_]\w*\s*\[\s*i\s*\]\s*<=\s*(-?\d+)/gi)];
  if (valueBounds.length > 0) {
    const minValue = Math.max(...valueBounds.map((match) => Number(match[1])));
    const maxValue = Math.min(...valueBounds.map((match) => Number(match[2])));
    if (rawValues.some((item) => item < minValue || item > maxValue)) {
      return { error: `Array contains a value outside the declared range [${minValue}, ${maxValue}].` };
    }
  }
  const maxK = [...constraints.join(" ").matchAll(/\bk\s*<=\s*(\d+)/gi)]
    .map((match) => Number(match[1]))
    .reduce((min, next) => Math.min(min, next), Number.POSITIVE_INFINITY);
  if (Number.isFinite(maxK) && windowSize > maxK) return { error: `Window size ${windowSize} exceeds the declared maximum k=${maxK}.` };

  return { parsed: { values: rawValues as number[], windowSize } };
}

function trustedSlidingWindowReference(values: number[], windowSize: number): number[] {
  const output: number[] = [];
  let sum = 0;
  for (let index = 0; index < windowSize; index += 1) sum += values[index]!;
  output.push(sum);
  for (let right = windowSize; right < values.length; right += 1) {
    sum += values[right]! - values[right - windowSize]!;
    output.push(sum);
  }
  return output;
}

export function validateAiProblemTestSuite(context: VariantValidationContext): AiProblemTestValidationResult {
  const contradictionIssues = detectProblemConstraintContradictions(context.constraints ?? []);
  const normalizedAlgorithm = context.algorithm.toLocaleLowerCase("en-US");
  const supported = normalizedAlgorithm.includes("sliding window") || normalizedAlgorithm.includes("sliding-window");
  const caseResults: AiProblemTestValidationCaseResult[] = context.testCases.map((testCase) => {
    if (contradictionIssues.length > 0) {
      return {
        testCaseId: testCase.id,
        status: "CONTRADICTION",
        expectedOutputJson: testCase.expectedOutputJson,
        actualOutputJson: null,
        details: "Validation blocked because the Problem Variant contains contradictory numeric constraints.",
        checkedAssertions: [],
      };
    }
    if (!supported) {
      return {
        testCaseId: testCase.id,
        status: "UNSUPPORTED",
        expectedOutputJson: testCase.expectedOutputJson,
        actualOutputJson: null,
        details: `No trusted reference evaluator is registered for algorithm '${context.algorithm}'. The case remains unverified.`,
        checkedAssertions: [],
      };
    }

    const parsedInput = parseSlidingWindowInput(testCase.inputDataJson, context.constraints ?? []);
    if (!parsedInput.parsed) {
      return {
        testCaseId: testCase.id,
        status: "INVALID_INPUT",
        expectedOutputJson: testCase.expectedOutputJson,
        actualOutputJson: null,
        details: parsedInput.error ?? "Input could not be validated against the variant contract.",
        checkedAssertions: [],
      };
    }
    const actual = trustedSlidingWindowReference(parsedInput.parsed.values, parsedInput.parsed.windowSize);
    const actualOutputJson = JSON.stringify(actual);
    const checkedAssertions = ["Input is valid under the supported fixed-size sliding-window contract.", "Reference output has length n-k+1.", "Every reference output equals the direct sum of its corresponding window."];

    if (testCase.oracleType === "PROPERTY") {
      if (!testCase.property?.trim() || !Array.isArray(testCase.assertions) || testCase.assertions.length === 0) {
        return {
          testCaseId: testCase.id,
          status: "INVALID_INPUT",
          expectedOutputJson: testCase.expectedOutputJson,
          actualOutputJson,
          details: "Property case is missing a property description or assertion metadata.",
          checkedAssertions,
        };
      }
      return {
        testCaseId: testCase.id,
        status: "VERIFIED",
        expectedOutputJson: testCase.expectedOutputJson,
        actualOutputJson,
        details: "The supported concrete length and window-sum invariants passed. The prose property itself was not executed as code and this does not prove a universal property.",
        checkedAssertions,
      };
    }

    const expected = parseJson(testCase.expectedOutputJson);
    if (expected === null && testCase.expectedOutputJson.trim() !== "null") {
      return {
        testCaseId: testCase.id,
        status: "INVALID_INPUT",
        expectedOutputJson: testCase.expectedOutputJson,
        actualOutputJson,
        details: "Stored expectedOutputJson is not valid JSON.",
        checkedAssertions,
      };
    }
    const matches = stableJson(expected) === stableJson(actual);
    return {
      testCaseId: testCase.id,
      status: matches ? "VERIFIED" : "MISMATCH",
      expectedOutputJson: testCase.expectedOutputJson,
      actualOutputJson,
      details: matches
        ? "AI-proposed expected output matches the trusted deterministic reference output."
        : "AI-proposed expected output differs from the trusted deterministic reference output.",
      checkedAssertions,
    };
  });

  const passedCases = caseResults.filter((item) => item.status === "VERIFIED").length;
  const failedCases = caseResults.filter((item) => item.status === "MISMATCH").length;
  const invalidCases = caseResults.filter((item) => item.status === "INVALID_INPUT" || item.status === "CONTRADICTION").length;
  const unsupportedCases = caseResults.filter((item) => item.status === "UNSUPPORTED").length;
  let status: AiProblemTestValidationResult["status"];
  if (contradictionIssues.length > 0) status = "BLOCKED";
  else if (!supported || (unsupportedCases === caseResults.length && caseResults.length > 0)) status = "UNSUPPORTED";
  else if (failedCases > 0 || invalidCases > 0) status = "FAILED";
  else if (unsupportedCases > 0) status = "PARTIAL";
  else status = "PASSED";

  const summary = status === "PASSED"
    ? "All supported test cases passed the trusted reference checks. The suite remains a draft and must not be auto-published."
    : status === "BLOCKED"
      ? "Validation was blocked because the variant constraints are contradictory. Correct the Problem Variant before rerunning."
      : status === "UNSUPPORTED"
        ? "No registered trusted reference evaluator supports this algorithm. Cases remain unverified."
        : status === "PARTIAL"
          ? "Some cases passed, but unsupported cases remain unverified."
          : "One or more test cases failed reference validation or input checks.";

  return {
    strategy: AI_PROBLEM_TEST_VALIDATION_STRATEGY,
    status,
    totalCases: caseResults.length,
    passedCases,
    failedCases,
    invalidCases,
    unsupportedCases,
    contradictionCount: contradictionIssues.length,
    contradictionIssues,
    caseResults,
    summary,
  };
}
