import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AI_PROBLEM_TEST_VALIDATION_STRATEGY,
  detectProblemConstraintContradictions,
  validateAiProblemTestSuite,
} from "../dist/modules/ai-gateway/ai-problem-test-validation.utils.js";
import { AiGatewayService } from "../dist/modules/ai-gateway/ai-gateway.service.js";

const userId = "123e4567-e89b-42d3-a456-426614174000";
const suiteId = "423e4567-e89b-42d3-a456-426614174000";
const variant = {
  algorithm: "Sliding Window",
  inputSpec: "An integer array readings and an integer k, with 1 <= k <= n.",
  outputSpec: "Return the sum of every contiguous window of size k.",
  constraints: ["1 <= k <= n <= 100000", "-1000000000 <= readings[i] <= 1000000000"],
};
function tc(id, inputData, expectedOutput, oracleType = "EXACT_OUTPUT", property = null) {
  return {
    id,
    category: oracleType === "PROPERTY" ? "PROPERTY" : "NORMAL",
    title: `Case ${id}`,
    inputDataJson: JSON.stringify(inputData),
    expectedOutputJson: JSON.stringify(expectedOutput),
    oracleType,
    property,
    assertions: oracleType === "PROPERTY" ? ["Output length equals n-k+1.", "Each output is the matching window sum."] : ["Expected output matches reference."],
    status: "UNVERIFIED",
    suiteId,
  };
}

function makeSuite(overrides = {}) {
  const testCases = overrides.testCases ?? [
    tc("case-1", { readings: [1, 2, 3, 4, 5], k: 3 }, [6, 9, 12]),
    tc("case-2", { readings: [-5, 0, 5], k: 1 }, [-5, 0, 5]),
    tc("case-3", { readings: [1_000_000_000, 1_000_000_000, 1_000_000_000], k: 3 }, [3_000_000_000]),
    tc("case-4", { readings: [3, -1, 4, 1, 5, -9, 2], k: 3 }, null, "PROPERTY", "Each window sum equals the direct sum; output length is n-k+1."),
  ];
  return {
    id: suiteId,
    userId,
    variantId: "323e4567-e89b-42d3-a456-426614174000",
    status: "DRAFT",
    executionStatus: "NOT_RUN",
    variant: { ...variant, ...(overrides.variant ?? {}) },
    testCases,
  };
}

function makeDb(initialSuite = makeSuite()) {
  const calls = { suiteFindArgs: null, runCreateArgs: null, caseUpdateArgs: [], suiteUpdateArgs: null, runListArgs: null };
  const client = {
    async $transaction(callback) { return callback(client); },
    problemTestSuite: {
      async findFirst(args) { calls.suiteFindArgs = args; return args.where.id === initialSuite.id && args.where.userId === initialSuite.userId ? initialSuite : null; },
      async update(args) { calls.suiteUpdateArgs = args; initialSuite.executionStatus = args.data.executionStatus; return initialSuite; },
    },
    aiGeneratedProblemTestCase: {
      async updateMany(args) { calls.caseUpdateArgs.push(args); return { count: 1 }; },
    },
    problemTestValidationRun: {
      async create(args) {
        calls.runCreateArgs = args;
        return {
          id: "523e4567-e89b-42d3-a456-426614174000",
          ...args.data,
          results: args.data.results.create.map((item, index) => ({ id: `result-${index + 1}`, ...item })),
        };
      },
      async findMany(args) { calls.runListArgs = args; return []; },
    },
  };
  return { client, calls, suite: initialSuite };
}

test("Day 43 uses a bounded trusted-reference strategy, not generated code execution", () => {
  const result = validateAiProblemTestSuite({ ...variant, testCases: [tc("a", { readings: [1, 2, 3, 4, 5], k: 3 }, [6, 9, 12])] });
  assert.equal(AI_PROBLEM_TEST_VALIDATION_STRATEGY, "TRUSTED_REFERENCE");
  assert.equal(result.status, "PASSED");
  assert.equal(result.caseResults[0].status, "VERIFIED");
});

