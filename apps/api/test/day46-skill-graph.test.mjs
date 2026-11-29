import assert from "node:assert/strict";
import { test } from "node:test";
import {
  SKILL_GRAPH_ALGORITHM_VERSION,
  calculateRecencyDecay,
  calculateTopicMastery,
  getMasteryTier,
  buildRadarData,
  TOPIC_PREREQUISITE_EDGES,
  DIFFICULTY_WEIGHTS,
} from "../dist/modules/skills/skill-graph.utils.js";
import { SkillsService } from "../dist/modules/skills/skills.service.js";

test("Day 46 skill graph algorithm is versioned", () => {
  assert.equal(SKILL_GRAPH_ALGORITHM_VERSION, "day46-skill-graph-v1");
});

test("mastery tier mapping correctly covers 5 standard proficiency bands", () => {
  assert.equal(getMasteryTier(0), "Novice");
  assert.equal(getMasteryTier(15), "Novice");
  assert.equal(getMasteryTier(20), "Competent");
  assert.equal(getMasteryTier(40), "Competent");
  assert.equal(getMasteryTier(45), "Proficient");
  assert.equal(getMasteryTier(65), "Proficient");
  assert.equal(getMasteryTier(70), "Master");
  assert.equal(getMasteryTier(85), "Master");
  assert.equal(getMasteryTier(88), "Grandmaster");
  assert.equal(getMasteryTier(100), "Grandmaster");
});

test("recency decay awards 1.0 for recent activity and decays over time", () => {
  const now = new Date("2026-11-26T00:00:00Z");
  assert.equal(calculateRecencyDecay("2026-11-25T00:00:00Z", now), 1.0);
  assert.equal(calculateRecencyDecay("2026-11-20T00:00:00Z", now), 1.0);

  const twentyDaysAgo = calculateRecencyDecay("2026-11-06T00:00:00Z", now);
  assert.ok(twentyDaysAgo >= 0.8 && twentyDaysAgo < 1.0, `Expected between 0.8 and 1.0, got ${twentyDaysAgo}`);

  const sixtyDaysAgo = calculateRecencyDecay("2026-09-27T00:00:00Z", now);
  assert.ok(sixtyDaysAgo >= 0.6 && sixtyDaysAgo <= 0.8, `Expected between 0.6 and 0.8, got ${sixtyDaysAgo}`);

  const fourMonthsAgo = calculateRecencyDecay("2026-07-20T00:00:00Z", now);
  assert.ok(fourMonthsAgo <= 0.6, `Expected <= 0.6, got ${fourMonthsAgo}`);
});

test("zero solved problems yields 0 mastery and Novice tier", () => {
  const raw = {
    topicId: "t-1",
    topicSlug: "arrays",
    topicName: "Arrays",
    solvedCount: 0,
    attemptCount: 3,
    errorCount: 3,
    hintCount: 1,
    avgSolveTimeSeconds: null,
    lastActivityAt: new Date().toISOString(),
    difficultyCounts: {},
    verdictCounts: { WRONG_ANSWER: 3 },
  };
  const result = calculateTopicMastery(raw);
  assert.equal(result.masteryScore, 0);
  assert.equal(result.masteryLevel, "Novice");
  assert.equal(result.solvedCount, 0);
  assert.equal(result.accuracyPercent, 0);
});

test("difficulty depth increases mastery points significantly", () => {
  const now = new Date("2026-11-26T00:00:00Z");
  const rookieRaw = {
    topicId: "t-1",
    topicSlug: "arrays",
    topicName: "Arrays",
    solvedCount: 5,
    attemptCount: 5,
    errorCount: 0,
    hintCount: 0,
    avgSolveTimeSeconds: 300,
    lastActivityAt: "2026-11-25T00:00:00Z",
    difficultyCounts: { ROOKIE: 5 },
    verdictCounts: { ACCEPTED: 5 },
  };
  const apexRaw = {
    topicId: "t-1",
    topicSlug: "arrays",
    topicName: "Arrays",
    solvedCount: 5,
    attemptCount: 5,
    errorCount: 0,
    hintCount: 0,
    avgSolveTimeSeconds: 1500,
    lastActivityAt: "2026-11-25T00:00:00Z",
    difficultyCounts: { APEX: 5 },
    verdictCounts: { ACCEPTED: 5 },
  };

  const rookieResult = calculateTopicMastery(rookieRaw, now);
  const apexResult = calculateTopicMastery(apexRaw, now);

  assert.ok(apexResult.masteryScore > rookieResult.masteryScore, `Apex score ${apexResult.masteryScore} should exceed Rookie score ${rookieResult.masteryScore}`);
});

