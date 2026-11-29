import test from "node:test";
import assert from "node:assert/strict";

import { SKILL_GRAPH_ALGORITHM_VERSION } from "../dist/modules/skills/skill-graph.utils.js";
import { SkillsService } from "../dist/modules/skills/skills.service.js";
import { RECOMMENDATION_ENGINE_VERSION } from "../dist/modules/recommendations/recommendations.utils.js";
import { RecommendationsService } from "../dist/modules/recommendations/recommendations.service.js";
import { ROADMAP_ENGINE_VERSION } from "../dist/modules/roadmap/roadmap.utils.js";
import { RoadmapService } from "../dist/modules/roadmap/roadmap.service.js";
import { SQL_WORKSPACE_VERSION } from "../dist/modules/sql-workspace/sql-workspace.utils.js";
import { DBMS_LEARNING_VERSION } from "../dist/modules/dbms/dbms.utils.js";
import { ASSESSMENT_BUILDER_VERSION } from "../dist/modules/assessments/assessments.utils.js";
import { SKILL_PASSPORT_VERSION, computePassportOverallScore } from "../dist/modules/passport/passport.utils.js";
import {
  SYSTEM_DESIGN_CANVAS_VERSION,
  CANVAS_COMPONENT_PALETTE,
  computeDeterministicSystemScore,
} from "../dist/modules/system-design/system-design.utils.js";
import {
  AI_INTERVIEWER_VERSION,
  determineNextInterviewPhase,
  buildDeterministicInterviewReport,
} from "../dist/modules/interview/interview.utils.js";
import { InterviewService } from "../dist/modules/interview/interview.service.js";

