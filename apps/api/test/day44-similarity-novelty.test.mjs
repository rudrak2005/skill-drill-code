import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AI_PROBLEM_SIMILARITY_VERSION,
  assessProblemVariantNovelty,
} from "../dist/modules/ai-gateway/ai-problem-similarity.utils.js";
import { AiGatewayService } from "../dist/modules/ai-gateway/ai-gateway.service.js";

const userId = "123e4567-e89b-42d3-a456-426614174000";
const variantId = "223e4567-e89b-42d3-a456-426614174000";
const dnaId = "323e4567-e89b-42d3-a456-426614174000";

const baseDna = {
  id: dnaId,
  entityType: "PARENT_DNA",
  title: "Sliding Window Subarray Sums",
  algorithm: "Sliding Window",
  dataStructures: ["Array"],
  inputSpec: "An integer array nums of length n and integer k, 1 <= k <= n.",
  outputSpec: "Return an array with the sum of every contiguous subarray of size k.",
  constraints: ["1 <= k <= n <= 100000", "-1000000000 <= nums[i] <= 1000000000"],
  objective: "Compute each fixed-size contiguous subarray sum efficiently.",
  simulationModel: "Sum the first k values, then subtract the outgoing value and add the incoming value.",
  interviewAngle: "Evaluate an O(n) sliding window over an array.",
};

function doc(overrides = {}) {
  return {
    ...baseDna,
    id: variantId,
    entityType: "VARIANT",
    title: "Sliding Sensor Batch Telemetry Aggregation",
    inputSpec: "An integer array readings of length n and windowSize k, where 1 <= k <= n.",
    outputSpec: "Return chronological sums for every consecutive batch of exactly k sensor readings.",
    constraints: ["1 <= k <= n <= 100000", "-1000000000 <= readings[i] <= 1000000000"],
    objective: "Compute the aggregated telemetry sum for every consecutive batch of fixed size k.",
    simulationModel: "Sum the first k sensor readings and slide by subtracting outgoing and adding incoming readings.",
    interviewAngle: "Assess incremental contiguous aggregation in O(n).",
    transformationSummary: "Reframe array sums as environmental sensor telemetry.",
    variantType: "DOMAIN",
    ...overrides,
  };
}

function baseContext() {
  return {
    id: variantId,
    userId,
    dnaId,
    variantType: "DOMAIN",
    transformationSummary: "Reframe array sums as environmental sensor telemetry.",
    title: "Sliding Sensor Batch Telemetry Aggregation",
    algorithm: "Sliding Window",
    dataStructures: ["Array"],
    inputSpec: "An integer array readings of length n and integer k, 1 <= k <= n.",
    outputSpec: "Return chronological sums for every consecutive batch of exactly k sensor readings.",
    constraints: ["1 <= k <= n <= 100000", "-1000000000 <= readings[i] <= 1000000000"],
    objective: "Compute the aggregated telemetry sum for each consecutive batch of fixed size k.",
    simulationModel: "Sum the first k values, then subtract outgoing and add incoming values.",
    interviewAngle: "Assess incremental contiguous aggregation in O(n).",
    difficultyClass: "Elite",
    promptVersion: "day41-problem-variant-v1",
    dna: { ...baseDna, sourceId: "423e4567-e89b-42d3-a456-426614174000", patternId: "523e4567-e89b-42d3-a456-426614174000", promptVersion: "day40-problem-dna-v1" },
  };
}

function makeDb({ owned = true, dnaReferences = [], variantReferences = [] } = {}) {
  const calls = { candidateFind: null, dnaFind: null, variantFindMany: null, create: null, history: null };
  const candidate = baseContext();
  const client = {
    async $transaction(callback) { return callback(client); },
    problemVariant: {
      async findFirst(args) {
        calls.candidateFind = args;
        return owned && args.where.id === variantId && args.where.userId === userId ? candidate : null;
      },
      async findMany(args) {
        calls.variantFindMany = args;
        return variantReferences;
      },
    },
    problemDNA: {
      async findMany(args) { calls.dnaFind = args; return dnaReferences; },
    },
    problemSimilarityAssessment: {
      async create(args) {
        calls.create = args;
        return {
          id: "623e4567-e89b-42d3-a456-426614174000",
          ...args.data,
          comparisons: (args.data.comparisons?.create ?? []).map((item, index) => ({ id: `cmp-${index}`, ...item })),
        };
      },
      async findMany(args) { calls.history = args; return []; },
    },
  };
  return { client, calls };
}

