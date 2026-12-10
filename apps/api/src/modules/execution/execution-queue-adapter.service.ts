import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  OnModuleDestroy,
  ServiceUnavailableException,
} from "@nestjs/common";
import { Queue } from "bullmq";
import { Redis } from "ioredis";
import {
  EXECUTION_PROTOCOL_VERSION,
  getExecutionEventsChannel,
  type CancellationReason,
  type ExecutionStatusEvent,
} from "@algoarenaai/execution-protocol";

import type {
  EnqueueExecutionInput,
  ExecutionDispatchHealth,
  ExecutionDispatchPort,
  ExecutionEventSubscription,
  QueueDepthBreakdown,
} from "./execution-dispatch.port.js";
import {
  AAEI_EXECUTION_CANCEL_KEY_PREFIX,
  AAEI_QUEUE_NAMES,
  AAEI_RUNNER_HEARTBEAT_PREFIX,
  AAEI_USER_ACTIVE_JOBS_PREFIX,
  getRetryPolicyForQueue,
  resolveQueueForMode,
  type AaeiDeadLetterPayload,
  type AaeiQueueJobPayload,
  type AaeiQueueName,
} from "./execution-queue.topology.js";
import {
  ExecutionSchedulerService,
  type WorkerCapacitySnapshot,
} from "./execution-scheduler.service.js";

type ExecutionWorkQueueName = Exclude<AaeiQueueName, "aaei-dead-letter">;

