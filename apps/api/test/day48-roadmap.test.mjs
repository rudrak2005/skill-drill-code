import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ROADMAP_ENGINE_VERSION,
  calculateReadinessIndex,
  evaluateCurriculumStages,
  buildDailyPlan,
  CURRICULUM_STAGE_DEFINITIONS,
} from "../dist/modules/roadmap/roadmap.utils.js";
import { RoadmapService } from "../dist/modules/roadmap/roadmap.service.js";

test("Day 48 roadmap engine algorithm is versioned", () => {
  assert.equal(ROADMAP_ENGINE_VERSION, "day48-roadmap-v1");
});

test("curriculum stages are properly structured into 4 progressive stages", () => {
  assert.equal(CURRICULUM_STAGE_DEFINITIONS.length, 4);
  assert.equal(CURRICULUM_STAGE_DEFINITIONS[0].stageIndex, 0);
  assert.equal(CURRICULUM_STAGE_DEFINITIONS[1].stageIndex, 1);
  assert.equal(CURRICULUM_STAGE_DEFINITIONS[2].stageIndex, 2);
  assert.equal(CURRICULUM_STAGE_DEFINITIONS[3].stageIndex, 3);
  assert.ok(CURRICULUM_STAGE_DEFINITIONS[0].minMasteryRequired < CURRICULUM_STAGE_DEFINITIONS[3].minMasteryRequired);
});

test("calculateReadinessIndex accounts for tier targeting and topic masteries", () => {
  const masteries = [
    { topicSlug: "arrays", masteryScore: 90 },
    { topicSlug: "strings", masteryScore: 85 },
    { topicSlug: "hash-tables", masteryScore: 80 },
    { topicSlug: "two-pointers", masteryScore: 75 },
    { topicSlug: "linked-lists", masteryScore: 70 },
    { topicSlug: "stacks", masteryScore: 75 },
    { topicSlug: "queues", masteryScore: 70 },
    { topicSlug: "trees", masteryScore: 60 },
    { topicSlug: "graphs", masteryScore: 50 },
    { topicSlug: "dynamic-programming", masteryScore: 40 },
  ];

  const tier1 = calculateReadinessIndex(masteries, "tier-1", 30);
  const tier3 = calculateReadinessIndex(masteries, "tier-3", 30);

  assert.ok(tier1.overallReadinessScore > 0, "Tier 1 score should be positive");
  assert.ok(tier3.overallReadinessScore > 0, "Tier 3 score should be positive");
  assert.equal(tier1.tierTarget, "tier-1");
  assert.equal(tier3.tierTarget, "tier-3");
  assert.ok(tier1.coreDsaScore >= 70, `Core DSA score expected >= 70, got ${tier1.coreDsaScore}`);
  assert.ok(tier1.advancedParadigmsScore > 0);
});

test("evaluateCurriculumStages marks beginner in Stage 0 as IN_PROGRESS and rest as LOCKED", () => {
  const beginnerMasteries = [
    { topicSlug: "arrays", masteryScore: 15 },
    { topicSlug: "strings", masteryScore: 10 },
  ];

  const { stages, currentStageIndex } = evaluateCurriculumStages(beginnerMasteries);

  assert.equal(currentStageIndex, 0);
  assert.equal(stages[0].status, "IN_PROGRESS");
  assert.equal(stages[1].status, "LOCKED");
  assert.equal(stages[2].status, "LOCKED");
  assert.equal(stages[3].status, "LOCKED");
});

test("evaluateCurriculumStages advances to Stage 1 when Stage 0 criteria are met", () => {
  const stage0CompleteMasteries = [
    { topicSlug: "arrays", masteryScore: 60 },
    { topicSlug: "strings", masteryScore: 55 },
    { topicSlug: "hash-tables", masteryScore: 50 },
    { topicSlug: "two-pointers", masteryScore: 45 },
    { topicSlug: "linked-lists", masteryScore: 40 },
    // Stage 1 incomplete
    { topicSlug: "trees", masteryScore: 10 },
  ];

  const { stages, currentStageIndex } = evaluateCurriculumStages(stage0CompleteMasteries);

  assert.equal(currentStageIndex, 1);
  assert.equal(stages[0].status, "COMPLETED");
  assert.equal(stages[1].status, "IN_PROGRESS");
  assert.equal(stages[2].status, "LOCKED");
  assert.equal(stages[3].status, "LOCKED");
});

