import "reflect-metadata";

import dotenv from "dotenv";
import { hostname } from "node:os";
import { resolve } from "node:path";

import { Queue, Worker } from "bullmq";
import { Redis } from "ioredis";

import { getPrismaClient } from "@algoarenaai/database";
import { CodeExecutionService } from "./modules/problems/code-execution.service.js";

import {
  EXECUTION_DEAD_LETTER_QUEUE_NAME,
  EXECUTION_JOB_MAX_ATTEMPTS,
  EXECUTION_QUEUE_NAME,
  EXECUTION_WORKER_HEARTBEAT_INTERVAL_MS,
  EXECUTION_WORKER_HEARTBEAT_PREFIX,
  EXECUTION_WORKER_HEARTBEAT_TTL_SECONDS,
  type ExecutionDeadLetterPayload,
  type ExecutionQueuePayload,
} from "./modules/problems/execution-queue.constants.js";
import { handleTerminalExecutionFailure } from "./modules/problems/execution-terminal-failure.js";
import type { SupportedCodeLanguage } from "./modules/problems/dto/execute-problem-code.dto.js";

// `pnpm --filter api worker:dev` runs from apps/api.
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
  throw new Error("REDIS_URL is required to start the execution worker.");
}

const prisma = getPrismaClient();
const codeExecutionService = new CodeExecutionService();
const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });
const deadLetterConnection = new Redis(redisUrl, {
  maxRetriesPerRequest: null,
});

const workerId = `${hostname().replace(/[^A-Za-z0-9_-]/g, "-")}-${process.pid}`;
const heartbeatKey = `${EXECUTION_WORKER_HEARTBEAT_PREFIX}:${workerId}`;
const deadLetterQueue = new Queue<ExecutionDeadLetterPayload>(
  EXECUTION_DEAD_LETTER_QUEUE_NAME,
  {
    connection: deadLetterConnection,
    defaultJobOptions: {
      removeOnComplete: false,
      removeOnFail: false,
    },
  },
);

connection.on("error", (error: Error) => {
  console.error(
    "[ExecutionWorker] Redis connection error:",
    error.name || "RedisError",
  );
});

deadLetterConnection.on("error", (error: Error) => {
  console.error(
    "[ExecutionWorker] Dead-letter Redis connection error:",
    error.name || "RedisError",
  );
});

deadLetterQueue.on("error", (error: Error) => {
  console.error(
    "[ExecutionWorker] Dead-letter queue error:",
    error.name || "QueueError",
  );
});

const worker = new Worker<ExecutionQueuePayload>(
  EXECUTION_QUEUE_NAME,
  async (queueJob) => {
    const { executionJobId } = queueJob.data;

    const record = await prisma.executionJob.findUnique({
      where: { id: executionJobId },
      include: {
        problem: {
          select: { slug: true },
        },
      },
    });

    if (!record) {
      throw new Error("Execution job record was not found.");
    }

    // A completed DB record is authoritative if the worker is invoked again
    // after a Redis acknowledgement interruption.
    if (record.status === "COMPLETED") {
      return record.result ?? {};
    }

    if (record.status === "FAILED" && record.attempts > 0) {
      throw new Error("Execution job has already failed.");
    }

    await prisma.executionJob.update({
      where: { id: record.id },
      data: {
        status: "PROCESSING",
        attempts: { increment: 1 },
        startedAt: record.startedAt ?? new Date(),
        errorMessage: null,
      },
    });

    try {
      const body = {
        language: record.language as SupportedCodeLanguage,
        sourceCode: record.sourceCode,
        stdin: record.stdin,
      };

      let result: unknown;

      if (record.kind === "RUN") {
        result = await codeExecutionService.run(record.problem.slug, body);
      } else {
        // Stable per-job key: retrying a queued job cannot create a second submission.
        result = await codeExecutionService.submit(
          record.problem.slug,
          record.userId,
          body,
          `runner-job-${record.id}`,
        );
      }

      const serializedResult = JSON.parse(JSON.stringify(result));
      const submissionId =
        typeof result === "object" &&
        result !== null &&
        "submissionId" in result &&
        typeof result.submissionId === "string"
          ? result.submissionId
          : undefined;

      await prisma.executionJob.update({
        where: { id: record.id },
        data: {
          status: "COMPLETED",
          result: serializedResult,
          submissionId,
          errorMessage: null,
          completedAt: new Date(),
        },
      });

      return serializedResult;
    } catch (error) {
      // BullMQ will retry thrown errors using the bounded exponential backoff.
      await prisma.executionJob.update({
        where: { id: record.id },
        data: {
          status: "QUEUED",
          errorMessage: "Execution attempt failed. An automatic retry may follow.",
        },
      });

      console.error(
        `[ExecutionWorker] Job ${record.id} attempt failed:`,
        error instanceof Error ? error.name : "UnknownError",
      );

      throw error;
    }
  },
  {
    connection,
    concurrency: 2,
    // Make the crash-recovery behavior explicit instead of relying on defaults.
    stalledInterval: 30_000,
    maxStalledCount: 1,
  },
);