test("Day 60 Phase 4 Gate: Skill Graph → Recommendation → Roadmap → SQL → DBMS → Assessment → Passport → System Design → Interview", async () => {
  const userId = "phase4-gate-user";

  // 1. Skill Graph
  const skillsService = new SkillsService();
  const mockTopic = {
    id: "t-1",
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
  skillsService.prisma = {
    topic: {
      findMany: async () => [mockTopic],
      findUnique: async ({ where }) => (where.slug === "arrays" ? mockTopic : null),
    },
    problemSubmission: {
      findMany: async () => [
        {
          id: "sub-1",
          problemId: "p-1",
          problemVersionId: "pv-1",
          verdict: "ACCEPTED",
          createdAt: new Date(),
          problemVersion: { difficulty: "CORE" },
        },
      ],
    },
    problemSolveSession: {
      findMany: async () => [{ problemId: "p-1", solveTimeSeconds: 420 }],
    },
    userTopicMastery: { upsert: async () => ({}) },
    userSkillGraphSnapshot: { create: async () => ({}) },
  };
  const skillGraph = await skillsService.getUserSkillGraph(userId);
  assert.equal(skillGraph.version, SKILL_GRAPH_ALGORITHM_VERSION);
  assert.ok(skillGraph.overallMastery.score > 0);

  // 2. Recommendation
  const recService = new RecommendationsService(skillsService);
  recService.prisma = {
    problemSubmission: { findMany: async () => [] },
    problem: {
      findMany: async () => [
        {
          id: "p-2",
          slug: "two-sum-ii",
          publishedVersion: {
            title: "Two Sum II",
            difficulty: "CORE",
            topics: [{ topic: { id: "t-1", slug: "arrays", name: "Arrays" } }],
          },
        },
      ],
    },
    userProblemRecommendation: {
      findMany: async () => [],
      upsert: async () => ({}),
    },
  };
  const recs = await recService.getUserRecommendations(userId);
  assert.equal(recs.version, RECOMMENDATION_ENGINE_VERSION);
  assert.ok(Array.isArray(recs.recommendations));

  // 3. Roadmap
  const roadmapService = new RoadmapService(skillsService, recService);
  let storedRoadmap = null;
  roadmapService.prisma = {
    userRoadmap: {
      findUnique: async () => storedRoadmap,
      upsert: async ({ create, update }) => {
        storedRoadmap = storedRoadmap ? { ...storedRoadmap, ...update } : { ...create, id: "rm-1" };
        return storedRoadmap;
      },
      update: async ({ data }) => {
        storedRoadmap = { ...storedRoadmap, ...data };
        return storedRoadmap;
      },
    },
    problemSubmission: { count: async () => 5 },
  };
  const roadmap = await roadmapService.getUserRoadmap(userId);
  assert.equal(roadmap.version, ROADMAP_ENGINE_VERSION);
  assert.ok(roadmap.stages.length === 4);

  // 4. SQL Workspace & 5. DBMS Lab
  assert.ok(SQL_WORKSPACE_VERSION.length > 0);
  assert.ok(DBMS_LEARNING_VERSION.length > 0);

  // 6. Assessment Engine
  assert.ok(ASSESSMENT_BUILDER_VERSION.length > 0);

  // 7. Skill Passport
  const passportEval = computePassportOverallScore({
    dsaSolvedCount: 25,
    avgTopicMastery: skillGraph.overallMastery.score,
    languages: [
      { language: "typescript", submissions: 15, accepted: 12, acceptanceRatePercent: 80 },
    ],
    sqlSolvedCount: 4,
    dbmsMasteredCount: 5,
    contestsParticipated: 3,
    projectsCount: 2,
    interviewReadinessScore: 78,
    assessmentsCompletedCount: 2,
    avgAssessmentScorePercent: 85,
  });
  assert.ok(SKILL_PASSPORT_VERSION.length > 0);
  assert.ok(passportEval.overallScore >= 50 && passportEval.overallScore <= 100);

  // 8. System Design Canvas + Scoring
  assert.ok(SYSTEM_DESIGN_CANVAS_VERSION.length > 0);
  assert.equal(CANVAS_COMPONENT_PALETTE.length, 11);
  const designEval = computeDeterministicSystemScore({
    title: "Distributed Rate Limiter",
    prompt: "Design a distributed rate limiter at 100k QPS.",
    nodes: [
      { id: "n1", type: "client", label: "Client" },
      { id: "n2", type: "load_balancer", label: "LB" },
      { id: "n3", type: "api", label: "Gateway API" },
      { id: "n4", type: "cache", label: "Redis Cluster" },
      { id: "n5", type: "db", label: "PostgreSQL" },
      { id: "n6", type: "monitoring", label: "Prometheus" },
    ],
    edges: [
      { id: "e1", sourceId: "n1", targetId: "n2" },
      { id: "e2", sourceId: "n2", targetId: "n3" },
      { id: "e3", sourceId: "n3", targetId: "n4" },
      { id: "e4", sourceId: "n3", targetId: "n5" },
      { id: "e5", sourceId: "n3", targetId: "n6" },
    ],
  });
  assert.ok(designEval.overallScore >= 50);

  // 9. AI Interviewer
  const interviewService = new InterviewService(undefined);
  const sessions = new Map();
  interviewService.prisma = {
    interviewSession: {
      create: async ({ data }) => {
        const rec = { id: "int-1", ...data, reportJson: null, updatedAt: new Date() };
        sessions.set(rec.id, rec);
        return rec;
      },
      findFirst: async ({ where }) => sessions.get(where.id) ?? null,
      update: async ({ where, data }) => {
        const updated = { ...sessions.get(where.id), ...data, updatedAt: new Date() };
        sessions.set(where.id, updated);
        return updated;
      },
    },
  };
  const started = await interviewService.startSession(userId, {
    topic: "Distributed Rate Limiter",
    interviewType: "SYSTEM_DESIGN",
    difficulty: "SENIOR",
  });
  assert.equal(started.version, AI_INTERVIEWER_VERSION);
  const phase = determineNextInterviewPhase(1, "What is the expected QPS and latency SLA?");
  assert.equal(phase, "CLARIFICATION");
  const turn = await interviewService.sendTurn("int-1", userId, "What is the expected QPS and latency SLA?");
  assert.equal(turn.phase, "CLARIFICATION");
  const final = await interviewService.completeAndGenerateReport("int-1", userId);
  assert.equal(final.session.status, "COMPLETED");
  assert.ok(final.report.overallScore > 0);

  const reportCheck = buildDeterministicInterviewReport({
    topic: "Distributed Rate Limiter",
    messages: final.session.messagesJson,
  });
  assert.ok(["STRONG_HIRE", "HIRE", "LEAN_HIRE", "NO_HIRE"].includes(reportCheck.hireSignal));
});