test("buildDailyPlan formats daily tasks and preserves existing completed state", () => {
  const recommendations = [
    {
      problem: { id: "prob-1", title: "Two Sum", slug: "two-sum", difficulty: "ROOKIE" },
      strategy: "WEAK_TOPIC_RECOVERY",
      targetTopic: "arrays",
      reason: "Reinforce array indexing.",
    },
    {
      problem: { id: "prob-2", title: "LRU Cache", slug: "lru-cache", difficulty: "CORE" },
      strategy: "SPACED_REVIEW",
      targetTopic: "hash-tables",
      reason: "Solidify 14-day memory retention.",
    },
  ];

  const initialPlan = buildDailyPlan(45, recommendations, "2026-11-26");
  assert.equal(initialPlan.targetDailyMinutes, 45);
  assert.equal(initialPlan.tasks.length, 3);
  assert.equal(initialPlan.completedMinutes, 0);
  assert.equal(initialPlan.tasks[0].completed, false);
  assert.equal(initialPlan.tasks[0].problemSlug, "two-sum");

  // Check off task 1 and re-generate
  const existingTasks = [
    { ...initialPlan.tasks[0], completed: true },
    initialPlan.tasks[1],
  ];

  const refreshedPlan = buildDailyPlan(45, recommendations, "2026-11-26", existingTasks);
  assert.equal(refreshedPlan.tasks[0].completed, true);
  assert.ok(refreshedPlan.completedMinutes > 0);
});

test("RoadmapService unit integration produces consistent personalized roadmap", async () => {
  const mockSkillsService = {
    async getUserSkillGraph() {
      return {
        topicMasteries: [
          { topicSlug: "arrays", masteryScore: 70 },
          { topicSlug: "strings", masteryScore: 60 },
          { topicSlug: "hash-tables", masteryScore: 50 },
          { topicSlug: "two-pointers", masteryScore: 40 },
          { topicSlug: "linked-lists", masteryScore: 45 },
          { topicSlug: "trees", masteryScore: 20 },
        ],
      };
    },
  };

  const mockRecommendationsService = {
    async getUserRecommendations() {
      return {
        recommendations: [
          {
            problemId: "p-100",
            problemTitle: "Binary Tree Inorder Traversal",
            problemSlug: "binary-tree-inorder-traversal",
            difficulty: "CORE",
            targetTopicSlug: "trees",
            strategy: "WEAK_TOPIC_RECOVERY",
            priorityScore: 92,
            reason: "Target weak tree traversal fundamentals.",
          },
        ],
      };
    },
  };

  const service = new RoadmapService(mockSkillsService, mockRecommendationsService);

  let storedRoadmap = null;

  // Mock Prisma client
  service.prisma = {
    userRoadmap: {
      async findUnique() {
        return storedRoadmap;
      },
      async upsert({ create, update }) {
        if (!storedRoadmap) {
          storedRoadmap = { ...create, id: "roadmap-123" };
        } else {
          storedRoadmap = { ...storedRoadmap, ...update };
        }
        return storedRoadmap;
      },
      async update({ data }) {
        storedRoadmap = { ...storedRoadmap, ...data };
        return storedRoadmap;
      },
    },
    problemSubmission: {
      async count() {
        return 12;
      },
    },
  };

  const result = await service.getUserRoadmap("user-test-uuid");

  assert.equal(result.version, ROADMAP_ENGINE_VERSION);
  assert.equal(result.targetRole, "Full Stack / SDE");
  assert.equal(result.targetCompanyTier, "tier-1");
  assert.equal(result.currentStageIndex, 1); // Stage 0 complete, Stage 1 in progress
  assert.equal(result.stages.length, 4);
  assert.equal(result.dailyPlan.tasks.length, 3);
  assert.equal(result.dailyPlan.tasks[0].problemSlug, "binary-tree-inorder-traversal");

  // Toggle a task
  const taskId = result.dailyPlan.tasks[0].id;
  const toggleResult = await service.toggleDailyTask("user-test-uuid", taskId);
  assert.equal(toggleResult.success, true);
  assert.equal(toggleResult.dailyPlan.tasks[0].completed, true);
  assert.ok(toggleResult.dailyPlan.completedMinutes > 0);
});
