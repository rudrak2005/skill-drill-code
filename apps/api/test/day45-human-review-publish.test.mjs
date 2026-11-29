import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AI_PROBLEM_REVIEW_VERSION,
  getDecisionTransition,
  getPublishBlocker,
  getReviewSubmissionBlocker,
  isAuthorizedProblemReviewer,
  parseReviewerIds,
} from "../dist/modules/ai-gateway/ai-problem-review.utils.js";
import { AiGatewayService } from "../dist/modules/ai-gateway/ai-gateway.service.js";

const passingPrerequisites = {
  variantStatus: "DRAFT",
  reviewStatus: "NOT_SUBMITTED",
  validationStatus: "PASSED",
  similarityStatus: "NOVEL_CANDIDATE",
  independentComparisonCount: 1,
};

test("Day 45 review policy is explicitly versioned", () => {
  assert.equal(AI_PROBLEM_REVIEW_VERSION, "day45-human-review-v1");
});

test("reviewer allowlist parses comma-separated user IDs without empty entries", () => {
  assert.deepEqual([...parseReviewerIds("user-a, user-b,,user-c")], ["user-a", "user-b", "user-c"]);
});

test("production reviewer access requires an allowlisted reviewer and blocks self-review", () => {
  const allowlistedReviewerIds = new Set(["reviewer-1", "author-1"]);
  assert.equal(isAuthorizedProblemReviewer({ reviewerId: "reviewer-1", authorId: "author-1", allowlistedReviewerIds, allowSelfReviewInDevelopment: false }), true);
  assert.equal(isAuthorizedProblemReviewer({ reviewerId: "author-1", authorId: "author-1", allowlistedReviewerIds, allowSelfReviewInDevelopment: false }), false);
  assert.equal(isAuthorizedProblemReviewer({ reviewerId: "unknown", authorId: "author-1", allowlistedReviewerIds, allowSelfReviewInDevelopment: false }), false);
});

test("explicit development-only self-review can be enabled for local smoke testing", () => {
  assert.equal(isAuthorizedProblemReviewer({ reviewerId: "author-1", authorId: "author-1", allowlistedReviewerIds: new Set(), allowSelfReviewInDevelopment: true }), true);
});

test("submission requires a passing reference validation and a usable independent similarity comparison", () => {
  assert.equal(getReviewSubmissionBlocker(passingPrerequisites), null);
  assert.match(getReviewSubmissionBlocker({ ...passingPrerequisites, validationStatus: "FAILED" }), /PASSED/i);
  assert.match(getReviewSubmissionBlocker({ ...passingPrerequisites, independentComparisonCount: 0 }), /independent/i);
  assert.match(getReviewSubmissionBlocker({ ...passingPrerequisites, similarityStatus: "DUPLICATE_RISK" }), /duplicate risk/i);
  assert.match(getReviewSubmissionBlocker({ ...passingPrerequisites, reviewStatus: "PENDING_REVIEW" }), /already entered/i);
});

test("only a pending review can be approved or rejected", () => {
  assert.equal(getDecisionTransition("PENDING_REVIEW", "APPROVE"), "APPROVED");
  assert.equal(getDecisionTransition("PENDING_REVIEW", "REJECT"), "REJECTED");
  assert.throws(() => getDecisionTransition("DRAFT", "APPROVE"), /PENDING_REVIEW/i);
});

test("final publish requires explicit confirmation, approval, current passing validation and acceptable similarity", () => {
  const approved = { reviewStatus: "APPROVED", confirmation: "PUBLISH", validationStatus: "PASSED", similarityStatus: "NOVEL_CANDIDATE" };
  assert.equal(getPublishBlocker(approved), null);
  assert.match(getPublishBlocker({ ...approved, confirmation: "yes" }), /confirmation/i);
  assert.match(getPublishBlocker({ ...approved, reviewStatus: "PENDING_REVIEW" }), /APPROVED/i);
  assert.match(getPublishBlocker({ ...approved, validationStatus: "FAILED" }), /PASSED/i);
  assert.match(getPublishBlocker({ ...approved, similarityStatus: "DUPLICATE_RISK" }), /similarity/i);
});

const authorId = "123e4567-e89b-42d3-a456-426614174000";
const reviewerId = "223e4567-e89b-42d3-a456-426614174000";
const variantId = "323e4567-e89b-42d3-a456-426614174000";

