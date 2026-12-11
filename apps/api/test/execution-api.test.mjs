import assert from "node:assert/strict";
import test from "node:test";
import { Test } from "@nestjs/testing";

import { ExecutionApiModule } from "../dist/modules/execution/execution-api.module.js";
import { ExecutionApiService } from "../dist/modules/execution/execution-api.service.js";
import { RedisExecutionRateLimitGuard } from "../dist/modules/execution/execution-rate-limit.guard.js";
import { ExecutionsController } from "../dist/modules/execution/execution-api.controller.js";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_USER_ID = "22222222-2222-4222-8222-222222222222";
const PROBLEM_ID = "33333333-3333-4333-8333-333333333333";
const VERSION_ID = "44444444-4444-4444-8444-444444444444";
const SIM_PROBLEM_ID = "55555555-5555-4555-8555-555555555555";
const SUBMISSION_ID = "66666666-6666-4666-8666-666666666666";

function createExecutionFixture(options = {}) {
  const executions = new Map();
  const submissions = new Map();
  const enqueued = [];
  const cancelled = [];
  const publishedEvents = [];
  let failEnqueue = Boolean(options.failEnqueue);

  const prisma = {
    problem: {
      async findFirst({ where }) {
        if (where.slug === "two-sum") {
          return {
            id: PROBLEM_ID,
            slug: "two-sum",
            publishedVersion: { id: VERSION_ID },
          };
        }
        return null;
      },
    },
    simulationProblem: {
      async findFirst({ where }) {
        const orClauses = Array.isArray(where.OR) ? where.OR : [];
        const matches = orClauses.some(
          (c) => c.slug === "gate-log-purge" || c.code === "SA-01",
        );
        if (matches) {
          return { id: SIM_PROBLEM_ID, slug: "gate-log-purge" };
        }
        return null;
      },
    },
    contest: {
      async findFirst({ where }) {
        if (where.slug === "weekly-1") {
          return {
            id: "contest-1",
            slug: "weekly-1",
            startsAt: new Date(Date.now() - 60_000),
            endsAt: new Date(Date.now() + 60_000),
          };
        }
        if (where.slug === "ended-contest") {
          return {
            id: "contest-2",
            slug: "ended-contest",
            startsAt: new Date(Date.now() - 120_000),
            endsAt: new Date(Date.now() - 60_000),
          };
        }
        return null;
      },
    },
    contestRegistration: {
      async findUnique({ where }) {
        if (
          where.contestId_userId?.contestId === "contest-1" &&
          where.contestId_userId?.userId === USER_ID
        ) {
          return { id: "reg-1" };
        }
        return null;
      },
    },
    execution: {
      async findFirst({ where }) {
        for (const row of executions.values()) {
          if (where.id && row.id !== where.id) continue;
          if (where.userId && row.userId !== where.userId) continue;
          if (where.idempotencyKey && row.idempotencyKey !== where.idempotencyKey) {
            continue;
          }
          return row;
        }
        return null;
      },
      async create({ data }) {
        const now = new Date();
        const row = {
          ...data,
          verdict: null,
          passedTests: 0,
          totalTests: 0,
          executionTimeMs: null,
          compileTimeMs: null,
          memoryUsedKb: null,
          attempts: 0,
          maxAttempts: data.maxAttempts ?? 3,
          workerId: null,
          result: null,
          errorMessage: null,
          failureCategory: null,
          cancellationReason: null,
          createdAt: now,
          updatedAt: now,
          assignedAt: null,
          startedAt: null,
          completedAt: null,
          cancelledAt: null,
        };
        executions.set(row.id, row);
        return row;
      },
      async update({ where, data }) {
        const existing = executions.get(where.id);
        assert.ok(existing);
        const updated = { ...existing, ...data, updatedAt: new Date() };
        executions.set(where.id, updated);
        return updated;
      },
      async updateMany({ where, data }) {
        let count = 0;
        for (const [id, row] of executions.entries()) {
          if (where.id && row.id !== where.id) continue;
          if (where.userId && row.userId !== where.userId) continue;
          if (where.status?.in && !where.status.in.includes(row.status)) continue;
          executions.set(id, { ...row, ...data, updatedAt: new Date() });
          count += 1;
        }
        return { count };
      },
    },
    problemSubmission: {
      async findFirst({ where }) {
        return submissions.get(`${where.userId}:${where.id}`) ?? null;
      },
    },
  };

  const dispatchPort = {
    async enqueue(input) {
      if (failEnqueue) {
        throw new Error("Redis unavailable");
      }
      enqueued.push(input);
      return input.executionId;
    },
    async cancel(executionId, reason) {
      cancelled.push({ executionId, reason });
      return true;
    },
    async publishEvent(event) {
      publishedEvents.push(event);
    },
    async subscribeEvents() {
      return { async unsubscribe() {} };
    },
    async getHealth() {
      return {
        status: "ok",
        queueConfigured: true,
        activeWorkers: 1,
        waitingJobs: enqueued.length,
      };
    },
  };

  const service = Object.create(ExecutionApiService.prototype);
  Object.assign(service, { prisma, dispatchPort });

  return {
    service,
    executions,
    submissions,
    enqueued,
    cancelled,
    publishedEvents,
    setFailEnqueue(v) {
      failEnqueue = v;
    },
  };
}