test("high error rate and hint reliance penalize mastery score", () => {
  const now = new Date("2026-11-26T00:00:00Z");
  const cleanRaw = {
    topicId: "t-1",
    topicSlug: "trees",
    topicName: "Trees",
    solvedCount: 4,
    attemptCount: 4,
    errorCount: 0,
    hintCount: 0,
    avgSolveTimeSeconds: 600,
    lastActivityAt: "2026-11-25T00:00:00Z",
    difficultyCounts: { CORE: 4 },
    verdictCounts: { ACCEPTED: 4 },
  };
  const strugglingRaw = {
    topicId: "t-1",
    topicSlug: "trees",
    topicName: "Trees",
    solvedCount: 4,
    attemptCount: 16,
    errorCount: 12,
    hintCount: 8,
    avgSolveTimeSeconds: 600,
    lastActivityAt: "2026-11-25T00:00:00Z",
    difficultyCounts: { CORE: 4 },
    verdictCounts: { ACCEPTED: 4, WRONG_ANSWER: 12 },
  };

  const cleanResult = calculateTopicMastery(cleanRaw, now);
  const strugglingResult = calculateTopicMastery(strugglingRaw, now);

  assert.ok(cleanResult.masteryScore > strugglingResult.masteryScore, `Clean score ${cleanResult.masteryScore} should exceed Struggling score ${strugglingResult.masteryScore}`);
  assert.ok(strugglingResult.retryRatio > 3.0);
});

test("radar data dimensions aggregate mapped topic scores cleanly", () => {
  const masteries = [
    {
      topicId: "t-1",
      topicSlug: "arrays",
      topicName: "Arrays",
      masteryScore: 80,
      masteryLevel: "Master",
      solvedCount: 10,
      attemptCount: 10,
      errorCount: 0,
      hintCount: 0,
      retryRatio: 1.0,
      accuracyPercent: 100,
      recencyFactor: 1.0,
      avgSolveTimeSeconds: 300,
      lastActivityAt: null,
      difficultyBreakdown: {},
      errorBreakdown: {},
    },
    {
      topicId: "t-2",
      topicSlug: "dynamic-programming",
      topicName: "Dynamic Programming",
      masteryScore: 60,
      masteryLevel: "Proficient",
      solvedCount: 5,
      attemptCount: 8,
      errorCount: 3,
      hintCount: 1,
      retryRatio: 1.6,
      accuracyPercent: 62.5,
      recencyFactor: 1.0,
      avgSolveTimeSeconds: 900,
      lastActivityAt: null,
      difficultyBreakdown: {},
      errorBreakdown: {},
    },
  ];

  const radar = buildRadarData(masteries);
  assert.equal(radar.length, 6);

  const dsDimension = radar.find((d) => d.dimension === "Data Structures");
  assert.ok(dsDimension);
  assert.ok(dsDimension.score > 0);

  const dpDimension = radar.find((d) => d.dimension === "Dynamic Programming");
  assert.ok(dpDimension);
  assert.ok(dpDimension.score > 0);
});

test("topic prerequisite edges verify DSA lineage", () => {
  assert.ok(TOPIC_PREREQUISITE_EDGES.some((e) => e.source === "arrays" && e.target === "two-pointers"));
  assert.ok(TOPIC_PREREQUISITE_EDGES.some((e) => e.source === "trees" && e.target === "graphs"));
  assert.ok(TOPIC_PREREQUISITE_EDGES.some((e) => e.source === "recursion" && e.target === "dynamic-programming"));
});

test("service getUserSkillGraph returns graph, radar, strongest, and weakest topics", async () => {
  const userId = "123e4567-e89b-42d3-a456-426614174000";
  const mockTopic = {
    id: "topic-uuid-1",
    slug: "arrays",
    name: "Arrays",
    problemVersionLinks: [{
      problemVersionId: "pv-1",
      problemVersion: {
        problemId: "p-1",
        difficulty: "CORE",
        problem: { status: "PUBLISHED", visibility: "PUBLIC" },
      },
    }],
  };
  const mockSubmissions = [
    {
      id: "sub-1",
      problemId: "p-1",
      problemVersionId: "pv-1",
      verdict: "ACCEPTED",
      createdAt: new Date(),
      problemVersion: { difficulty: "CORE" },
    },
  ];
  const mockSessions = [
    {
      problemId: "p-1",
      solveTimeSeconds: 420,
    },
  ];

  let snapshotCreated = false;
  let masteryUpserted = false;

  const mockPrisma = {
    topic: {
      async findMany() { return [mockTopic]; },
      async findUnique({ where }) { return where.slug === "arrays" ? mockTopic : null; },
    },
    problemSubmission: {
      async findMany() { return mockSubmissions; },
    },
    problemSolveSession: {
      async findMany() { return mockSessions; },
    },
    userTopicMastery: {
      async upsert() { masteryUpserted = true; return {}; },
    },
    userSkillGraphSnapshot: {
      async create() { snapshotCreated = true; return {}; },
    },
  };

  const service = new SkillsService();
  service.prisma = mockPrisma;

  const result = await service.getUserSkillGraph(userId);
  assert.equal(result.version, SKILL_GRAPH_ALGORITHM_VERSION);
  assert.ok(result.overallMastery.score > 0);
  assert.equal(result.graph.nodes.length, 1);
  assert.equal(result.graph.nodes[0].id, "arrays");
  assert.equal(result.radarData.length, 6);
  assert.equal(result.strongestTopics.length, 1);
  assert.equal(result.strongestTopics[0].slug, "arrays");
});