test("trusted reference validates sums beyond signed 32-bit range", () => {
  const result = validateAiProblemTestSuite({ ...variant, testCases: [tc("large-sum", { readings: [1_000_000_000, 1_000_000_000, 1_000_000_000], k: 3 }, [3_000_000_000])] });
  assert.equal(result.caseResults[0].actualOutputJson, "[3000000000]");
  assert.equal(result.caseResults[0].status, "VERIFIED");
});

test("expected-output mismatch is marked MISMATCH rather than silently trusted", () => {
  const result = validateAiProblemTestSuite({ ...variant, testCases: [tc("bad", { readings: [1, 2, 3], k: 2 }, [4, 6])] });
  assert.equal(result.status, "FAILED");
  assert.equal(result.caseResults[0].status, "MISMATCH");
  assert.equal(result.caseResults[0].actualOutputJson, "[3,5]");
});

test("property checks validate concrete invariants but do not execute assertion text", () => {
  const result = validateAiProblemTestSuite({ ...variant, testCases: [tc("property", { readings: [3, -1, 4, 1], k: 2 }, null, "PROPERTY", "Every output equals the matching window sum.")] });
  assert.equal(result.caseResults[0].status, "VERIFIED");
  assert.match(result.caseResults[0].details, /was not executed as code/i);
});

test("impossible window size is rejected as INVALID_INPUT", () => {
  const result = validateAiProblemTestSuite({ ...variant, testCases: [tc("invalid", { readings: [1, 2], k: 3 }, [3])] });
  assert.equal(result.status, "FAILED");
  assert.equal(result.caseResults[0].status, "INVALID_INPUT");
});

test("contradictory numeric bounds block all case validation", () => {
  assert.deepEqual(detectProblemConstraintContradictions(["5 <= k", "k <= 2"]), ["Contradictory numeric bounds for k: minimum 5 exceeds maximum 2."]);
  const result = validateAiProblemTestSuite({ ...variant, constraints: ["5 <= k", "k <= 2"], testCases: [tc("a", { readings: [1, 2], k: 1 }, [1, 2])] });
  assert.equal(result.status, "BLOCKED");
  assert.equal(result.caseResults[0].status, "CONTRADICTION");
});

test("unknown algorithm remains UNSUPPORTED instead of guessing an oracle", () => {
  const result = validateAiProblemTestSuite({ ...variant, algorithm: "Dijkstra", testCases: [tc("a", { readings: [1, 2], k: 1 }, [1, 2])] });
  assert.equal(result.status, "UNSUPPORTED");
  assert.equal(result.caseResults[0].status, "UNSUPPORTED");
});

test("service validates only a suite owned by the authenticated user and persists an audit run", async () => {
  const db = makeDb();
  const service = new AiGatewayService(db, {}, {});
  const result = await service.validateProblemTestSuite(userId, suiteId);
  assert.deepEqual(db.calls.suiteFindArgs.where, { id: suiteId, userId });
  assert.equal(db.calls.runCreateArgs.data.strategy, "TRUSTED_REFERENCE");
  assert.equal(db.calls.runCreateArgs.data.status, "PASSED");
  assert.equal(db.calls.runCreateArgs.data.results.create.length, 4);
  assert.equal(db.calls.caseUpdateArgs.length, 4);
  assert.equal(db.calls.suiteUpdateArgs.data.executionStatus, "VALIDATED");
  assert.equal(result.run.status, "PASSED");
});

test("service rejects a suite that does not belong to the user", async () => {
  const db = makeDb();
  const service = new AiGatewayService(db, {}, {});
  await assert.rejects(() => service.validateProblemTestSuite("999e4567-e89b-42d3-a456-426614174000", suiteId), /not found/i);
  assert.equal(db.calls.runCreateArgs, null);
});

test("validation history remains owner-scoped", async () => {
  const db = makeDb();
  const service = new AiGatewayService(db, {}, {});
  await service.listProblemTestValidationRuns(userId, suiteId);
  assert.deepEqual(db.calls.suiteFindArgs.where, { id: suiteId, userId });
  assert.deepEqual(db.calls.runListArgs.where, { suiteId, userId });
  assert.equal(db.calls.runListArgs.take, 20);
});
