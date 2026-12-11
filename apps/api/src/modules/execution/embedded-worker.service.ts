import { hostname, totalmem } from "node:os";

import { Inject, Injectable, OnModuleDestroy, OnModuleInit, Optional } from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import { Queue, Worker } from "bullmq";
import { Redis } from "ioredis";

import {
  AaeiWorkerProcessor,
  type WorkerPrismaPort,
} from "./aaei-worker.service.js";
import { DriverCodeInjectorService } from "./driver-code-injector.service.js";
import { AAEI_QUEUE_NAMES, type AaeiDeadLetterPayload, type AaeiQueueJobPayload } from "./execution-queue.topology.js";
import { FallbackRunnerService } from "./fallback-runner.service.js";
import { RunnerIpcClient } from "./runner-ipc.client.js";
import { RunResultCacheService } from "./run-result-cache.service.js";
import { TestCaseEngineService } from "./test-case-engine.service.js";
import { VerdictEngineService } from "./verdict-engine.service.js";

/**
 * Runs in-process BullMQ execution consumers inside the API web server when
 * REDIS_URL is configured and no dedicated worker-only flag disables it.
 * Ensures single-container deployments (e.g. Render Web Service) drain AAEI
 * execution queues immediately instead of leaving jobs stuck in QUEUED.
 */
@Injectable()
export class EmbeddedAaeiWorkerService
  implements OnModuleInit, OnModuleDestroy
{
  private redis: Redis | null = null;
  private workerConnection: Redis | null = null;
  private dlqConnection: Redis | null = null;
  private deadLetterQueue: Queue<AaeiDeadLetterPayload> | null = null;
  private workers: Worker<AaeiQueueJobPayload>[] = [];
  private processor: AaeiWorkerProcessor | null = null;
  private heartbeatTimer: NodeJS.Timeout | null = null;

  constructor(
    @Inject(FallbackRunnerService)
    private readonly fallbackRunner: FallbackRunnerService,
    @Optional()
    @Inject(RunResultCacheService)
    private readonly runCache?: RunResultCacheService,
    @Optional()
    @Inject(DriverCodeInjectorService)
    private readonly driverInjector?: DriverCodeInjectorService,
    @Optional()
    @Inject(TestCaseEngineService)
    private readonly testCaseEngine?: TestCaseEngineService,
    @Optional()
    @Inject(VerdictEngineService)
    private readonly verdictEngine?: VerdictEngineService,
  ) {}

  onModuleInit(): void {
    if (
      process.env.NODE_ENV === "test" ||
      process.env.AAEI_EMBEDDED_WORKER === "false" ||
      process.env.AAEI_IS_WORKER_PROCESS === "true"
    ) {
      return;
    }

    const redisUrl = process.env.REDIS_URL?.trim();
    if (!redisUrl) {
      return;
    }

    this.redis = new Redis(redisUrl, { maxRetriesPerRequest: null });
    this.workerConnection = new Redis(redisUrl, { maxRetriesPerRequest: null });
    this.dlqConnection = new Redis(redisUrl, { maxRetriesPerRequest: null });

    for (const client of [this.redis, this.workerConnection, this.dlqConnection]) {
      client.on("error", () => {
        // Handled cleanly by BullMQ reconnect / health checks.
      });
    }

    this.deadLetterQueue = new Queue<AaeiDeadLetterPayload>(
      AAEI_QUEUE_NAMES.DEAD_LETTER,
      {
        connection: this.dlqConnection,
        defaultJobOptions: { removeOnComplete: false, removeOnFail: false },
      },
    );

    const runnerClient = new RunnerIpcClient({
      fallbackExecutor: this.fallbackRunner,
    });
    const isLowMemoryHost = totalmem() <= 1.5 * 1024 * 1024 * 1024;
    const maxConcurrency = Math.max(
      1,
      Math.min(
        isLowMemoryHost ? 1 : 4,
        Number(process.env.AAEI_WORKER_CONCURRENCY ?? (isLowMemoryHost ? 1 : 4)) ||
          (isLowMemoryHost ? 1 : 4),
      ),
    );

    const dlq = this.deadLetterQueue;
    this.processor = new AaeiWorkerProcessor({
      prisma: getPrismaClient() as unknown as WorkerPrismaPort,
      redis: this.redis,
      runnerClient,
      maxConcurrency,
      workerId: `api-embedded-${hostname().replace(/[^A-Za-z0-9_-]/g, "-")}-${process.pid}`,
      runCache: this.runCache,
      driverInjector: this.driverInjector,
      testCaseEngine: this.testCaseEngine,
      verdictEngine: this.verdictEngine,
      deadLetter: {
        async sendToDeadLetter(payload) {
          await dlq.add("dead-execution", payload, {
            jobId: `dead-${payload.executionId}`,
            removeOnComplete: false,
            removeOnFail: false,
          });
          return true;
        },
      },
    });

    const proc = this.processor;
    const queueSpecs = [
      { name: AAEI_QUEUE_NAMES.QUICK_RUN, concurrency: maxConcurrency },
      { name: AAEI_QUEUE_NAMES.CONTEST, concurrency: maxConcurrency },
      {
        name: AAEI_QUEUE_NAMES.SUBMISSION,
        concurrency: Math.max(1, Math.floor(maxConcurrency / 2)),
      },
    ] as const;

    this.workers = queueSpecs.map((cfg) => {
      const w = new Worker<AaeiQueueJobPayload>(
        cfg.name,
        async (job) =>
          proc.processJob({
            executionId: job.data.executionId,
            queueName: cfg.name,
            attemptsMade: job.attemptsMade,
          }),
        {
          connection: this.workerConnection!,
          concurrency: cfg.concurrency,
          stalledInterval: 30_000,
          maxStalledCount: 1,
        },
      );
      w.on("error", () => undefined);
      return w;
    });

    this.heartbeatTimer = setInterval(() => {
      void proc.publishHeartbeat().catch(() => undefined);
    }, 10_000);
    this.heartbeatTimer.unref();
    void proc.publishHeartbeat().catch(() => undefined);
  }

  async onModuleDestroy(): Promise<void> {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.processor) {
      await this.processor.clearHeartbeat().catch(() => undefined);
    }
    await Promise.all(
      this.workers.map((w) => w.close().catch(() => undefined)),
    );
    this.workers = [];
    await this.deadLetterQueue?.close().catch(() => undefined);
    this.deadLetterQueue = null;
    if (this.redis && this.redis.status !== "end") {
      this.redis.disconnect();
    }
    if (this.workerConnection && this.workerConnection.status !== "end") {
      this.workerConnection.disconnect();
    }
    if (this.dlqConnection && this.dlqConnection.status !== "end") {
      this.dlqConnection.disconnect();
    }
  }
}