test("Day 44 is deterministic and versioned without silently claiming embedding similarity", () => {
  const result = assessProblemVariantNovelty(doc(), baseDna, []);
  assert.equal(AI_PROBLEM_SIMILARITY_VERSION, "day44-similarity-v1");
  assert.equal(result.algorithmVersion, AI_PROBLEM_SIMILARITY_VERSION);
  assert.equal(result.status, "INSUFFICIENT_COMPARISON");
  assert.equal(result.comparisonCount, 0);
  assert.equal(result.noveltyScore, null);
});

test("identical wording and structure against an independent peer triggers duplicate risk", () => {
  const candidate = doc();
  const duplicate = { ...candidate, id: "723e4567-e89b-42d3-a456-426614174000", entityType: "VARIANT" };
  const result = assessProblemVariantNovelty(candidate, baseDna, [duplicate]);
  assert.equal(result.status, "DUPLICATE_RISK");
  assert.equal(result.maxSimilarity, 100);
  assert.equal(result.noveltyScore, 0);
});

test("a superficial rewrite of the parent is blocked from novelty clearance", () => {
  const parent = { ...baseDna };
  const candidate = { ...parent, id: variantId, entityType: "VARIANT", title: "Sliding Window Subarray Sums Copy" };
  const result = assessProblemVariantNovelty(candidate, parent, []);
  assert.equal(result.superficialRewrite, true);
  assert.equal(result.status, "SUPERFICIAL_REWRITE");
  assert.ok(result.parentComparison.compositeSimilarity >= 90);
});

test("changed domain context remains auditable and parent similarity is kept separate from peer novelty", () => {
  const result = assessProblemVariantNovelty(doc(), baseDna, []);
  assert.equal(result.parentComparison.referenceType, "PARENT_DNA");
  assert.equal(result.parentComparison.isParent, true);
  assert.equal(result.comparisonCount, 0);
  assert.notEqual(result.status, "DUPLICATE_RISK");
});

test("service is owner-scoped, persists scores and lineage provenance", async () => {
  const db = makeDb();
  const service = new AiGatewayService(db, {}, {});
  const result = await service.assessProblemVariantSimilarity(userId, variantId);
  assert.deepEqual(db.calls.candidateFind.where, { id: variantId, userId });
  assert.deepEqual(db.calls.dnaFind.where, { userId, id: { not: dnaId } });
  assert.deepEqual(db.calls.variantFindMany.where, { userId, id: { not: variantId } });
  assert.equal(db.calls.create.data.algorithmVersion, AI_PROBLEM_SIMILARITY_VERSION);
  assert.equal(db.calls.create.data.provenanceJson.includes(dnaId), true);
  assert.equal(db.calls.create.data.comparisons.create[0].referenceType, "PARENT_DNA");
  assert.equal(result.assessment.id, "623e4567-e89b-42d3-a456-426614174000");
});

test("service refuses a variant outside the current user's workspace", async () => {
  const db = makeDb({ owned: false });
  const service = new AiGatewayService(db, {}, {});
  await assert.rejects(() => service.assessProblemVariantSimilarity("999e4567-e89b-42d3-a456-426614174000", variantId), /not found/i);
  assert.equal(db.calls.create, null);
});

test("history verifies ownership before reading and limits records", async () => {
  const db = makeDb();
  const service = new AiGatewayService(db, {}, {});
  await service.listProblemVariantSimilarityAssessments(userId, variantId);
  assert.deepEqual(db.calls.candidateFind.where, { id: variantId, userId });
  assert.deepEqual(db.calls.history.where, { variantId, userId });
  assert.equal(db.calls.history.take, 20);
});