test("POST run validates payload, persists Execution, enqueues high-priority job, and publishes event", async () => {
  const fx = createExecutionFixture();

  const res = await fx.service.run(USER_ID, {
    mode: "QUICK_RUN",
    problemSlug: "two-sum",
    language: "CPP",
    sourceCode: "int main() { return 0; }",
    stdin: "2 7\n",
  });

  assert.equal(res.status, "QUEUED");
  assert.equal(res.phase, "QUEUED");
  assert.equal(res.mode, "QUICK_RUN");
  assert.equal(res.problemSlug, "two-sum");
  assert.equal(res.idempotentReplay, false);
  assert.equal(res.statusUrl, `/api/v1/executions/${res.executionId}`);
  assert.equal(res.eventsUrl, `/api/v1/executions/${res.executionId}/events`);
  assert.equal(res.cancelUrl, `/api/v1/executions/${res.executionId}/cancel`);

  assert.equal(fx.enqueued.length, 1);
  assert.equal(fx.enqueued[0].mode, "QUICK_RUN");
  assert.equal(fx.enqueued[0].userId, USER_ID);
  assert.equal(fx.enqueued[0].language, "CPP");
  assert.equal(fx.publishedEvents.length, 1);
  assert.equal(fx.publishedEvents[0].phase, "QUEUED");
});

test("POST submit enforces Idempotency-Key, handles replay and 409 conflict, and recovers failed-before-worker jobs", async () => {
  const fx = createExecutionFixture();

  await assert.rejects(
    fx.service.submit(USER_ID, {
      problemSlug: "two-sum",
      language: "PYTHON",
      sourceCode: "print(42)",
    }),
    (err) => err?.getStatus?.() === 400,
  );

  const payload = {
    problemSlug: "two-sum",
    language: "PYTHON",
    sourceCode: "print(42)",
  };
  const key = "aaei-submit-key-001";

  const first = await fx.service.submit(USER_ID, payload, key);
  assert.equal(first.idempotentReplay, false);
  assert.equal(fx.enqueued[0].mode, "SUBMISSION");

  const replay = await fx.service.submit(USER_ID, payload, key);
  assert.equal(replay.executionId, first.executionId);
  assert.equal(replay.idempotentReplay, true);

  await assert.rejects(
    fx.service.submit(
      USER_ID,
      { ...payload, sourceCode: "print(99)" },
      key,
    ),
    (err) => err?.getStatus?.() === 409,
  );

  // Recovery scenario: queue outage marked attempt=0 FAILED; later retry recovers it
  const fxOutage = createExecutionFixture({ failEnqueue: true });
  await assert.rejects(
    fxOutage.service.submit(USER_ID, payload, "recover-key-001"),
    (err) => err?.getStatus?.() === 503,
  );
  fxOutage.setFailEnqueue(false);
  const recovered = await fxOutage.service.submit(
    USER_ID,
    payload,
    "recover-key-001",
  );
  assert.equal(recovered.status, "QUEUED");
  assert.equal(recovered.idempotentReplay, true);
  assert.equal(fxOutage.enqueued.length, 1);
});