function makeReviewDb(initialReviewStatus = "NOT_SUBMITTED") {
  const calls = { update: null, createReview: null };
  let currentReviewStatus = initialReviewStatus;
  let currentStatus = initialReviewStatus === "PUBLISHED" ? "PUBLISHED" : "DRAFT";

  const variantRecord = {
    id: variantId,
    userId: authorId,
    dnaId: "423e4567-e89b-42d3-a456-426614174000",
    status: currentStatus,
    reviewStatus: currentReviewStatus,
    title: "Test Variant Problem",
    variantType: "DOMAIN",
    algorithm: "Two Pointers",
    dataStructures: ["Array"],
    inputSpec: "Array of integers",
    outputSpec: "Single integer",
    constraints: ["1 <= n <= 1000"],
    objective: "Find the optimal window",
    simulationModel: "Slide two pointers",
    interviewAngle: "Two pointer interval logic",
    difficultyClass: "Core",
    transformationSummary: "Domain adaptation",
    dna: { title: "Parent DNA", sourceId: "523e4567-e89b-42d3-a456-426614174000" },
    testSuites: [{
      validationRuns: [{ status: "PASSED", passedCases: 5, totalCases: 5 }],
      testCases: [],
    }],
    similarityAssessments: [{
      status: "NOVEL_CANDIDATE",
      comparisonCount: 2,
      comparisons: [],
    }],
    reviewEvents: [],
  };

  const client = {
    async $transaction(cb) { return cb(client); },
    problemVariant: {
      async findFirst(args) {
        if (args.where?.id === variantId) {
          if (args.where?.status === "PUBLISHED" && currentStatus !== "PUBLISHED") {
            return null;
          }
          return {
            ...variantRecord,
            status: currentStatus,
            reviewStatus: currentReviewStatus,
          };
        }
        return null;
      },
      async findMany() {
        return [{ ...variantRecord, status: currentStatus, reviewStatus: currentReviewStatus }];
      },
      async update(args) {
        calls.update = args;
        if (args.data.reviewStatus) currentReviewStatus = args.data.reviewStatus;
        if (args.data.status) currentStatus = args.data.status;
        return { ...variantRecord, ...args.data };
      },
    },
    problemVariantReview: {
      async create(args) {
        calls.createReview = args;
        return { id: "rev-uuid-1", ...args.data };
      },
    },
  };

  return { client, calls };
}

test("service submitProblemVariantForReview: transitions status and logs audit event", async () => {
  const db = makeReviewDb("NOT_SUBMITTED");
  const service = new AiGatewayService(db, {}, {});
  const result = await service.submitProblemVariantForReview(authorId, variantId, { comment: "Ready for review" });
  assert.equal(db.calls.update.data.reviewStatus, "PENDING_REVIEW");
  assert.equal(db.calls.createReview.data.action, "SUBMITTED");
  assert.equal(db.calls.createReview.data.comment, "Ready for review");
  assert.equal(result.variant.reviewStatus, "PENDING_REVIEW");
});

test("service listProblemVariantReviewQueue: enforces reviewer permissions", async () => {
  process.env.AI_PROBLEM_REVIEWER_USER_IDS = reviewerId;
  delete process.env.AI_ALLOW_SELF_REVIEW;
  const db = makeReviewDb("PENDING_REVIEW");
  const service = new AiGatewayService(db, {}, {});

  const queue = await service.listProblemVariantReviewQueue(reviewerId);
  assert.equal(queue.items.length, 1);

  await assert.rejects(() => service.listProblemVariantReviewQueue("random-user-id"), /configured human reviewer/i);
});

test("service decideProblemVariantReview: transitions to APPROVED and requires min 10 chars comment", async () => {
  process.env.AI_PROBLEM_REVIEWER_USER_IDS = reviewerId;
  const db = makeReviewDb("PENDING_REVIEW");
  const service = new AiGatewayService(db, {}, {});

  await assert.rejects(
    () => service.decideProblemVariantReview(reviewerId, variantId, { decision: "APPROVE", comment: "Too short" }),
    /10 to 2000 characters/i,
  );

  const result = await service.decideProblemVariantReview(reviewerId, variantId, {
    decision: "APPROVE",
    comment: "This solution and problem formulation are original and correct.",
  });
  assert.equal(db.calls.update.data.reviewStatus, "APPROVED");
  assert.equal(db.calls.createReview.data.action, "APPROVED");
  assert.equal(result.variant.reviewStatus, "APPROVED");
});

test("service publishProblemVariant: requires PUBLISH confirmation and publishes variant", async () => {
  process.env.AI_PROBLEM_REVIEWER_USER_IDS = reviewerId;
  const db = makeReviewDb("APPROVED");
  const service = new AiGatewayService(db, {}, {});

  await assert.rejects(
    () => service.publishProblemVariant(reviewerId, variantId, { confirmation: "INVALID" }),
    /confirmation/i,
  );

  const result = await service.publishProblemVariant(reviewerId, variantId, { confirmation: "PUBLISH" });
  assert.equal(db.calls.update.data.status, "PUBLISHED");
  assert.equal(db.calls.update.data.reviewStatus, "PUBLISHED");
  assert.equal(db.calls.createReview.data.action, "PUBLISHED");
  assert.equal(result.variant.status, "PUBLISHED");
});

test("service getPublishedProblemVariant: returns published variant or throws if not published", async () => {
  const dbNotPublished = makeReviewDb("APPROVED");
  const serviceNotPublished = new AiGatewayService(dbNotPublished, {}, {});
  await assert.rejects(() => serviceNotPublished.getPublishedProblemVariant(variantId), /not found/i);

  const dbPublished = makeReviewDb("PUBLISHED");
  const servicePublished = new AiGatewayService(dbPublished, {}, {});
  const result = await servicePublished.getPublishedProblemVariant(variantId);
  assert.equal(result.variant.title, "Test Variant Problem");
  assert.equal(result.variant.status, "PUBLISHED");
});
