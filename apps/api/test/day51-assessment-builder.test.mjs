import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ASSESSMENT_BUILDER_VERSION,
  autoSelectQuestions,
  computeAssessmentDistribution,
} from "../dist/modules/assessments/assessments.utils.js";
import { AssessmentsService } from "../dist/modules/assessments/assessments.service.js";

const SAMPLE_BANK = [
  {
    id: "p1",
    questionType: "DSA",
    slug: "two-sum",
    title: "Two Sum",
    difficulty: "ROOKIE",
    topics: ["arrays", "hash-tables"],
    defaultPoints: 50,
    defaultEstimatedMinutes: 15,
  },
  {
    id: "p2",
    questionType: "DSA",
    slug: "lru-cache",
    title: "LRU Cache",
    difficulty: "CORE",
    topics: ["hash-tables", "linked-lists"],
    defaultPoints: 100,
    defaultEstimatedMinutes: 20,
  },
  {
    id: "p3",
    questionType: "DSA",
    slug: "word-ladder",
    title: "Word Ladder",
    difficulty: "ELITE",
    topics: ["graphs", "bfs"],
    defaultPoints: 150,
    defaultEstimatedMinutes: 30,
  },
  {
    id: "s1",
    questionType: "SQL",
    slug: "high-earning-employees",
    title: "High-Earning Department Employees",
    difficulty: "ROOKIE",
    topics: ["filtering & joins"],
    defaultPoints: 50,
    defaultEstimatedMinutes: 15,
  },
];

test("Day 51 Assessment Builder is versioned", () => {
  assert.equal(ASSESSMENT_BUILDER_VERSION, "day51-assessment-builder-v1");
});

test("computeAssessmentDistribution aggregates difficulty, topic, type, points, and duration", () => {
  const dist = computeAssessmentDistribution([
    { questionType: "DSA", difficulty: "ROOKIE", topics: ["arrays"], points: 50, estimatedMinutes: 15 },
    { questionType: "DSA", difficulty: "CORE", topics: ["arrays", "trees"], points: 100, estimatedMinutes: 20 },
    { questionType: "SQL", difficulty: "CORE", topics: ["joins"], points: 100, estimatedMinutes: 20 },
  ]);

  assert.equal(dist.totalQuestions, 3);
  assert.equal(dist.totalPoints, 250);
  assert.equal(dist.estimatedTotalMinutes, 55);
  assert.equal(dist.byDifficulty.find((d) => d.difficulty === "CORE")?.count, 2);
  assert.equal(dist.byTopic[0].topic, "arrays");
  assert.equal(dist.byType.find((t) => t.questionType === "SQL")?.count, 1);
});

test("autoSelectQuestions honors difficultyMix, topics, and includeSql flag", () => {
  const selected = autoSelectQuestions(SAMPLE_BANK, {
    count: 3,
    difficultyMix: { ROOKIE: 1, CORE: 1, ELITE: 1 },
    topics: ["graphs"],
    includeSql: false,
  });

  assert.equal(selected.length, 3);
  assert.ok(selected.every((q) => q.questionType === "DSA"));
  assert.ok(selected.some((q) => q.difficulty === "ELITE"));
  assert.ok(selected.some((q) => q.difficulty === "CORE"));
  assert.ok(selected.some((q) => q.difficulty === "ROOKIE"));
});

test("AssessmentsService createAssessment stores question snapshots and returns preview", async () => {
  const service = new AssessmentsService();

  service.getQuestionBank = async () => ({
    version: ASSESSMENT_BUILDER_VERSION,
    questions: SAMPLE_BANK,
  });

  let savedAssessment = null;
  service.prisma = {
    assessment: {
      async create({ data }) {
        savedAssessment = {
          id: "assess-1",
          slug: data.slug,
          title: data.title,
          description: data.description,
          durationMinutes: data.durationMinutes,
          status: data.status,
          totalPoints: data.totalPoints,
          targetDifficultyMixJson: data.targetDifficultyMixJson,
          targetTopicsJson: data.targetTopicsJson,
          createdAt: new Date(),
          updatedAt: new Date(),
          questions: data.questions.create.map((q, idx) => ({
            id: `aq-${idx + 1}`,
            ...q,
          })),
        };
        return savedAssessment;
      },
    },
  };

  const result = await service.createAssessment("user-1", {
    title: "Backend Screening Round 1",
    durationMinutes: 60,
    status: "READY",
    questions: [
      { questionType: "DSA", problemId: "p1" },
      { questionType: "SQL", sqlChallengeId: "s1", points: 75 },
    ],
  });

  assert.equal(result.assessment.title, "Backend Screening Round 1");
  assert.equal(result.assessment.totalPoints, 125);
  assert.equal(result.preview.questionCount, 2);
  assert.equal(result.preview.durationFit, "BALANCED");
});