test("Submit validates Contest window & Simulation Arena targets", async () => {
  const fx = createExecutionFixture();

  const contestSubmit = await fx.service.submit(
    USER_ID,
    {
      mode: "CONTEST_SUBMISSION",
      problemSlug: "two-sum",
      contestSlug: "weekly-1",
      language: "CPP20",
      sourceCode: "int main(){}",
    },
    "contest-key-001",
  );
  assert.equal(contestSubmit.mode, "CONTEST_SUBMISSION");
  assert.equal(fx.enqueued[0].mode, "CONTEST_SUBMISSION");

  await assert.rejects(
    fx.service.submit(
      USER_ID,
      {
        mode: "CONTEST_SUBMISSION",
        problemSlug: "two-sum",
        contestSlug: "ended-contest",
        language: "CPP20",
        sourceCode: "int main(){}",
      },
      "contest-key-002",
    ),
    (err) => err?.getStatus?.() === 400,
  );

  const simSubmit = await fx.service.submit(
    USER_ID,
    {
      mode: "SIMULATION_SUBMISSION",
      problemSlug: "gate-log-purge",
      language: "C",
      sourceCode: "int main(){}",
    },
    "sim-key-001",
  );
  assert.equal(simSubmit.mode, "SIMULATION_SUBMISSION");
  assert.equal(simSubmit.problemSlug, "gate-log-purge");
});

test("Status endpoint isolates users and strips hidden test outputs from stored results", async () => {
  const fx = createExecutionFixture();
  const created = await fx.service.submit(
    USER_ID,
    {
      problemSlug: "two-sum",
      language: "CPP",
      sourceCode: "int main(){}",
    },
    "status-key-001",
  );

  const row = fx.executions.get(created.executionId);
  row.status = "COMPLETED";
  row.phase = "COMPLETED";
  row.completedAt = new Date();
  row.result = {
    verdict: "WRONG_ANSWER",
    passedTests: 1,
    totalTests: 2,
    executionTimeMs: 14,
    compileTimeMs: 90,
    memoryUsedKb: 2048,
    testCases: [
      {
        index: 1,
        visibility: "SAMPLE",
        verdict: "ACCEPTED",
        executionTimeMs: 5,
        memoryUsedKb: 2000,
        stdout: "5",
        expectedOutput: "5",
      },
      {
        index: 2,
        visibility: "HIDDEN",
        verdict: "WRONG_ANSWER",
        executionTimeMs: 9,
        memoryUsedKb: 2048,
        stdout: "LEAK_TEST_OUT",
        expectedOutput: "HIDDEN_SECRET_ANS",
      },
    ],
  };

  // Other user cannot inspect execution
  await assert.rejects(
    fx.service.getStatus(created.executionId, OTHER_USER_ID),
    (err) => err?.getStatus?.() === 404,
  );

  // Invalid UUID rejected cleanly with 400
  await assert.rejects(
    fx.service.getStatus("not-a-uuid", USER_ID),
    (err) => err?.getStatus?.() === 400,
  );

  const status = await fx.service.getStatus(created.executionId, USER_ID);
  assert.equal(status.result.verdict, "WRONG_ANSWER");
  assert.equal(status.result.shortVerdict, "WA");
  assert.equal(status.result.testCases[0].stdoutPreview, "5");
  assert.equal("stdoutPreview" in status.result.testCases[1], false);
  assert.equal("expectedPreview" in status.result.testCases[1], false);
});

