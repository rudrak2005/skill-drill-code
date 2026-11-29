import assert from "node:assert/strict";
import { test } from "node:test";
import {
  RECOMMENDATION_ENGINE_VERSION,
  calculateDifficultyStepUpPriority,
  calculateSpacedReviewPriority,
  calculateWeakTopicPriority,
  NEXT_DIFFICULTY_MAP,
} from "../dist/modules/recommendations/recommendations.utils.js";
import { RecommendationsService } from "../dist/modules/recommendations/recommendations.service.js";

test("Day 47 recommendation engine algorithm is versioned", () => {
  assert.equal(RECOMMENDATION_ENGINE_VERSION, "day47-recommendations-v1");
});

test("next difficulty progression maps according to product-native hierarchy", () => {
  assert.equal(NEXT_DIFFICULTY_MAP.ROOKIE, "CORE");
  assert.equal(NEXT_DIFFICULTY_MAP.CORE, "ELITE");
  assert.equal(NEXT_DIFFICULTY_MAP.ELITE, "APEX");
  assert.equal(NEXT_DIFFICULTY_MAP.APEX, "QUANTUM");
  assert.equal(NEXT_DIFFICULTY_MAP.QUANTUM, "MINDBEND");

  assert.equal(NEXT_DIFFICULTY_MAP.Rookie, "Core");
  assert.equal(NEXT_DIFFICULTY_MAP.Core, "Elite");
  assert.equal(NEXT_DIFFICULTY_MAP.Elite, "Apex");
});

test("weak topic priority awards higher urgency for low mastery and high errors", () => {
  const struggling = calculateWeakTopicPriority(20, 8); // 20% mastery, 8 errors
  const proficient = calculateWeakTopicPriority(80, 0); // 80% mastery, 0 errors

  assert.ok(struggling > 80, `Expected > 80, got ${struggling}`);
  assert.ok(struggling > proficient, `Struggling score ${struggling} should exceed proficient ${proficient}`);
});

test("spaced review priority peaks between 14 and 21 days", () => {
  const fresh = calculateSpacedReviewPriority(3);
  const idealWindow = calculateSpacedReviewPriority(16);
  const distant = calculateSpacedReviewPriority(40);

  assert.equal(fresh, 30);
  assert.ok(idealWindow >= 80, `Expected >= 80 for 16 days, got ${idealWindow}`);
  assert.ok(idealWindow > distant, `Ideal window ${idealWindow} should exceed distant ${distant}`);
});

test("difficulty step-up priority activates only when mastery is sufficient", () => {
  const notReady = calculateDifficultyStepUpPriority(45);
  const readyForStepUp = calculateDifficultyStepUpPriority(80);

  assert.equal(notReady, 40);
  assert.ok(readyForStepUp >= 85, `Expected >= 85, got ${readyForStepUp}`);
});

test("service getUserRecommendations generates weak topic, spaced review, and step-up candidates", async () => {
  const userId = "123e4567-e89b-42d3-a456-426614174000";

  const mockSkillsService = {
    async getUserSkillGraph() {
      return {
        topicMasteries: [
          {
            topicId: "t-1",
            topicSlug: "dynamic-programming",
            topicName: "Dynamic Programming",
            masteryScore: 35,
            masteryLevel: "Competent",
            solvedCount: 1,
            attemptCount: 5,
            errorCount: 4,
            difficultyBreakdown: { CORE: 1 },
          },
          {
            topicId: "t-2",
            topicSlug: "two-pointers",
            topicName: "Two Pointers",
            masteryScore: 85,
            masteryLevel: "Master",
            solvedCount: 6,
            attemptCount: 6,
            errorCount: 0,
            difficultyBreakdown: { CORE: 6 },
          },
        ],
      };
    },
  };

  const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

  const mockPublicProblems = [
    {
      id: "p-dp-unsolved",
      slug: "coin-change-variant",
      publishedVersion: {
        title: "Coin Change Variant",
        difficulty: "CORE",
        topics: [{ topic: { id: "t-1", slug: "dynamic-programming", name: "Dynamic Programming" } }],
      },
    },
    {
      id: "p-solved-old",
      slug: "two-sum-classic",
      publishedVersion: {
        title: "Two Sum Classic",
        difficulty: "CORE",
        topics: [{ topic: { id: "t-2", slug: "two-pointers", name: "Two Pointers" } }],
      },
    },
    {
      id: "p-tp-elite",
      slug: "trapping-rain-water",
      publishedVersion: {
        title: "Trapping Rain Water",
        difficulty: "ELITE",
        topics: [{ topic: { id: "t-2", slug: "two-pointers", name: "Two Pointers" } }],
      },
    },
  ];

  const mockSubmissions = [
    {
      problemId: "p-solved-old",
      verdict: "ACCEPTED",
      createdAt: fourteenDaysAgo,
    },
    {
      problemId: "p-dp-unsolved",
      verdict: "WRONG_ANSWER",
      createdAt: new Date(),
    },
  ];

  let recommendationUpserted = false;

  const mockPrisma = {
    problemSubmission: {
      async findMany() { return mockSubmissions; },
    },
    problem: {
      async findMany() { return mockPublicProblems; },
    },
    userProblemRecommendation: {
      async findMany() { return []; },
      async upsert() { recommendationUpserted = true; return {}; },
    },
  };

  const service = new RecommendationsService(mockSkillsService);
  service.prisma = mockPrisma;

  const result = await service.getUserRecommendations(userId);
  assert.equal(result.version, RECOMMENDATION_ENGINE_VERSION);
  assert.ok(result.recommendations.length >= 2);
  assert.ok(result.nextBestChallenge !== null);

  const weakTopicRec = result.recommendations.find((r) => r.strategy === "WEAK_TOPIC");
  assert.ok(weakTopicRec);
  assert.equal(weakTopicRec.problemSlug, "coin-change-variant");

  const spacedReviewRec = result.recommendations.find((r) => r.strategy === "SPACED_REVIEW");
  assert.ok(spacedReviewRec);
  assert.equal(spacedReviewRec.problemSlug, "two-sum-classic");

  const stepUpRec = result.recommendations.find((r) => r.strategy === "DIFFICULTY_STEP_UP");
  assert.ok(stepUpRec);
  assert.equal(stepUpRec.problemSlug, "trapping-rain-water");
});

test("service dismissRecommendation marks recommendation as dismissed", async () => {
  const userId = "123e4567-e89b-42d3-a456-426614174000";
  const problemId = "p-1";

  let dismissedFlag = false;
  const mockPrisma = {
    userProblemRecommendation: {
      async findUnique() { return { id: "rec-1", dismissed: false }; },
      async update({ data }) { dismissedFlag = data.dismissed; return { id: "rec-1", ...data }; },
    },
  };

  const service = new RecommendationsService({});
  service.prisma = mockPrisma;

  await service.dismissRecommendation(userId, problemId, "WEAK_TOPIC");
  assert.equal(dismissedFlag, true);
});
