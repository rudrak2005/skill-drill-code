import { randomUUID } from "node:crypto";
import { hostname } from "node:os";

import {
  EXECUTION_PROTOCOL_VERSION,
  getExecutionEventsChannel,
  mapPhaseToDurableStatus,
  normalizeResourceLimits,
  type CancellationReason,
  type ExecutionLanguage,
  type ExecutionMode,
  type ExecutionPhase,
  type ExecutionStatusEvent,
  type PublicExecutionResult,
  type RunnerExecuteRequest,
  type RunnerExecuteResponse,
  type RunnerTestCaseSpec,
  type WorkerHeartbeatPayload,
} from "@algoarenaai/execution-protocol";

import {
  AAEI_EXECUTION_CANCEL_KEY_PREFIX,
  AAEI_RUNNER_HEARTBEAT_PREFIX,
  AAEI_USER_ACTIVE_JOBS_PREFIX,
  type AaeiDeadLetterPayload,
  type AaeiQueueName,
} from "./execution-queue.topology.js";
import {
  RunnerCommunicationError,
  type RunnerIpcClient,
} from "./runner-ipc.client.js";
import { ContestLeaderboardRedisService } from "../contests/contest-leaderboard-redis.service.js";
import { DriverCodeInjectorService } from "./driver-code-injector.service.js";
import { RunResultCacheService } from "./run-result-cache.service.js";
import { TestCaseEngineService } from "./test-case-engine.service.js";
import { VerdictEngineService } from "./verdict-engine.service.js";

export interface WorkerExecutionRecord {
  id: string;
  userId: string;
  problemId: string | null;
  problemVersionId: string | null;
  simulationProblemId: string | null;
  problemSlug?: string | null;
  contestSlug?: string | null;
  mode: string;
  language: string;
  status: string;
  phase: string;
  sourceCode: string;
  stdin: string;
  attempts: number;
  maxAttempts: number;
  result: unknown;
}

export interface WorkerPrismaPort {
  execution: {
    findUnique(args: { where: { id: string } }): Promise<WorkerExecutionRecord | null>;
    update(args: {
      where: { id: string };
      data: Record<string, unknown>;
    }): Promise<unknown>;
    updateMany(args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }): Promise<{ count: number }>;
  };
  problemVersion: {
    findUnique(args: {
      where: { id: string };
      select: Record<string, unknown>;
    }): Promise<{
      timeLimitMs: number;
      memoryLimitMb: number;
      testCases: Array<{
        id: string;
        sortOrder: number;
        visibility: "SAMPLE" | "HIDDEN";
        input: string;
        expectedOutput: string;
      }>;
    } | null>;
  };
  simulationProblem: {
    findUnique(args: {
      where: { id: string };
      select: Record<string, unknown>;
    }): Promise<{
      sampleTestsJson?: unknown;
      code?: string;
      difficulty?: string;
    } | null>;
  };
  problemSubmission?: {
    create(args: { data: Record<string, unknown> }): Promise<{ id: string }>;
    findUnique(args: {
      where: { idempotencyKey: string };
      select: Record<string, unknown>;
    }): Promise<{ id: string } | null>;
  };
  simulationSubmission?: {
    create(args: { data: Record<string, unknown> }): Promise<{ id: string }>;
    findFirst?(args: {
      where: Record<string, unknown>;
      select: Record<string, unknown>;
    }): Promise<{ id: string } | null>;
  };
  user?: {
    findUnique(args: {
      where: { id: string };
      select: Record<string, unknown>;
    }): Promise<{ displayName?: string | null; name?: string | null } | null>;
  };
  simulationUserStat?: {
    upsert(args: Record<string, unknown>): Promise<unknown>;
  };
}

export interface WorkerRedisPort {
  set(key: string, value: string, mode: "EX", ttlSeconds: number): Promise<unknown>;
  get(key: string): Promise<string | null>;
  del(key: string): Promise<unknown>;
  srem(key: string, member: string): Promise<unknown>;
  publish(channel: string, message: string): Promise<unknown>;
}

export interface WorkerDeadLetterPort {
  sendToDeadLetter(payload: AaeiDeadLetterPayload): Promise<boolean>;
}

export class AaeiWorkerProcessor {
  readonly workerId: string;
  readonly maxConcurrency: number;
  private activeExecutions = new Set<string>();
  private readonly testCaseEngine: TestCaseEngineService;
  private readonly verdictEngine: VerdictEngineService;
  private readonly driverInjector: DriverCodeInjectorService;
  private readonly runCache: RunResultCacheService;
  private readonly contestLeaderboard: ContestLeaderboardRedisService;

