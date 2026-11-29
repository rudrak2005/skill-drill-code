import {
  Injectable,
  OnModuleDestroy,
  ServiceUnavailableException,
} from "@nestjs/common";
import { Queue } from "bullmq";
import { Redis } from "ioredis";

import {
  AI_JOB_DEFAULT_MAX_ATTEMPTS,
  AI_JOB_DEFAULT_RETRY_BACKOFF_MS,
  AI_JOB_QUEUE_NAME,
  type AiQueuePayload,
} from "./ai-job.constants.js";
import { readBoundedPositiveInt } from "./ai-job.utils.js";

@Injectable()
export class AiJobQueueService implements OnModuleDestroy {
  private connection?: Redis;
  private queue?: Queue<AiQueuePayload>;

  private getQueue(): Queue<AiQueuePayload> {
    if (this.queue) return this.queue;

    const redisUrl = process.env.REDIS_URL?.trim();
    if (!redisUrl) {
      throw new ServiceUnavailableException(
        "AI job queue is not configured. Set REDIS_URL.",
      );
    }

    const connection = new Redis(redisUrl, {
      maxRetriesPerRequest: 1,
      retryStrategy: (times: number) => Math.min(times * 100, 500),
    });

    connection.on("error", (error: Error) => {
      console.error("[AiJobQueue] Redis connection error:", error.name || "RedisError");
    });

    const queue = new Queue<AiQueuePayload>(AI_JOB_QUEUE_NAME, {
      connection,
      defaultJobOptions: {
        attempts: readBoundedPositiveInt(
          process.env.AI_MAX_JOB_ATTEMPTS,
          AI_JOB_DEFAULT_MAX_ATTEMPTS,
          1,
          5,
        ),
        backoff: {
          type: "exponential",
          delay: readBoundedPositiveInt(
            process.env.AI_JOB_RETRY_BACKOFF_MS,
            AI_JOB_DEFAULT_RETRY_BACKOFF_MS,
            250,
            60_000,
          ),
        },
        removeOnComplete: { count: 1_000 },
        removeOnFail: { count: 5_000 },
      },
    });

    queue.on("error", (error: Error) => {
      console.error("[AiJobQueue] BullMQ error:", error.name || "QueueError");
    });

    this.connection = connection;
    this.queue = queue;
    return queue;
  }

  async enqueue(aiJobId: string, maxAttempts: number): Promise<string> {
    try {
      const queue = this.getQueue();
      const retryDelay = readBoundedPositiveInt(
        process.env.AI_JOB_RETRY_BACKOFF_MS,
        AI_JOB_DEFAULT_RETRY_BACKOFF_MS,
        250,
        60_000,
      );
      const job = await queue.add(
        "generate-ai-response",
        { aiJobId },
        {
          jobId: aiJobId,
          attempts: maxAttempts,
          backoff: { type: "exponential", delay: retryDelay },
        },
      );
      return job.id ?? aiJobId;
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      console.error(
        "[AiJobQueue] Could not enqueue AI job:",
        error instanceof Error ? error.name : "UnknownError",
      );
      throw new ServiceUnavailableException(
        "AI job queue is temporarily unavailable.",
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.queue) await this.queue.close().catch(() => undefined);
    if (this.connection && this.connection.status !== "end") {
      this.connection.disconnect();
    }
  }
}
