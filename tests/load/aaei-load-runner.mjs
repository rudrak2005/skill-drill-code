import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";

import { ExecutionApiService } from "../../apps/api/dist/modules/execution/execution-api.service.js";
import { ExecutionSchedulerService } from "../../apps/api/dist/modules/execution/execution-scheduler.service.js";

const DEFAULT_STAGES = [100, 500, 1000, 5000, 10000];
const LANGUAGES = ["CPP", "CPP20", "C", "PYTHON", "JAVA", "JAVASCRIPT"];

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1),
  );
  return Number(sorted[idx].toFixed(2));
}

function parseArgs(argv) {
  let mode = "in-process-harness";
  let targetUrl = "http://127.0.0.1:4000/api/v1";
  let stages = DEFAULT_STAGES;

  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--mode" && argv[i + 1]) {
      mode = argv[i + 1];
      i += 1;
    } else if (argv[i] === "--target" && argv[i + 1]) {
      targetUrl = argv[i + 1].replace(/\/+$/, "");
      i += 1;
    } else if (argv[i] === "--stages" && argv[i + 1]) {
      stages = argv[i + 1]
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0);
      i += 1;
    }
  }
  return { mode, targetUrl, stages };
}

function createInProcessHarness(maxGlobalDepth = 8000) {
  const executions = new Map();
  const scheduler = new ExecutionSchedulerService({
    maxGlobalQueueDepth: maxGlobalDepth,
    maxActivePerUser: 5,
    maxContestActivePerUser: 8,
  });

  let queuedCount = 0;
  const userActive = new Map();

  const prisma = {
    problem: {
      async findFirst() {
        return {
          id: "11111111-1111-4111-8111-111111111111",
          slug: "two-sum",
          publishedVersion: { id: "22222222-2222-4222-8222-222222222222" },
        };
      },
    },
    simulationProblem: { async findFirst() { return null; } },
    contest: { async findFirst() { return null; } },
    contestRegistration: { async findUnique() { return null; } },
    execution: {
      async findFirst({ where }) {
        for (const row of executions.values()) {
          if (row.userId === where.userId && row.idempotencyKey === where.idempotencyKey) {
            return row;
          }
        }
        return null;
      },
      async create({ data }) {
        const now = new Date();
        const row = {
          ...data,
          attempts: 0,
          maxAttempts: 3,
          createdAt: now,
          updatedAt: now,
          startedAt: null,
          completedAt: null,
          cancelledAt: null,
          result: null,
          errorMessage: null,
        };
        executions.set(row.id, row);
        return row;
      },
      async update({ where, data }) {
        const cur = executions.get(where.id);
        const updated = { ...cur, ...data };
        executions.set(where.id, updated);
        return updated;
      },
    },
  };

  const dispatchPort = {
    async enqueue(input) {
      const userCount = userActive.get(input.userId) ?? 0;
      const decision = scheduler.checkAdmission({
        userId: input.userId,
        mode: input.mode,
        globalQueueDepth: queuedCount,
        userActiveJobs: userCount,
      });
      if (!decision.allowed) {
        const err = new Error(decision.message);
        err.getStatus = () => decision.httpStatus;
        throw err;
      }
      queuedCount += 1;
      userActive.set(input.userId, userCount + 1);
      return input.executionId;
    },
    async publishEvent() {},
    async cancel() { return true; },
    async subscribeEvents() { return { async unsubscribe() {} }; },
    async getHealth() { return { status: "ok", queueConfigured: true, activeWorkers: 1, waitingJobs: queuedCount }; },
  };

  const service = Object.create(ExecutionApiService.prototype);
  Object.assign(service, { prisma, dispatchPort });
  return { service, reset: () => { executions.clear(); userActive.clear(); queuedCount = 0; } };
}

async function runStageInProcess(harness, concurrency) {
  harness.reset();
  const latencies = [];
  let accepted = 0;
  let rateLimited = 0;
  let overloaded = 0;
  let failed = 0;

  const startedAt = performance.now();
  const tasks = Array.from({ length: concurrency }, async (_, idx) => {
    const t0 = performance.now();
    const userId = `load-user-${idx % Math.max(1, Math.ceil(concurrency / 4))}`;
    const lang = LANGUAGES[idx % LANGUAGES.length];
    try {
      await harness.service.run(
        userId,
        {
          mode: "QUICK_RUN",
          problemSlug: "two-sum",
          language: lang,
          sourceCode: "int main(){return 0;}",
          stdin: "1 2\n",
        },
        `load-${concurrency}-${idx}-${randomUUID().slice(0, 8)}`,
      );
      accepted += 1;
    } catch (err) {
      const status = err?.getStatus?.();
      if (status === 429) rateLimited += 1;
      else if (status === 503) overloaded += 1;
      else failed += 1;
    } finally {
      latencies.push(performance.now() - t0);
    }
  });

  await Promise.all(tasks);
  const totalMs = Math.max(1, performance.now() - startedAt);
  latencies.sort((a, b) => a - b);

  return {
    stage: concurrency,
    accepted,
    rateLimited,
    overloaded,
    failed,
    durationMs: Number(totalMs.toFixed(2)),
    rps: Number(((concurrency / totalMs) * 1000).toFixed(1)),
    p50Ms: percentile(latencies, 50),
    p95Ms: percentile(latencies, 95),
    p99Ms: percentile(latencies, 99),
    rssMb: Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1)),
  };
}

async function runStageHttp(targetUrl, concurrency) {
  const latencies = [];
  let accepted = 0;
  let rateLimited = 0;
  let overloaded = 0;
  let failed = 0;
  const cookie = process.env.AAEI_LOAD_COOKIE ?? "";

  const startedAt = performance.now();
  const tasks = Array.from({ length: concurrency }, async (_, idx) => {
    const t0 = performance.now();
    const lang = LANGUAGES[idx % LANGUAGES.length];
    try {
      const res = await fetch(`${targetUrl}/executions/run`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": `http-load-${concurrency}-${idx}`,
          ...(cookie ? { Cookie: cookie } : {}),
        },
        body: JSON.stringify({
          mode: "QUICK_RUN",
          language: lang,
          sourceCode: "print(42)",
          stdin: "",
        }),
      });
      if (res.status === 202 || res.status === 200) accepted += 1;
      else if (res.status === 429) rateLimited += 1;
      else if (res.status === 503) overloaded += 1;
      else failed += 1;
    } catch {
      failed += 1;
    } finally {
      latencies.push(performance.now() - t0);
    }
  });

  await Promise.all(tasks);
  const totalMs = Math.max(1, performance.now() - startedAt);
  latencies.sort((a, b) => a - b);

  return {
    stage: concurrency,
    accepted,
    rateLimited,
    overloaded,
    failed,
    durationMs: Number(totalMs.toFixed(2)),
    rps: Number(((concurrency / totalMs) * 1000).toFixed(1)),
    p50Ms: percentile(latencies, 50),
    p95Ms: percentile(latencies, 95),
    p99Ms: percentile(latencies, 99),
    rssMb: Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1)),
  };
}

async function main() {
  const { mode, targetUrl, stages } = parseArgs(process.argv.slice(2));
  const results = [];

  if (mode === "http") {
    for (const stage of stages) {
      results.push(await runStageHttp(targetUrl, stage));
    }
  } else {
    const harness = createInProcessHarness();
    for (const stage of stages) {
      results.push(await runStageInProcess(harness, stage));
    }
  }

  console.log(JSON.stringify({ mode, stages: results }, null, 2));
}

await main();