  constructor(
    private readonly deps: {
      prisma: WorkerPrismaPort;
      redis: WorkerRedisPort;
      runnerClient: RunnerIpcClient;
      deadLetter: WorkerDeadLetterPort;
      testCaseEngine?: TestCaseEngineService;
      verdictEngine?: VerdictEngineService;
      driverInjector?: DriverCodeInjectorService;
      runCache?: RunResultCacheService;
      contestLeaderboard?: ContestLeaderboardRedisService;
      workerId?: string;
      maxConcurrency?: number;
    },
  ) {
    this.workerId =
      deps.workerId ??
      `${hostname().replace(/[^A-Za-z0-9_-]/g, "-")}-${process.pid}`;
    this.maxConcurrency = Math.max(1, deps.maxConcurrency ?? 4);
    this.testCaseEngine = deps.testCaseEngine ?? new TestCaseEngineService();
    this.verdictEngine = deps.verdictEngine ?? new VerdictEngineService();
    this.driverInjector = deps.driverInjector ?? new DriverCodeInjectorService();
    this.runCache =
      deps.runCache ?? new RunResultCacheService(deps.redis);
    this.contestLeaderboard =
      deps.contestLeaderboard ?? new ContestLeaderboardRedisService();
  }

  getActiveExecutionIds(): string[] {
    return [...this.activeExecutions];
  }

  async publishHeartbeat(): Promise<WorkerHeartbeatPayload> {
    let runnerStatus: WorkerHeartbeatPayload["runnerStatus"] = "unreachable";
    let supportedLanguages: ExecutionLanguage[] | undefined;

    try {
      const health = await this.deps.runnerClient.getHealth();
      runnerStatus = health.status === "ok" ? "ok" : "degraded";
      supportedLanguages = health.languages
        .filter((l) => l.available)
        .map((l) => l.language);
    } catch {
      runnerStatus = "unreachable";
    }

    const payload: WorkerHeartbeatPayload & {
      supportedLanguages?: ExecutionLanguage[];
    } = {
      workerId: this.workerId,
      hostname: hostname(),
      pid: process.pid,
      activeJobs: this.activeExecutions.size,
      maxConcurrency: this.maxConcurrency,
      runnerStatus,
      ...(supportedLanguages ? { supportedLanguages } : {}),
      updatedAt: new Date().toISOString(),
    };

    const key = `${AAEI_RUNNER_HEARTBEAT_PREFIX}:${this.workerId}`;
    await this.deps.redis.set(key, JSON.stringify(payload), "EX", 30);
    return payload;
  }

  async clearHeartbeat(): Promise<void> {
    const key = `${AAEI_RUNNER_HEARTBEAT_PREFIX}:${this.workerId}`;
    await this.deps.redis.del(key).catch(() => undefined);
  }

