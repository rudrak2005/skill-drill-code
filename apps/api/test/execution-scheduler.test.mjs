import assert from "node:assert/strict";
import test from "node:test";

import {
  AAEI_QUEUE_NAMES,
  getRetryPolicyForQueue,
  resolveQueueForMode,
} from "../dist/modules/execution/execution-queue.topology.js";
import { ExecutionQueueAdapterService } from "../dist/modules/execution/execution-queue-adapter.service.js";
import { ExecutionSchedulerService } from "../dist/modules/execution/execution-scheduler.service.js";

test("Queue topology routes each ExecutionMode to dedicated queues with bounded retry policies", () => {
  assert.equal(resolveQueueForMode("QUICK_RUN"), AAEI_QUEUE_NAMES.QUICK_RUN);
  assert.equal(resolveQueueForMode("SIMULATION_RUN"), AAEI_QUEUE_NAMES.QUICK_RUN);
  assert.equal(
    resolveQueueForMode("CONTEST_SUBMISSION"),
    AAEI_QUEUE_NAMES.CONTEST,
  );
  assert.equal(resolveQueueForMode("SUBMISSION"), AAEI_QUEUE_NAMES.SUBMISSION);
  assert.equal(
    resolveQueueForMode("SIMULATION_SUBMISSION"),
    AAEI_QUEUE_NAMES.SUBMISSION,
  );

  assert.deepEqual(getRetryPolicyForQueue(AAEI_QUEUE_NAMES.QUICK_RUN), {
    attempts: 2,
    backoffMs: 500,
  });
  assert.deepEqual(getRetryPolicyForQueue(AAEI_QUEUE_NAMES.CONTEST), {
    attempts: 3,
    backoffMs: 500,
  });
  assert.deepEqual(getRetryPolicyForQueue(AAEI_QUEUE_NAMES.SUBMISSION), {
    attempts: 3,
    backoffMs: 1_000,
  });
});

test("Admission control enforces global queue depth and per-user active job limits", () => {
  const scheduler = new ExecutionSchedulerService({
    maxGlobalQueueDepth: 100,
    maxActivePerUser: 3,
    maxContestActivePerUser: 5,
  });

  assert.deepEqual(
    scheduler.checkAdmission({
      userId: "u1",
      mode: "SUBMISSION",
      globalQueueDepth: 25,
      userActiveJobs: 2,
    }),
    { allowed: true },
  );

  const globalRejected = scheduler.checkAdmission({
    userId: "u1",
    mode: "QUICK_RUN",
    globalQueueDepth: 100,
    userActiveJobs: 0,
  });
  assert.equal(globalRejected.allowed, false);
  if (!globalRejected.allowed) {
    assert.equal(globalRejected.httpStatus, 503);
    assert.equal(globalRejected.code, "EXECUTION_QUEUE_OVERLOADED");
    assert.ok(globalRejected.retryAfterSeconds > 0);
  }

  const userRejected = scheduler.checkAdmission({
    userId: "u1",
    mode: "SUBMISSION",
    globalQueueDepth: 10,
    userActiveJobs: 3,
  });
  assert.equal(userRejected.allowed, false);
  if (!userRejected.allowed) {
    assert.equal(userRejected.httpStatus, 429);
    assert.equal(userRejected.code, "RATE_LIMITED");
  }

  // Contest users get the elevated contest limit
  assert.deepEqual(
    scheduler.checkAdmission({
      userId: "u1",
      mode: "CONTEST_SUBMISSION",
      globalQueueDepth: 10,
      userActiveJobs: 3,
    }),
    { allowed: true },
  );
});

test("Fair-share priority ordering favors QUICK_RUN > CONTEST > SUBMISSION and penalizes bursts", () => {
  const scheduler = new ExecutionSchedulerService();

  const quick = scheduler.computeEffectivePriority({
    mode: "QUICK_RUN",
    userActiveJobs: 0,
  });
  const contest = scheduler.computeEffectivePriority({
    mode: "CONTEST_SUBMISSION",
    userActiveJobs: 0,
  });
  const submit = scheduler.computeEffectivePriority({
    mode: "SUBMISSION",
    userActiveJobs: 0,
  });
  const spamSubmit = scheduler.computeEffectivePriority({
    mode: "SUBMISSION",
    userActiveJobs: 4,
  });
  const agedSubmit = scheduler.computeEffectivePriority({
    mode: "SUBMISSION",
    userActiveJobs: 0,
    waitAgeMs: 25_000,
  });

  assert.ok(quick < contest);
  assert.ok(contest < submit);
  assert.ok(submit < spamSubmit);
  assert.ok(agedSubmit < submit);
  assert.ok(agedSubmit >= 1);
});

test("Worker selection picks least-loaded compatible healthy worker and skips stale/incompatible workers", () => {
  const scheduler = new ExecutionSchedulerService();
  const now = 1_765_368_000_000;

  const selected = scheduler.selectWorkerForJob(
    { language: "CPP", nowMs: now },
    [
      {
        workerId: "w-stale",
        activeJobs: 0,
        maxConcurrency: 4,
        runnerStatus: "ok",
        supportedLanguages: ["CPP"],
        lastHeartbeatAtMs: now - 45_000,
      },
      {
        workerId: "w-python-only",
        activeJobs: 0,
        maxConcurrency: 4,
        runnerStatus: "ok",
        supportedLanguages: ["PYTHON"],
        lastHeartbeatAtMs: now - 2_000,
      },
      {
        workerId: "w-busy",
        activeJobs: 3,
        maxConcurrency: 4,
        runnerStatus: "ok",
        supportedLanguages: ["CPP", "PYTHON"],
        lastHeartbeatAtMs: now - 1_000,
      },
      {
        workerId: "w-ideal",
        activeJobs: 1,
        maxConcurrency: 4,
        runnerStatus: "ok",
        supportedLanguages: ["CPP", "PYTHON"],
        lastHeartbeatAtMs: now - 1_000,
      },
    ],
  );

  assert.equal(selected?.workerId, "w-ideal");
});