let heartbeatTimer: NodeJS.Timeout | undefined;
let heartbeatInFlight = false;

async function publishWorkerHeartbeat(): Promise<void> {
  if (heartbeatInFlight || shuttingDown) {
    return;
  }

  heartbeatInFlight = true;

  try {
    await connection.set(
      heartbeatKey,
      JSON.stringify({
        workerId,
        pid: process.pid,
        host: hostname(),
        updatedAt: new Date().toISOString(),
      }),
      "EX",
      EXECUTION_WORKER_HEARTBEAT_TTL_SECONDS,
    );
  } catch (error) {
    console.error(
      "[ExecutionWorker] Heartbeat update failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
  } finally {
    heartbeatInFlight = false;
  }
}

worker.on("ready", () => {
  console.log(
    `[ExecutionWorker] Listening on queue "${EXECUTION_QUEUE_NAME}".`,
  );

  void publishWorkerHeartbeat();

  if (!heartbeatTimer) {
    heartbeatTimer = setInterval(
      () => void publishWorkerHeartbeat(),
      EXECUTION_WORKER_HEARTBEAT_INTERVAL_MS,
    );
    heartbeatTimer.unref();
  }
});

worker.on("error", (error: Error) => {
  console.error("[ExecutionWorker] Worker error:", error.name || "WorkerError");
});

worker.on("failed", (job, error) => {
  if (!job) {
    console.error("[ExecutionWorker] A job failed without a job payload.");
    return;
  }

  const maxAttempts = Number(
    job.opts.attempts ?? EXECUTION_JOB_MAX_ATTEMPTS,
  );

  console.error(
    `[ExecutionWorker] Job ${job.id} attempt ${job.attemptsMade}/${maxAttempts} failed:`,
    error.name || "UnknownError",
  );

  void handleTerminalExecutionFailure({
    executionJobId: job.data.executionJobId,
    originalQueueJobId: String(job.id ?? job.data.executionJobId),
    attemptsMade: job.attemptsMade,
    maxAttempts,
    failureType: error.name || "UnknownError",
    executionJobStore: prisma.executionJob,
    deadLetterQueue,
  }).then((outcome) => {
    if (outcome.terminal) {
      console.error(
        `[ExecutionWorker] Job ${job.id} reached terminal failure.`,
        JSON.stringify({
          deadLetterStored: outcome.deadLetterStored,
          databaseUpdated: outcome.databaseUpdated,
        }),
      );
    }
  }).catch((handlerError: unknown) => {
    console.error(
      `[ExecutionWorker] Terminal failure handling crashed for ${job.id}:`,
      handlerError instanceof Error ? handlerError.name : "UnknownError",
    );
  });
});

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = undefined;
  }

  console.log(`[ExecutionWorker] Received ${signal}; shutting down.`);

  try {
    await worker.close();
  } finally {
    await connection.del(heartbeatKey).catch(() => 0);
    await deadLetterQueue.close().catch(() => undefined);
    if (connection.status !== "end") {
      connection.disconnect();
    }
    if (deadLetterConnection.status !== "end") {
      deadLetterConnection.disconnect();
    }
    await prisma.$disconnect();
  }
}

process.once("SIGINT", () => {
  void shutdown("SIGINT").catch((error: unknown) => {
    console.error(
      "[ExecutionWorker] Shutdown failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    process.exitCode = 1;
  });
});

process.once("SIGTERM", () => {
  void shutdown("SIGTERM").catch((error: unknown) => {
    console.error(
      "[ExecutionWorker] Shutdown failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    process.exitCode = 1;
  });
});