  async processJob(input: {
    executionId: string;
    queueName: AaeiQueueName;
    attemptsMade: number;
  }): Promise<unknown> {
    const record = await this.deps.prisma.execution.findUnique({
      where: { id: input.executionId },
    });

    if (!record) {
      throw new Error(`Execution ${input.executionId} was not found.`);
    }

    if (record.status === "COMPLETED" || record.status === "CANCELLED") {
      await this.releaseUserActiveJob(record.userId, record.id);
      return record.result ?? { status: record.status };
    }

    if (await this.isCancelledInRedis(record.id)) {
      await this.markCancelled(record.id, "USER_REQUESTED");
      await this.releaseUserActiveJob(record.userId, record.id);
      return { status: "CANCELLED" };
    }

    this.activeExecutions.add(record.id);
    let seq = 2;
    const startedAt = new Date();

    try {
      void this.emitPhase(record.id, seq++, "ASSIGNED", "Assigned to worker.");

      const { limits, testCases: resolvedTestCases } =
        await this.resolveExecutionInputs(record);
      const mode = record.mode as ExecutionMode;
      const isMultiTest =
        mode === "SUBMISSION" ||
        mode === "CONTEST_SUBMISSION" ||
        mode === "SIMULATION_SUBMISSION";
      const testCases = isMultiTest ? resolvedTestCases : [];

      const runningPhase: ExecutionPhase =
        record.language === "PYTHON" || record.language === "JAVASCRIPT"
          ? isMultiTest
            ? "TESTING"
            : "RUNNING"
          : "COMPILING";

      void this.emitPhase(
        record.id,
        seq++,
        runningPhase,
        runningPhase === "COMPILING"
          ? "Compiling inside isolated sandbox..."
          : "Running inside isolated sandbox...",
      );

      const injected = this.driverInjector.injectIfNeeded(
        record.language as ExecutionLanguage,
        record.sourceCode,
      );

      const runnerRequest: RunnerExecuteRequest = {
        protocolVersion: EXECUTION_PROTOCOL_VERSION,
        executionId: record.id,
        jobId: record.id,
        mode,
        language: record.language as ExecutionLanguage,
        sourceCode: injected.sourceCode,
        stdin: !isMultiTest ? record.stdin : undefined,
        limits,
        testCases,
        failFast: true,
      };

      const runnerRes = await this.deps.runnerClient.execute(runnerRequest);

      if (
        runnerRes.status === "CANCELLED" ||
        (await this.isCancelledInRedis(record.id))
      ) {
        await this.markCancelled(record.id, "USER_REQUESTED");
        return { status: "CANCELLED" };
      }

      if (runnerRes.status === "INFRA_ERROR") {
        throw new RunnerCommunicationError(
          runnerRes.infraError?.message ?? "Runner infrastructure error.",
          {
            category:
              runnerRes.infraError?.category === "TIMEOUT_INFRA_ERROR"
                ? "TIMEOUT_INFRA_ERROR"
                : "RUNNER_COMMUNICATION_ERROR",
            code: "RUNNER_UNREACHABLE",
            retryable: runnerRes.infraError?.retryable ?? true,
          },
        );
      }

      const publicResult = this.verdictEngine.buildNormalizedResult(
        record.id,
        mode,
        runnerRes,
        { partialScoring: mode === "SIMULATION_SUBMISSION" },
      );
      const submissionId = await this.persistSubmissionIfNeeded(
        record,
        mode,
        publicResult,
      );
      if (submissionId) {
        publicResult.submissionId = submissionId;
      }

      const completedAt = new Date();

      await this.deps.prisma.execution.updateMany({
        where: {
          id: record.id,
          status: { notIn: ["COMPLETED", "CANCELLED"] },
        },
        data: {
          status: "COMPLETED",
          phase: "COMPLETED",
          workerId: this.workerId,
          attempts: record.attempts + 1,
          assignedAt: startedAt,
          startedAt,
          verdict: publicResult.verdict,
          passedTests: publicResult.passedTests,
          totalTests: publicResult.totalTests,
          executionTimeMs: publicResult.executionTimeMs,
          compileTimeMs: publicResult.compileTimeMs,
          memoryUsedKb: publicResult.memoryUsedKb,
          ...(submissionId ? { submissionId } : {}),
          result: JSON.parse(JSON.stringify(publicResult)),
          errorMessage: null,
          completedAt,
        },
      });

      await this.emitPhase(
        record.id,
        seq++,
        "COMPLETED",
        `Completed with ${publicResult.shortVerdict}.`,
        {
          verdict: publicResult.verdict,
          shortVerdict: publicResult.shortVerdict,
          executionTimeMs: publicResult.executionTimeMs,
          memoryUsedKb: publicResult.memoryUsedKb,
          compileTimeMs: publicResult.compileTimeMs,
          completedTests: publicResult.passedTests,
          totalTests: publicResult.totalTests,
          ...(submissionId ? { submissionId } : {}),
        },
      );

      await this.runCache
        .setCachedRun(
          {
            mode,
            language: record.language as ExecutionLanguage,
            problemSlug: record.problemSlug ?? null,
            sourceCode: record.sourceCode,
            stdin: record.stdin,
          },
          publicResult,
        )
        .catch(() => undefined);

      if (
        mode === "CONTEST_SUBMISSION" &&
        record.contestSlug &&
        record.problemSlug
      ) {
        await this.contestLeaderboard
          .recordContestAttempt({
            contestSlug: record.contestSlug,
            userId: record.userId,
            problemSlug: record.problemSlug,
            verdict: publicResult.verdict,
            submittedAt: completedAt,
          })
          .catch(() => undefined);
      }

      await this.releaseUserActiveJob(record.userId, record.id);
      return publicResult;
    } catch (error) {
      const nextAttempt = record.attempts + 1;
      const isTerminal = nextAttempt >= record.maxAttempts;
      const failureCategory =
        error instanceof RunnerCommunicationError
          ? error.category
          : "SANDBOX_INFRA_ERROR";
      const failureCode =
        error instanceof RunnerCommunicationError
          ? error.code
          : "INTERNAL_ERROR";

      if (!isTerminal) {
        await this.deps.prisma.execution.updateMany({
          where: {
            id: record.id,
            status: { notIn: ["COMPLETED", "CANCELLED"] },
          },
          data: {
            status: "QUEUED",
            phase: "QUEUED",
            failureCategory,
            errorMessage: "Transient execution failure; retrying.",
          },
        });
      } else {
        await this.handleTerminalFailure({
          executionId: record.id,
          userId: record.userId,
          queueName: input.queueName,
          attemptsMade: nextAttempt,
          maxAttempts: record.maxAttempts,
          failureCategory,
          failureCode,
        });
      }

      throw error;
    } finally {
      this.activeExecutions.delete(record.id);
    }
  }