test("ExecutionQueueAdapterService routes multi-queue adds, enforces admission, cancels across queues, and writes DLQ", async () => {
  const prevRedis = process.env.REDIS_URL;
  process.env.REDIS_URL = "redis://127.0.0.1:6379";

  try {
    const scheduler = new ExecutionSchedulerService({
      maxGlobalQueueDepth: 50,
      maxActivePerUser: 2,
    });
    const adapter = new ExecutionQueueAdapterService(scheduler);

    const addedJobs = [];
    const removedJobs = [];
    const redisSets = new Map();
    const userActive = new Map();

    const makeMockQueue = (name) => ({
      async add(jobName, data, opts) {
        addedJobs.push({ queue: name, jobName, data, opts });
        return { id: opts.jobId };
      },
      async getJobCounts() {
        const count = addedJobs.filter((j) => j.queue === name).length;
        return { waiting: count, prioritized: 0, delayed: 0, failed: 0 };
      },
      async getJob(id) {
        const match = addedJobs.find(
          (j) => j.queue === name && j.opts.jobId === id,
        );
        if (!match) return null;
        return {
          async getState() {
            return "waiting";
          },
          async remove() {
            removedJobs.push({ queue: name, id });
          },
        };
      },
      async waitUntilReady() {},
      async close() {},
    });

    const mockRedis = {
      status: "ready",
      async scard(key) {
        return userActive.get(key)?.size ?? 0;
      },
      async sadd(key, val) {
        if (!userActive.has(key)) userActive.set(key, new Set());
        userActive.get(key).add(val);
        return 1;
      },
      async expire() {
        return 1;
      },
      async set(key, val) {
        redisSets.set(key, val);
        return "OK";
      },
      async ping() {
        return "PONG";
      },
      async scan() {
        return ["0", []];
      },
      disconnect() {},
    };

    const queues = new Map([
      [AAEI_QUEUE_NAMES.QUICK_RUN, makeMockQueue(AAEI_QUEUE_NAMES.QUICK_RUN)],
      [AAEI_QUEUE_NAMES.CONTEST, makeMockQueue(AAEI_QUEUE_NAMES.CONTEST)],
      [AAEI_QUEUE_NAMES.SUBMISSION, makeMockQueue(AAEI_QUEUE_NAMES.SUBMISSION)],
    ]);

    Object.assign(adapter, {
      connection: mockRedis,
      queues,
      deadLetterQueue: makeMockQueue(AAEI_QUEUE_NAMES.DEAD_LETTER),
    });

    await adapter.enqueue({
      executionId: "exec-run-1",
      userId: "user-1",
      mode: "QUICK_RUN",
      language: "CPP",
    });
    await adapter.enqueue({
      executionId: "exec-contest-1",
      userId: "user-1",
      mode: "CONTEST_SUBMISSION",
      language: "PYTHON",
    });

    assert.equal(addedJobs[0].queue, AAEI_QUEUE_NAMES.QUICK_RUN);
    assert.equal(addedJobs[0].opts.attempts, 2);
    assert.equal(addedJobs[1].queue, AAEI_QUEUE_NAMES.CONTEST);
    assert.equal(addedJobs[1].opts.attempts, 3);
    assert.ok(addedJobs[0].opts.priority < addedJobs[1].opts.priority);

    // 3rd active job for user-1 hits maxActivePerUser = 2
    await assert.rejects(
      adapter.enqueue({
        executionId: "exec-sub-blocked",
        userId: "user-1",
        mode: "SUBMISSION",
        language: "JAVA",
      }),
      (err) => err?.getStatus?.() === 429,
    );

    const cancelled = await adapter.cancel("exec-contest-1", "USER_REQUESTED");
    assert.equal(cancelled, true);
    assert.deepEqual(removedJobs, [
      { queue: AAEI_QUEUE_NAMES.CONTEST, id: "exec-contest-1" },
    ]);
    assert.ok(redisSets.has("aaei:cancel:exec-contest-1"));

    const dlqOk = await adapter.sendToDeadLetter({
      executionId: "exec-sub-dead",
      queueName: AAEI_QUEUE_NAMES.SUBMISSION,
      originalQueueJobId: "exec-sub-dead",
      attemptsMade: 3,
      maxAttempts: 3,
      failureCategory: "SANDBOX_INFRA_ERROR",
      failureCode: "SANDBOX_BOOT_FAILED",
      message: "Cgroup failed",
      failedAt: new Date().toISOString(),
    });
    assert.equal(dlqOk, true);
    assert.equal(addedJobs.at(-1).queue, AAEI_QUEUE_NAMES.DEAD_LETTER);
    assert.equal(addedJobs.at(-1).opts.jobId, "dead-exec-sub-dead");
  } finally {
    if (prevRedis === undefined) delete process.env.REDIS_URL;
    else process.env.REDIS_URL = prevRedis;
  }
});
