import "reflect-metadata";

import dotenv from "dotenv";
import { resolve } from "node:path";
import { Queue, Worker } from "bullmq";
import { Redis } from "ioredis";

import { getPrismaClient } from "@algoarenaai/database";

import {
  AAEI_QUEUE_NAMES,
  type AaeiDeadLetterPayload,
  type AaeiQueueJobPayload,
} from "./modules/execution/execution-queue.topology.js";
import {
  AaeiWorkerProcessor,
  type WorkerPrismaPort,
} from "./modules/execution/aaei-worker.service.js";
import { ensureCppPchArgs } from "./modules/execution/cpp-pch.util.js";
import { FallbackRunnerService } from "./modules/execution/fallback-runner.service.js";
import { RunnerIpcClient } from "./modules/execution/runner-ipc.client.js";

process.env.AAEI_IS_WORKER_PROCESS = "true";

dotenv.config({
  path: resolve(process.cwd(), "../../.env"),
  override: false,
});
dotenv.config({
  path: resolve(process.cwd(), ".env"),
  override: false,
});

const redisUrl = process.env.REDIS_URL?.trim();
if (!redisUrl) {
  throw new Error("REDIS_URL is required to start the AAEI worker.");
}

const prisma = getPrismaClient();
const redis = new Redis(redisUrl, { maxRetriesPerRequest: null });
const workerConnection = new Redis(redisUrl, { maxRetriesPerRequest: null });
const dlqConnection = new Redis(redisUrl, { maxRetriesPerRequest: null });

const deadLetterQueue = new Queue<AaeiDeadLetterPayload>(
  AAEI_QUEUE_NAMES.DEAD_LETTER,
  {
    connection: dlqConnection,
    defaultJobOptions: { removeOnComplete: false, removeOnFail: false },
  },
);

const runnerClient = new RunnerIpcClient({
  fallbackExecutor: new FallbackRunnerService(),
});
const maxConcurrency = Math.max(
  1,
  Math.min(16, Number(process.env.AAEI_WORKER_CONCURRENCY ?? 4) || 4),
);

const processor = new AaeiWorkerProcessor({
  prisma: prisma as unknown as WorkerPrismaPort,
  redis,
  runnerClient,
  maxConcurrency,
  deadLetter: {
    async sendToDeadLetter(payload) {
      await deadLetterQueue.add("dead-execution", payload, {
        jobId: `dead-${payload.executionId}`,
        removeOnComplete: false,
        removeOnFail: false,
      });
      return true;
    },
  },
});

const workQueues = [
  { name: AAEI_QUEUE_NAMES.QUICK_RUN, concurrency: maxConcurrency },
  { name: AAEI_QUEUE_NAMES.CONTEST, concurrency: maxConcurrency },
  {
    name: AAEI_QUEUE_NAMES.SUBMISSION,
    concurrency: Math.max(1, Math.floor(maxConcurrency / 2)),
  },
] as const;

const workers = workQueues.map(
  (cfg) =>
    new Worker<AaeiQueueJobPayload>(
      cfg.name,
      async (job) =>
        processor.processJob({
          executionId: job.data.executionId,
          queueName: cfg.name,
          attemptsMade: job.attemptsMade,
        }),
      {
        connection: workerConnection,
        concurrency: cfg.concurrency,
        stalledInterval: 30_000,
        maxStalledCount: 1,
      },
    ),
);

for (const w of workers) {
  w.on("error", (err) => {
    console.error("[AaeiWorker] Worker error:", err.name || "WorkerError");
  });
}

let shuttingDown = false;
const heartbeatTimer = setInterval(() => {
  if (!shuttingDown) {
    void processor.publishHeartbeat().catch(() => undefined);
  }
}, 10_000);
heartbeatTimer.unref();
void processor.publishHeartbeat().catch(() => undefined);
void ensureCppPchArgs("g++", "-std=c++17", "-O0").catch(() => undefined);

console.log(
  `[AaeiWorker] Started (${processor.workerId}) listening on ${workQueues.map((q) => q.name).join(", ")}`,
);

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  clearInterval(heartbeatTimer);
  console.log(`[AaeiWorker] Received ${signal}; draining active jobs...`);

  try {
    await processor.cancelActiveExecutionsOnShutdown();
    await Promise.all(workers.map((w) => w.close().catch(() => undefined)));
  } finally {
    await processor.clearHeartbeat();
    await deadLetterQueue.close().catch(() => undefined);
    if (redis.status !== "end") redis.disconnect();
    if (workerConnection.status !== "end") workerConnection.disconnect();
    if (dlqConnection.status !== "end") dlqConnection.disconnect();
    await prisma.$disconnect();
  }
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));