  async handleTerminalFailure(params: {
    executionId: string;
    userId: string;
    queueName: AaeiQueueName;
    attemptsMade: number;
    maxAttempts: number;
    failureCategory: string;
    failureCode: string;
  }): Promise<void> {
    const failedAt = new Date();
    await this.deps.deadLetter.sendToDeadLetter({
      executionId: params.executionId,
      queueName: params.queueName,
      originalQueueJobId: params.executionId,
      attemptsMade: params.attemptsMade,
      maxAttempts: params.maxAttempts,
      failureCategory: params.failureCategory,
      failureCode: params.failureCode,
      message: "Execution failed after automatic retries.",
      failedAt: failedAt.toISOString(),
    });

    await this.deps.prisma.execution.updateMany({
      where: {
        id: params.executionId,
        status: { notIn: ["COMPLETED", "CANCELLED"] },
      },
      data: {
        status: "FAILED",
        phase: "FAILED",
        failureCategory: params.failureCategory,
        errorMessage: "Execution failed after automatic retries.",
        completedAt: failedAt,
      },
    });

    await this.emitPhase(
      params.executionId,
      998,
      "FAILED",
      "Execution failed after automatic retries.",
    );
    await this.releaseUserActiveJob(params.userId, params.executionId);
  }

  async cancelActiveExecutionsOnShutdown(): Promise<void> {
    const active = [...this.activeExecutions];
    await Promise.all(
      active.map((id) =>
        this.deps.runnerClient
          .cancel(id, "WORKER_SHUTDOWN" satisfies CancellationReason)
          .catch(() => undefined),
      ),
    );
  }

  private async resolveExecutionInputs(record: WorkerExecutionRecord): Promise<{
    limits: ReturnType<typeof normalizeResourceLimits>;
    testCases: RunnerTestCaseSpec[];
  }> {
    if (record.problemVersionId) {
      const version = await this.deps.prisma.problemVersion.findUnique({
        where: { id: record.problemVersionId },
        select: {
          timeLimitMs: true,
          memoryLimitMb: true,
          testCases: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              sortOrder: true,
              visibility: true,
              input: true,
              expectedOutput: true,
            },
          },
        },
      });
      if (version) {
        const preserveRawInput =
          /['"]\[['"]|\.find\s*\(\s*['"]\[['"]|\.includes\s*\(\s*['"]\[['"]|JSON\.parse/.test(
            record.sourceCode,
          );
        return this.testCaseEngine.prepareProblemTestCases({
          timeLimitMs: version.timeLimitMs,
          memoryLimitMb: version.memoryLimitMb,
          testCases: version.testCases,
          preserveRawInput,
        });
      }
    }

    if (record.simulationProblemId) {
      const sim = await this.deps.prisma.simulationProblem.findUnique({
        where: { id: record.simulationProblemId },
        select: { sampleTestsJson: true },
      });
      if (sim) {
        const prepared = this.testCaseEngine.prepareSimulationTestCases(
          sim.sampleTestsJson,
        );
        if (prepared.testCases.length > 0) {
          return prepared;
        }
      }
    }