@Injectable()
export class ExecutionQueueAdapterService
  implements ExecutionDispatchPort, OnModuleDestroy
{
  private connection?: Redis;
  private queues = new Map<
    ExecutionWorkQueueName,
    Queue<AaeiQueueJobPayload>
  >();
  private deadLetterQueue?: Queue<AaeiDeadLetterPayload>;

  constructor(
    @Inject(ExecutionSchedulerService)
    private readonly scheduler: ExecutionSchedulerService,
  ) {}

  private getRedisConnection(): Redis {
    if (this.connection) {
      return this.connection;
    }

    const redisUrl = process.env.REDIS_URL?.trim();
    if (!redisUrl) {
      throw new ServiceUnavailableException({
        code: "DEPENDENCY_UNAVAILABLE",
        message: "Execution queue is not configured. Set REDIS_URL.",
        retryAfterSeconds: 15,
      });
    }

    const connection = new Redis(redisUrl, {
      maxRetriesPerRequest: 1,
      retryStrategy: (times: number) => Math.min(times * 100, 500),
    });

    connection.on("error", (error: Error) => {
      console.error(
        "[ExecutionQueueAdapter] Redis error:",
        error.name || "RedisError",
      );
    });

    this.connection = connection;
    return connection;
  }

  private getWorkQueue(
    queueName: ExecutionWorkQueueName,
  ): Queue<AaeiQueueJobPayload> {
    const existing = this.queues.get(queueName);
    if (existing) {
      return existing;
    }

    const connection = this.getRedisConnection();
    const policy = getRetryPolicyForQueue(queueName);
    const queue = new Queue<AaeiQueueJobPayload>(queueName, {
      connection,
      defaultJobOptions: {
        attempts: policy.attempts,
        backoff: {
          type: "exponential",
          delay: policy.backoffMs,
        },
        removeOnComplete: { count: 2_000 },
        removeOnFail: { count: 5_000 },
      },
    });

    queue.on("error", (error: Error) => {
      console.error(
        `[ExecutionQueueAdapter:${queueName}] Queue error:`,
        error.name || "QueueError",
      );
    });

    this.queues.set(queueName, queue);
    return queue;
  }

  private getDeadLetterQueue(): Queue<AaeiDeadLetterPayload> {
    if (this.deadLetterQueue) {
      return this.deadLetterQueue;
    }

    const connection = this.getRedisConnection();
    const dlq = new Queue<AaeiDeadLetterPayload>(AAEI_QUEUE_NAMES.DEAD_LETTER, {
      connection,
      defaultJobOptions: {
        removeOnComplete: false,
        removeOnFail: false,
      },
    });

    dlq.on("error", (error: Error) => {
      console.error(
        "[ExecutionQueueAdapter:dlq] Queue error:",
        error.name || "QueueError",
      );
    });

    this.deadLetterQueue = dlq;
    return dlq;
  }

  private async getUserActiveCount(
    redis: Redis,
    userId: string,
  ): Promise<number> {
    const key = `${AAEI_USER_ACTIVE_JOBS_PREFIX}:${userId}`;
    try {
      const count = await redis.scard(key);
      return Number(count ?? 0);
    } catch {
      return 0;
    }
  }

  private async trackUserActiveJob(
    redis: Redis,
    userId: string,
    executionId: string,
  ): Promise<void> {
    const key = `${AAEI_USER_ACTIVE_JOBS_PREFIX}:${userId}`;
    await redis.sadd(key, executionId).catch(() => undefined);
    await redis.expire(key, 600).catch(() => undefined);
  }

  private async getGlobalWaitingDepth(): Promise<number> {
    const queueNames: ExecutionWorkQueueName[] = [
      AAEI_QUEUE_NAMES.QUICK_RUN,
      AAEI_QUEUE_NAMES.CONTEST,
      AAEI_QUEUE_NAMES.SUBMISSION,
    ];
    const counts = await Promise.all(
      queueNames.map((name) =>
        this.getWorkQueue(name).getJobCounts("waiting", "prioritized", "delayed"),
      ),
    );
    return counts.reduce(
      (sum, c) =>
        sum + (c.waiting ?? 0) + (c.prioritized ?? 0) + (c.delayed ?? 0),
      0,
    );
  }

  async enqueue(input: EnqueueExecutionInput): Promise<string> {
    try {
      const redis = this.getRedisConnection();
      const targetQueueName = resolveQueueForMode(input.mode);
      const queue = this.getWorkQueue(targetQueueName);
      const policy = getRetryPolicyForQueue(targetQueueName);

      const [globalQueueDepth, userActiveJobs] = await Promise.all([
        this.getGlobalWaitingDepth(),
        this.getUserActiveCount(redis, input.userId),
      ]);

      const admission = this.scheduler.checkAdmission({
        userId: input.userId,
        mode: input.mode,
        globalQueueDepth,
        userActiveJobs,
      });

      if (!admission.allowed) {
        throw new HttpException(
          {
            code: admission.code,
            message: admission.message,
            retryAfterSeconds: admission.retryAfterSeconds,
          },
          admission.httpStatus === 503
            ? HttpStatus.SERVICE_UNAVAILABLE
            : HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      const priority =
        input.priority ??
        this.scheduler.computeEffectivePriority({
          mode: input.mode,
          userActiveJobs,
        });

      const job = await queue.add(
        "execute",
        {
          executionId: input.executionId,
          userId: input.userId,
          mode: input.mode,
          language: input.language,
          enqueuedAt: new Date().toISOString(),
        },
        {
          jobId: input.executionId,
          priority,
          attempts: policy.attempts,
          backoff: {
            type: "exponential",
            delay: policy.backoffMs,
          },
        },
      );

      await this.trackUserActiveJob(redis, input.userId, input.executionId);
      return job.id ?? input.executionId;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new ServiceUnavailableException({
        code: "DEPENDENCY_UNAVAILABLE",
        message: "Execution queue is temporarily unavailable.",
        retryAfterSeconds: 10,
      });
    }
  }

  async cancel(
    executionId: string,
    reason: CancellationReason,
  ): Promise<boolean> {
    const redisUrl = process.env.REDIS_URL?.trim();
    if (!redisUrl) {
      return false;
    }

    try {
      const redis = this.getRedisConnection();
      await redis.set(
        `${AAEI_EXECUTION_CANCEL_KEY_PREFIX}:${executionId}`,
        JSON.stringify({ reason, requestedAt: new Date().toISOString() }),
        "EX",
        300,
      );

      const queueNames: ExecutionWorkQueueName[] = [
        AAEI_QUEUE_NAMES.QUICK_RUN,
        AAEI_QUEUE_NAMES.CONTEST,
        AAEI_QUEUE_NAMES.SUBMISSION,
      ];

      for (const name of queueNames) {
        const queuedJob = await this.getWorkQueue(name)
          .getJob(executionId)
          .catch(() => null);
        if (!queuedJob) continue;
        const state = await queuedJob.getState().catch(() => null);
        if (
          state === "waiting" ||
          state === "delayed" ||
          state === "prioritized"
        ) {
          await queuedJob.remove().catch(() => undefined);
          return true;
        }
      }

      return false;
    } catch {
      return false;
    }
  }

  async sendToDeadLetter(payload: AaeiDeadLetterPayload): Promise<boolean> {
    const redisUrl = process.env.REDIS_URL?.trim();
    if (!redisUrl) {
      return false;
    }

    try {
      const dlq = this.getDeadLetterQueue();
      await dlq.add("dead-execution", payload, {
        jobId: `dead-${payload.executionId}`,
        removeOnComplete: false,
        removeOnFail: false,
      });
      return true;
    } catch {
      return false;
    }
  }

  async publishEvent(event: ExecutionStatusEvent): Promise<void> {
    const redisUrl = process.env.REDIS_URL?.trim();
    if (!redisUrl) {
      return;
    }

    try {
      const redis = this.getRedisConnection();
      await redis.publish(
        getExecutionEventsChannel(event.executionId),
        JSON.stringify(event),
      );
    } catch {
      // Best-effort live delivery; Postgres holds authoritative status.
    }
  }

  async subscribeEvents(
    executionId: string,
    onEvent: (event: ExecutionStatusEvent) => void,
  ): Promise<ExecutionEventSubscription> {
    const redisUrl = process.env.REDIS_URL?.trim();
    if (!redisUrl) {
      return { unsubscribe: async () => undefined };
    }

    const subscriber = new Redis(redisUrl, {
      maxRetriesPerRequest: 1,
      retryStrategy: (times: number) => Math.min(times * 100, 500),
    });

    const channel = getExecutionEventsChannel(executionId);
    subscriber.on("message", (_chan: string, payload: string) => {
      try {
        const parsed = JSON.parse(payload) as ExecutionStatusEvent;
        if (parsed?.protocolVersion === EXECUTION_PROTOCOL_VERSION) {
          onEvent(parsed);
        }
      } catch {
        // Ignore malformed messages.
      }
    });

    await subscriber.subscribe(channel).catch(() => undefined);

    return {
      unsubscribe: async () => {
        await subscriber.unsubscribe(channel).catch(() => undefined);
        if (subscriber.status !== "end") {
          subscriber.disconnect();
        }
      },
    };
  }

  async getHealth(): Promise<ExecutionDispatchHealth> {
    const redisUrl = process.env.REDIS_URL?.trim();
    if (!redisUrl) {
      return {
        status: "degraded",
        queueConfigured: false,
        activeWorkers: 0,
        waitingJobs: 0,
      };
    }

    try {
      const redis = this.getRedisConnection();
      const quickQ = this.getWorkQueue(AAEI_QUEUE_NAMES.QUICK_RUN);
      const subQ = this.getWorkQueue(AAEI_QUEUE_NAMES.SUBMISSION);
      const contestQ = this.getWorkQueue(AAEI_QUEUE_NAMES.CONTEST);
      const dlq = this.getDeadLetterQueue();

      await Promise.all([
        redis.ping(),
        quickQ.waitUntilReady(),
        subQ.waitUntilReady(),
        contestQ.waitUntilReady(),
      ]);

      const [quickC, subC, contestC, dlqC, workers] = await Promise.all([
        quickQ.getJobCounts("waiting", "prioritized"),
        subQ.getJobCounts("waiting", "prioritized"),
        contestQ.getJobCounts("waiting", "prioritized"),
        dlq.getJobCounts("waiting", "delayed", "failed"),
        this.listLiveWorkers(redis),
      ]);

      const queues: QueueDepthBreakdown = {
        quickRun: (quickC.waiting ?? 0) + (quickC.prioritized ?? 0),
        submission: (subC.waiting ?? 0) + (subC.prioritized ?? 0),
        contest: (contestC.waiting ?? 0) + (contestC.prioritized ?? 0),
        deadLetter:
          (dlqC.waiting ?? 0) + (dlqC.delayed ?? 0) + (dlqC.failed ?? 0),
      };

      const waitingJobs =
        queues.quickRun + queues.submission + queues.contest;

      return {
        status: workers.length > 0 ? "ok" : "degraded",
        queueConfigured: true,
        activeWorkers: workers.length,
        waitingJobs,
        queues,
      };
    } catch {
      return {
        status: "degraded",
        queueConfigured: true,
        activeWorkers: 0,
        waitingJobs: 0,
      };
    }
  }

  async listLiveWorkers(redis = this.getRedisConnection()): Promise<WorkerCapacitySnapshot[]> {
    let cursor = "0";
    const snapshots: WorkerCapacitySnapshot[] = [];

    do {
      const [nextCursor, keys] = await redis.scan(
        cursor,
        "MATCH",
        `${AAEI_RUNNER_HEARTBEAT_PREFIX}:*`,
        "COUNT",
        100,
      );
      cursor = nextCursor;

      if (keys.length > 0) {
        const values = await redis.mget(...keys);
        for (const raw of values) {
          if (!raw) continue;
          try {
            const parsed = JSON.parse(raw) as Partial<WorkerCapacitySnapshot> & {
              updatedAt?: string;
            };
            snapshots.push({
              workerId: parsed.workerId ?? "unknown",
              activeJobs: Number(parsed.activeJobs ?? 0),
              maxConcurrency: Math.max(1, Number(parsed.maxConcurrency ?? 2)),
              runnerStatus: parsed.runnerStatus ?? "ok",
              supportedLanguages: parsed.supportedLanguages,
              lastHeartbeatAtMs: parsed.updatedAt
                ? Date.parse(parsed.updatedAt) || Date.now()
                : Date.now(),
            });
          } catch {
            // Skip unreadable heartbeat entries.
          }
        }
      }
    } while (cursor !== "0");

    return snapshots;
  }

  async onModuleDestroy(): Promise<void> {
    for (const queue of this.queues.values()) {
      await queue.close().catch(() => undefined);
    }
    this.queues.clear();

    if (this.deadLetterQueue) {
      await this.deadLetterQueue.close().catch(() => undefined);
    }

    if (this.connection && this.connection.status !== "end") {
      this.connection.disconnect();
    }
  }
}
