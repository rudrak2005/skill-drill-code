import {
  Injectable,
  OnModuleDestroy,
  ServiceUnavailableException,
} from "@nestjs/common";

import { Queue } from "bullmq";
import { Redis } from "ioredis";

import {
  EXECUTION_JOB_MAX_ATTEMPTS,
  EXECUTION_QUEUE_NAME,
  EXECUTION_RETRY_BACKOFF_MS,
  EXECUTION_WORKER_HEARTBEAT_PREFIX,
  type ExecutionQueuePayload,
} from "./execution-queue.constants.js";

@Injectable()
export class ExecutionQueueService implements OnModuleDestroy {
  private connection?: Redis;
  private queue?: Queue<ExecutionQueuePayload>;

  private getQueue(): Queue<ExecutionQueuePayload> {
    if (this.queue) {
      return this.queue;
    }

    const redisUrl = process.env.REDIS_URL?.trim();

    if (!redisUrl) {
      throw new ServiceUnavailableException(
        "Execution queue is not configured. Set REDIS_URL.",
      );
    }

    const connection = new Redis(redisUrl, {
      maxRetriesPerRequest: 1,
      retryStrategy: (times: number) => Math.min(times * 100, 500),
    });

    connection.on("error", (error: Error) => {
      console.error(
        "[ExecutionQueue] Redis connection error:",
        error.name || "RedisError",
      );
    });

    const queue = new Queue<ExecutionQueuePayload>(EXECUTION_QUEUE_NAME, {
      connection,
      defaultJobOptions: {
        attempts: EXECUTION_JOB_MAX_ATTEMPTS,
        backoff: {
          type: "exponential",
          delay: EXECUTION_RETRY_BACKOFF_MS,
        },
        removeOnComplete: { count: 1_000 },
        removeOnFail: { count: 5_000 },
      },
    });

    queue.on("error", (error: Error) => {
      console.error(
        "[ExecutionQueue] Queue error:",
        error.name || "QueueError",
      );
    });

    this.connection = connection;
    this.queue = queue;

    return queue;
  }

  async enqueue(executionJobId: string): Promise<string> {
    try {
      const queue = this.getQueue();

      const job = await queue.add(
        "execute",
        { executionJobId },
        {
          jobId: executionJobId,
          attempts: EXECUTION_JOB_MAX_ATTEMPTS,
          backoff: {
            type: "exponential",
            delay: EXECUTION_RETRY_BACKOFF_MS,
          },
        },
      );

      return job.id ?? executionJobId;
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }

      console.error(
        "[ExecutionQueue] Could not enqueue job:",
        error instanceof Error ? error.name : "UnknownError",
      );

      throw new ServiceUnavailableException(
        "Execution queue is temporarily unavailable.",
      );
    }
  }

  /**
   * Readiness is true only when Redis, BullMQ, and at least one worker heartbeat
   * are available. Heartbeat keys expire automatically if a worker disappears.
   */
  async getHealth() {
    try {
      const queue = this.getQueue();
      const connection = this.connection;

      if (!connection) {
        throw new ServiceUnavailableException(
          "Execution queue is temporarily unavailable.",
        );
      }

      await Promise.all([connection.ping(), queue.waitUntilReady()]);

      const [jobs, workers] = await Promise.all([
        queue.getJobCounts(),
        this.countLiveWorkerHeartbeats(connection),
      ]);

      if (workers === 0) {
        throw new ServiceUnavailableException(
          "Execution worker is not available.",
        );
      }

      return {
        status: "ok" as const,
        queueName: EXECUTION_QUEUE_NAME,
        workers,
        jobs,
      };
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }

      console.error(
        "[ExecutionQueue] Health check failed:",
        error instanceof Error ? error.name : "UnknownError",
      );

      throw new ServiceUnavailableException(
        "Execution queue is temporarily unavailable.",
      );
    }
  }

  private async countLiveWorkerHeartbeats(connection: Redis): Promise<number> {
    let cursor = "0";
    let liveWorkers = 0;
    const pattern = `${EXECUTION_WORKER_HEARTBEAT_PREFIX}:*`;

    do {
      const [nextCursor, keys] = await connection.scan(
        cursor,
        "MATCH",
        pattern,
        "COUNT",
        100,
      );
      cursor = nextCursor;

      if (keys.length > 0) {
        const values = await connection.mget(...keys);
        liveWorkers += values.filter((value) => value !== null).length;
      }
    } while (cursor !== "0");

    return liveWorkers;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.queue) {
      await this.queue.close().catch(() => undefined);
    }

    if (this.connection && this.connection.status !== "end") {
      this.connection.disconnect();
    }
  }
}