test("Cancel endpoint cancels active execution, emits event, and rejects terminal executions", async () => {
  const fx = createExecutionFixture();
  const created = await fx.service.run(USER_ID, {
    language: "PYTHON",
    sourceCode: "while True: pass",
  });

  const cancelRes = await fx.service.cancel(created.executionId, USER_ID, {
    reason: "USER_REQUESTED",
  });
  assert.equal(cancelRes.status, "CANCELLED");
  assert.equal(cancelRes.resultingPhase, "CANCELLED");
  assert.equal(cancelRes.effectiveImmediately, true);
  assert.equal(fx.cancelled.length, 1);

  // Cancelling an already CANCELLED execution must fail with 409 Conflict
  await assert.rejects(
    fx.service.cancel(created.executionId, USER_ID, {}),
    (err) => err?.getStatus?.() === 409,
  );
});

test("Submissions endpoint returns owner-scoped submission with sanitized breakdown", async () => {
  const fx = createExecutionFixture();
  fx.submissions.set(`${USER_ID}:${SUBMISSION_ID}`, {
    id: SUBMISSION_ID,
    language: "CPP",
    verdict: "ACCEPTED",
    passedTestCases: 5,
    totalTestCases: 5,
    executionTimeMs: 21,
    memoryKb: 3100,
    createdAt: new Date("2026-12-10T10:00:00.000Z"),
    problem: {
      slug: "two-sum",
      publishedVersion: { title: "Two Sum", difficulty: "ROOKIE" },
    },
    execution: {
      id: "77777777-7777-4777-8777-777777777777",
      compileTimeMs: 110,
      executionTimeMs: 21,
      memoryUsedKb: 3100,
      result: null,
    },
  });

  const res = await fx.service.getSubmission(SUBMISSION_ID, USER_ID);
  assert.equal(res.verdict, "ACCEPTED");
  assert.equal(res.shortVerdict, "AC");
  assert.equal(res.problemSlug, "two-sum");

  await assert.rejects(
    fx.service.getSubmission(SUBMISSION_ID, OTHER_USER_ID),
    (err) => err?.getStatus?.() === 404,
  );
});

test("RedisExecutionRateLimitGuard enforces quotas, emits headers, and includes Retry-After", async () => {
  const prevRedis = process.env.REDIS_URL;
  delete process.env.REDIS_URL;

  try {
    const guard = new RedisExecutionRateLimitGuard();
    const headers = {};
    const makeCtx = (path, method = "POST") => ({
      switchToHttp: () => ({
        getRequest: () => ({
          method,
          path,
          user: { id: USER_ID },
          headers: {},
        }),
        getResponse: () => ({
          setHeader: (k, v) => {
            headers[k] = v;
          },
        }),
      }),
    });

    for (let i = 0; i < 10; i += 1) {
      const ok = await guard.canActivate(makeCtx("/api/v1/executions/submit"));
      assert.equal(ok, true);
    }
    assert.equal(headers["X-RateLimit-Limit"], "10");
    assert.equal(headers["X-RateLimit-Remaining"], "0");

    await assert.rejects(
      guard.canActivate(makeCtx("/api/v1/executions/submit")),
      (err) => {
        const body = err?.getResponse?.();
        return (
          err?.getStatus?.() === 429 &&
          body?.code === "RATE_LIMITED" &&
          typeof body?.retryAfterSeconds === "number" &&
          Boolean(headers["Retry-After"])
        );
      },
    );
  } finally {
    if (prevRedis !== undefined) process.env.REDIS_URL = prevRedis;
  }
});

test("ExecutionsController enforces authenticated user context on endpoints", () => {
  const controller = new ExecutionsController({});
  assert.throws(
    () => controller.run({}, { user: undefined }, undefined),
    (err) => err?.getStatus?.() === 401,
  );
});

test("ExecutionApiModule compiles cleanly in NestJS DI container", async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [ExecutionApiModule],
  }).compile();

  assert.ok(moduleRef.get(ExecutionApiService));
  await moduleRef.close();
});
