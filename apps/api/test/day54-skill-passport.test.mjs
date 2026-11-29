import assert from "node:assert/strict";
import { test } from "node:test";
import {
  SKILL_PASSPORT_VERSION,
  computePassportOverallScore,
} from "../dist/modules/passport/passport.utils.js";
import { PassportService } from "../dist/modules/passport/passport.service.js";

test("Day 54 Skill Passport is versioned", () => {
  assert.equal(SKILL_PASSPORT_VERSION, "day54-skill-passport-v1");
});

test("computePassportOverallScore aggregates all 7 engineering pillars", () => {
  const res = computePassportOverallScore({
    dsaSolvedCount: 25,
    avgTopicMastery: 80,
    languages: [
      { language: "python", submissions: 20, accepted: 15, acceptanceRatePercent: 75 },
      { language: "typescript", submissions: 10, accepted: 8, acceptanceRatePercent: 80 },
    ],
    sqlSolvedCount: 4,
    dbmsMasteredCount: 5,
    contestsParticipated: 3,
    projectsCount: 2,
    interviewReadinessScore: 78,
    assessmentsCompletedCount: 2,
    avgAssessmentScorePercent: 85,
  });

  assert.ok(res.overallScore >= 70, `Expected >= 70, got ${res.overallScore}`);
  assert.ok(res.tierLabel.length > 0);
});

test("PassportService getUserPassport aggregates live user data and persists snapshot", async () => {
  const service = new PassportService();
  let upserted = null;

  service.prisma = {
    user: {
      async findUnique() {
        return {
          id: "u1",
          displayName: "rudra",
          email: "rudra@example.com",
          profile: { bio: "Full stack dev", githubUrl: null, linkedinUrl: null, websiteUrl: null },
          skillPassport: {
            headline: "Backend Engineer",
            projectsJson: [{ title: "AlgoArena", description: "Judge", techStack: ["NestJS"] }],
            interviewPracticeJson: [],
          },
        };
      },
    },
    problemSubmission: {
      async findMany() {
        return [
          { problemId: "p1", language: "python", verdict: "ACCEPTED" },
          { problemId: "p2", language: "cpp", verdict: "ACCEPTED" },
        ];
      },
    },
    userTopicMastery: {
      async findMany() {
        return [{ masteryScore: 80, topic: { slug: "arrays", name: "Arrays" } }];
      },
    },
    sqlSubmission: {
      async findMany() {
        return [{ challengeId: "s1" }];
      },
    },
    dbmsScenarioAttempt: {
      async findMany() {
        return [{ scenarioId: "d1" }];
      },
    },
    contestRegistration: { async count() { return 2; } },
    contestSubmission: { async count() { return 5; } },
    userRoadmap: { async findUnique() { return { readinessScore: 72, targetRole: "SDE" }; } },
    assessmentAttempt: {
      async findMany() {
        return [
          {
            id: "att-1",
            totalScore: 180,
            submittedAt: new Date(),
            assessment: { title: "Screening", totalPoints: 200 },
          },
        ];
      },
    },
    skillPassport: {
      async upsert({ create }) {
        upserted = { ...create, lastSyncedAt: new Date() };
        return upserted;
      },
    },
  };

  const passport = await service.getUserPassport("u1");

  assert.equal(passport.version, SKILL_PASSPORT_VERSION);
  assert.equal(passport.identity.username, "rudra");
  assert.equal(passport.pillars.dsa.solvedCount, 2);
  assert.equal(passport.pillars.languages.length, 2);
  assert.equal(passport.pillars.sqlDbms.sqlChallengesSolved, 1);
  assert.equal(passport.pillars.sqlDbms.dbmsScenariosMastered, 1);
  assert.equal(passport.pillars.contests.contestsJoined, 2);
  assert.equal(passport.pillars.projects.length, 1);
  assert.equal(passport.pillars.assessments.averageScorePercent, 90);
});