    return {
      limits: normalizeResourceLimits(),
      testCases: [],
    };
  }

  private async persistSubmissionIfNeeded(
    record: WorkerExecutionRecord,
    mode: ExecutionMode,
    result: PublicExecutionResult,
  ): Promise<string | undefined> {
    if (
      (mode === "SUBMISSION" || mode === "CONTEST_SUBMISSION") &&
      record.problemId &&
      record.problemVersionId &&
      this.deps.prisma.problemSubmission
    ) {
      const idempotencyKey = `aaei-exec-${record.id}`;
      const existing = await this.deps.prisma.problemSubmission
        .findUnique({
          where: { idempotencyKey },
          select: { id: true },
        })
        .catch(() => null);
      if (existing) {
        return existing.id;
      }

      const created = await this.deps.prisma.problemSubmission.create({
        data: {
          userId: record.userId,
          problemId: record.problemId,
          problemVersionId: record.problemVersionId,
          language: record.language,
          sourceCode: record.sourceCode,
          idempotencyKey,
          verdict: result.verdict,
          passedTestCases: result.passedTests,
          totalTestCases: result.totalTests,
          executionTimeMs: result.executionTimeMs,
          memoryKb: result.memoryUsedKb,
        },
      });
      return created.id;
    }

    if (
      mode === "SIMULATION_SUBMISSION" &&
      record.simulationProblemId &&
      this.deps.prisma.simulationSubmission
    ) {
      const alreadySolved = (await this.deps.prisma.simulationSubmission
        .findFirst?.({
          where: {
            userId: record.userId,
            problemId: record.simulationProblemId,
            status: "ACCEPTED",
          },
          select: { id: true },
        })
        .catch(() => null)) ?? null;

      const created = await this.deps.prisma.simulationSubmission.create({
        data: {
          problemId: record.simulationProblemId,
          userId: record.userId,
          language: record.language,
          code: record.sourceCode,
          status: result.verdict,
          passedCount: result.passedTests,
          totalCount: result.totalTests,
          runtimeMs: result.executionTimeMs,
        },
      });

      if (result.verdict === "ACCEPTED" && !alreadySolved && this.deps.prisma.simulationProblem) {
        const simProblem = await this.deps.prisma.simulationProblem
          .findUnique({
            where: { id: record.simulationProblemId },
            select: { code: true, difficulty: true },
          })
          .catch(() => null);
        const user = (await this.deps.prisma.user
          ?.findUnique({
            where: { id: record.userId },
            select: { displayName: true, name: true },
          })
          .catch(() => null)) ?? null;
        if (simProblem) {
          const ptsMap: Record<string, number> = {
            ROOKIE: 10,
            CORE: 20,
            ELITE: 35,
            APEX: 50,
            QUANTUM: 75,
            MINDBEND: 100,
          };
          const tierMap: Record<string, string> = {
            ROOKIE: "rookieSolved",
            CORE: "coreSolved",
            ELITE: "eliteSolved",
            APEX: "apexSolved",
            QUANTUM: "quantumSolved",
            MINDBEND: "mindbendSolved",
          };
          const diffKey = simProblem.difficulty ?? "CORE";
          const pts = ptsMap[diffKey] ?? 20;
          const tierField = tierMap[diffKey];
          const displayName = user?.displayName || user?.name || "Coder";
          await this.deps.prisma.simulationUserStat
            ?.upsert({
              where: { userId: record.userId },
              update: {
                displayName,
                solvedCount: { increment: 1 },
                totalScore: { increment: pts },
                ...(tierField ? { [tierField]: { increment: 1 } } : {}),
              },
              create: {
                userId: record.userId,
                displayName,
                solvedCount: 1,
                totalScore: pts,
                ...(tierField ? { [tierField]: 1 } : {}),
              },
            })
            .catch(() => undefined);
        }
      }
      return created.id;
    }

    return undefined;
  }

  private async isCancelledInRedis(executionId: string): Promise<boolean> {
    const val = await this.deps.redis
      .get(`${AAEI_EXECUTION_CANCEL_KEY_PREFIX}:${executionId}`)
      .catch(() => null);
    return val !== null;
  }

  private async markCancelled(
    executionId: string,
    reason: CancellationReason,
  ): Promise<void> {
    await this.deps.prisma.execution.updateMany({
      where: {
        id: executionId,
        status: { notIn: ["COMPLETED", "CANCELLED"] },
      },
      data: {
        status: "CANCELLED",
        phase: "CANCELLED",
        cancellationReason: reason,
        cancelledAt: new Date(),
      },
    });
    await this.emitPhase(
      executionId,
      999,
      "CANCELLED",
      `Cancelled (${reason}).`,
    );
  }

  private async releaseUserActiveJob(
    userId: string,
    executionId: string,
  ): Promise<void> {
    await this.deps.redis
      .srem(`${AAEI_USER_ACTIVE_JOBS_PREFIX}:${userId}`, executionId)
      .catch(() => undefined);
  }

  private async emitPhase(
    executionId: string,
    sequence: number,
    phase: ExecutionPhase,
    message: string,
    extras: Partial<ExecutionStatusEvent> = {},
  ): Promise<void> {
    const event: ExecutionStatusEvent = {
      protocolVersion: EXECUTION_PROTOCOL_VERSION,
      eventId: randomUUID(),
      executionId,
      sequence,
      timestamp: new Date().toISOString(),
      phase,
      durableStatus: mapPhaseToDurableStatus(phase),
      message,
      ...extras,
    };
    await this.deps.redis
      .publish(getExecutionEventsChannel(executionId), JSON.stringify(event))
      .catch(() => undefined);
  }
}
