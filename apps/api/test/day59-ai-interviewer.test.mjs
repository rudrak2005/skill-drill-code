import test from "node:test";
import assert from "node:assert/strict";
import {
  AI_INTERVIEWER_VERSION,
  buildDeterministicInterviewReport,
  determineNextInterviewPhase,
} from "../dist/modules/interview/interview.utils.js";
import { InterviewService } from "../dist/modules/interview/interview.service.js";

test("Day 59: determineNextInterviewPhase progresses through clarification, follow-up, pushback, and trade-offs", () => {
  assert.equal(determineNextInterviewPhase(1, "What is our QPS and p95 latency target?"), "CLARIFICATION");
  assert.equal(determineNextInterviewPhase(2, "I will use Redis token bucket with Lua scripts."), "FOLLOW_UP");
  assert.equal(determineNextInterviewPhase(3, "We shard keys by userId across Redis nodes."), "PUSHBACK");
  assert.equal(determineNextInterviewPhase(4, "We trade strict consistency for low-latency availability."), "TRADE_OFFS");
});

test("Day 59: buildDeterministicInterviewReport scores candidate turns and assigns hire signal", () => {
  const report = buildDeterministicInterviewReport({
    topic: "Distributed Rate Limiter",
    messages: [
      {
        id: "m1",
        role: "interviewer",
        phase: "OPENING",
        content: "Welcome to the interview.",
        createdAt: new Date().toISOString(),
      },
      {
        id: "m2",
        role: "candidate",
        phase: "CLARIFICATION",
        content: "What is our expected QPS, DAU scale, and latency constraint?",
        createdAt: new Date().toISOString(),
      },
      {
        id: "m3",
        role: "candidate",
        phase: "FOLLOW_UP",
        content: "We can use a Redis cache cluster with consistent hashing and shard by tenant.",
        createdAt: new Date().toISOString(),
      },
      {
        id: "m4",
        role: "candidate",
        phase: "TRADE_OFFS",
        content: "The trade-off between strong consistency vs availability favors local fail-open fallback.",
        createdAt: new Date().toISOString(),
      },
    ],
  });

  assert.ok(report.overallScore >= 70 && report.overallScore <= 100);
  assert.ok(["STRONG_HIRE", "HIRE", "LEAN_HIRE", "NO_HIRE"].includes(report.hireSignal));
  assert.equal(report.strengths.length, 3);
  assert.ok(Array.isArray(report.areasToImprove));
  assert.equal(report.providerUsed, "deterministic-interviewer-fallback");

  const weakReport = buildDeterministicInterviewReport({
    topic: "URL Shortener",
    messages: [
      {
        id: "w1",
        role: "candidate",
        phase: "OPENING",
        content: "We can store links in a database.",
        createdAt: new Date().toISOString(),
      },
    ],
  });
  assert.ok(weakReport.areasToImprove.length > 0);
});

test("Day 59: InterviewService runs startSession, multi-turn sendTurn, and completeAndGenerateReport", async () => {
  const service = new InterviewService(undefined);
  const store = new Map();

  service.prisma = {
    interviewSession: {
      create: async ({ data }) => {
        const record = {
          id: "sess-1",
          ...data,
          reportJson: null,
          completedAt: null,
          updatedAt: new Date(),
        };
        store.set(record.id, record);
        return record;
      },
      findFirst: async ({ where }) => {
        const record = store.get(where.id);
        if (!record || record.userId !== where.userId) return null;
        return record;
      },
      update: async ({ where, data }) => {
        const existing = store.get(where.id);
        const updated = { ...existing, ...data, updatedAt: new Date() };
        store.set(where.id, updated);
        return updated;
      },
      findMany: async () => Array.from(store.values()),
    },
  };

  const started = await service.startSession("user-1", {
    topic: "Distributed Rate Limiter",
    interviewType: "SYSTEM_DESIGN",
    difficulty: "CORE",
  });
  assert.equal(started.version, AI_INTERVIEWER_VERSION);
  assert.equal(started.session.status, "IN_PROGRESS");
  assert.equal(started.session.messagesJson.length, 1);

  const turn1 = await service.sendTurn("sess-1", "user-1", "What is the expected QPS and latency target?");
  assert.equal(turn1.phase, "CLARIFICATION");
  assert.equal(turn1.session.messagesJson.length, 3);

  const turn2 = await service.sendTurn("sess-1", "user-1", "I will use Redis token bucket with sharded counters.");
  assert.equal(turn2.phase, "FOLLOW_UP");
  assert.equal(turn2.session.messagesJson.length, 5);

  const completed = await service.completeAndGenerateReport("sess-1", "user-1");
  assert.equal(completed.session.status, "COMPLETED");
  assert.ok(completed.report.overallScore > 0);
  assert.ok(completed.report.summary.length > 10);
});
