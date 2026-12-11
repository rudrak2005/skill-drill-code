import { createHash, randomUUID } from "node:crypto";

import {
  BadRequestException,
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import {
  EXECUTION_PROTOCOL_VERSION,
  isExecutionPhase,
  sanitizeCompileOutput,
  sanitizePublicTestCaseSummary,
  sanitizeStderrOutput,
  toVerdictShortCode,
  validateCancellationRequest,
  validateIdempotencyKey,
  validateRunExecutionRequest,
  validateSubmitExecutionRequest,
  type AcceptedExecutionEnqueueResponse,
  type CancelExecutionResponse,
  type DurableJobStatus,
  type ExecutionLanguage,
  type ExecutionMode,
  type ExecutionPhase,
  type ExecutionProtocolError,
  type ExecutionStatusEvent,
  type ExecutionVerdict,
  type PublicExecutionResult,
  type PublicExecutionStatusResponse,
  type RawTestCaseVerdictInput,
} from "@algoarenaai/execution-protocol";

import {
  EXECUTION_DISPATCH_PORT,
  type ExecutionDispatchPort,
  type ExecutionEventSubscription,
} from "./execution-dispatch.port.js";
import { ExecutionMetricsService } from "./execution-metrics.service.js";
import { RunResultCacheService } from "./run-result-cache.service.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface StoredExecutionRow {
  id: string;
  userId: string;
  problemId: string | null;
  problemVersionId: string | null;
  simulationProblemId: string | null;
  problemSlug: string | null;
  contestSlug: string | null;
  mode: string;
  language: string;
  status: string;
  phase: string;
  idempotencyKey: string;
  requestHash: string;
  attempts: number;
  maxAttempts: number;
  result: unknown;
  errorMessage: string | null;
  createdAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
}

@Injectable()
export class ExecutionApiService {
  private readonly prisma = getPrismaClient();

  constructor(
    @Inject(EXECUTION_DISPATCH_PORT)
    private readonly dispatchPort: ExecutionDispatchPort,
    @Optional()
    @Inject(ExecutionMetricsService)
    private readonly metrics?: ExecutionMetricsService,
    @Optional()
    @Inject(RunResultCacheService)
    private readonly runCache?: RunResultCacheService,
  ) {}

  async run(
    userId: string,
    rawBody: unknown,
    rawIdempotencyKey?: string,
  ): Promise<AcceptedExecutionEnqueueResponse> {
    const validated = validateRunExecutionRequest(rawBody);
    if (!validated.ok) {
      this.throwProtocolValidationError(validated.error);
    }

    const req = validated.value;
    let idempotencyKey: string;
    if (rawIdempotencyKey !== undefined && rawIdempotencyKey.trim() !== "") {
      const keyResult = validateIdempotencyKey(rawIdempotencyKey);
      if (!keyResult.ok) {
        this.throwProtocolValidationError(keyResult.error);
      }
      idempotencyKey = keyResult.value;
    } else {
      idempotencyKey = `run-${randomUUID()}`;
    }

    const requestHash = this.hashPayload({
      mode: req.mode,
      problemSlug: req.problemSlug ?? null,
      language: req.language,
      sourceCode: req.sourceCode,
      stdin: req.stdin,
    });

    const existing = await this.findByIdempotencyKey(userId, idempotencyKey);
    if (existing) {
      return this.handleExistingEnqueue(existing, requestHash);
    }

    if (this.runCache) {
      const cached = await this.runCache.getCachedRun({
        mode: req.mode,
        language: req.language,
        problemSlug: req.problemSlug ?? null,
        sourceCode: req.sourceCode,
        stdin: req.stdin,
      });
      if (cached) {
        const cachedExecutionId = randomUUID();
        const cachedResult: PublicExecutionResult = {
          ...cached.result,
          executionId: cachedExecutionId,
          mode: req.mode,
          completedAt: cached.cachedAt,
        };
        await this.runCache.storeCachedStatus(cachedExecutionId, userId, {
          cachedAt: cached.cachedAt,
          result: cachedResult,
        });
        return {
          executionId: cachedExecutionId,
          jobId: cachedExecutionId,
          problemSlug: req.problemSlug ?? undefined,
          mode: req.mode,
          language: req.language,
          status: "COMPLETED",
          phase: "COMPLETED",
          statusUrl: `/api/v1/executions/${cachedExecutionId}`,
          eventsUrl: `/api/v1/executions/${cachedExecutionId}/events`,
          cancelUrl: `/api/v1/executions/${cachedExecutionId}/cancel`,
          idempotentReplay: false,
          createdAt: cached.cachedAt,
          cacheHit: true,
          result: cachedResult,
        } as AcceptedExecutionEnqueueResponse & {
          cacheHit: boolean;
          result: PublicExecutionResult;
        };
      }
    }

    const target = await this.resolveOptionalRunTarget(
      req.mode,
      req.problemSlug,
    );

    const executionId = randomUUID();
    const row = (await this.createExecutionRecord({
      id: executionId,
      userId,
      problemId: target.problemId,
      problemVersionId: target.problemVersionId,
      simulationProblemId: target.simulationProblemId,
      problemSlug: target.problemSlug ?? req.problemSlug ?? null,
      contestSlug: null,
      mode: req.mode,
      language: req.language,
      sourceCode: req.sourceCode,
      stdin: req.stdin,
      idempotencyKey,
      requestHash,
    })) as StoredExecutionRow | { replayed: StoredExecutionRow };

    if ("replayed" in row) {
      return this.handleExistingEnqueue(row.replayed, requestHash);
    }

    const startedAt = performance.now();
    await this.enqueueWithRecovery(row);
    this.metrics?.recordEnqueued(req.mode, req.language);
    this.metrics?.observeEnqueueLatencyMs(performance.now() - startedAt);
    await this.publishPhaseEvent(row, 1, "Execution queued.");

    return this.toAcceptedResponse(row, false);
  }

  async submit(
    userId: string,
    rawBody: unknown,
    rawIdempotencyKey?: string,
  ): Promise<AcceptedExecutionEnqueueResponse> {
    const validated = validateSubmitExecutionRequest(rawBody);
    if (!validated.ok) {
      this.throwProtocolValidationError(validated.error);
    }

    const keyCheck = validateIdempotencyKey(rawIdempotencyKey);
    if (!keyCheck.ok) {
      this.throwProtocolValidationError(keyCheck.error);
    }

    const req = validated.value;
    const idempotencyKey = keyCheck.value;
    const requestHash = this.hashPayload({
      mode: req.mode,
      problemSlug: req.problemSlug,
      contestSlug: req.contestSlug ?? null,
      language: req.language,
      sourceCode: req.sourceCode,
    });

    const existing = await this.findByIdempotencyKey(userId, idempotencyKey);
    if (existing) {
      return this.handleExistingEnqueue(existing, requestHash);
    }

    const target = await this.resolveSubmitTarget(
      userId,
      req.mode,
      req.problemSlug,
      req.contestSlug,
    );

    const executionId = randomUUID();
    const created = (await this.createExecutionRecord({
      id: executionId,
      userId,
      problemId: target.problemId,
      problemVersionId: target.problemVersionId,
      simulationProblemId: target.simulationProblemId,
      problemSlug: target.problemSlug,
      contestSlug: target.contestSlug,
      mode: req.mode,
      language: req.language,
      sourceCode: req.sourceCode,
      stdin: "",
      idempotencyKey,
      requestHash,
    })) as StoredExecutionRow | { replayed: StoredExecutionRow };

    if ("replayed" in created) {
      return this.handleExistingEnqueue(created.replayed, requestHash);
    }

    const startedAt = performance.now();
    await this.enqueueWithRecovery(created);
    this.metrics?.recordEnqueued(req.mode, req.language);
    this.metrics?.observeEnqueueLatencyMs(performance.now() - startedAt);
    await this.publishPhaseEvent(created, 1, "Submission queued for evaluation.");

    return this.toAcceptedResponse(created, false);
  }

  async getStatus(
    executionId: string,
    userId: string,
  ): Promise<PublicExecutionStatusResponse> {
    this.assertValidUuid(executionId, "executionId");

    if (this.runCache) {
      const cached = await this.runCache.getCachedStatus(executionId, userId);
      if (cached) {
        return {
          executionId,
          jobId: executionId,
          problemSlug: undefined,
          mode: cached.result.mode,
          language: "PYTHON",
          status: "COMPLETED",
          phase: "COMPLETED",
          attempts: 1,
          maxAttempts: 1,
          result: cached.result,
          errorMessage: null,
          createdAt: cached.cachedAt,
          startedAt: cached.cachedAt,
          completedAt: cached.cachedAt,
          cancelledAt: null,
          eventsUrl: `/api/v1/executions/${executionId}/events`,
          cancelUrl: `/api/v1/executions/${executionId}/cancel`,
          idempotentReplay: false,
        };
      }
    }

    const row = (await this.prisma.execution.findFirst({
      where: {
        id: executionId,
        userId,
      },
    })) as StoredExecutionRow | null;

    if (!row) {
      throw new NotFoundException("Execution not found.");
    }

    return this.toStatusResponse(row, false);
  }

  async getSubmission(submissionId: string, userId: string) {
    this.assertValidUuid(submissionId, "submissionId");

    const submission = await this.prisma.problemSubmission.findFirst({
      where: {
        id: submissionId,
        userId,
      },
      include: {
        problem: {
          select: {
            slug: true,
            publishedVersion: {
              select: {
                title: true,
                difficulty: true,
              },
            },
          },
        },
        execution: {
          select: {
            id: true,
            compileTimeMs: true,
            executionTimeMs: true,
            memoryUsedKb: true,
            result: true,
          },
        },
      },
    });

    if (!submission) {
      throw new NotFoundException("Submission not found.");
    }

    const sanitizedResult = submission.execution?.result
      ? this.sanitizeStoredResult(
          submission.execution.id,
          "SUBMISSION",
          submission.execution.result,
          submission.createdAt,
        )
      : null;

    return {
      submissionId: submission.id,
      executionId: submission.execution?.id ?? null,
      problemSlug: submission.problem.slug,
      problemTitle: submission.problem.publishedVersion?.title ?? null,
      difficulty: submission.problem.publishedVersion?.difficulty ?? null,
      language: submission.language,
      verdict: submission.verdict,
      shortVerdict: toVerdictShortCode(submission.verdict as ExecutionVerdict),
      passedTests: submission.passedTestCases,
      totalTests: submission.totalTestCases,
      executionTimeMs: submission.executionTimeMs,
      memoryUsedKb: submission.memoryKb,
      compileTimeMs: submission.execution?.compileTimeMs ?? null,
      testCases: sanitizedResult?.testCases ?? [],
      compileOutput: sanitizedResult?.compileOutput ?? "",
      stderr: sanitizedResult?.stderr ?? "",
      createdAt: submission.createdAt.toISOString(),
    };
  }

  async cancel(
    executionId: string,
    userId: string,
    rawBody: unknown,
  ): Promise<CancelExecutionResponse> {
    this.assertValidUuid(executionId, "executionId");

    const row = (await this.prisma.execution.findFirst({
      where: {
        id: executionId,
        userId,
      },
    })) as StoredExecutionRow | null;

    if (!row) {
      throw new NotFoundException("Execution not found.");
    }

    const currentPhase: ExecutionPhase = isExecutionPhase(row.phase)
      ? row.phase
      : (row.status as ExecutionPhase);

    const check = validateCancellationRequest(rawBody, currentPhase);
    if (!check.ok) {
      throw new ConflictException({
        code: check.error.code,
        message: check.error.message,
      });
    }

    const cancelledAt = new Date();
    const updatedCount = await this.prisma.execution.updateMany({
      where: {
        id: row.id,
        userId,
        status: { in: ["QUEUED", "PROCESSING"] },
      },
      data: {
        status: "CANCELLED",
        phase: "CANCELLED",
        cancellationReason: check.value.reason,
        cancelledAt,
      },
    });

    if (updatedCount.count === 0) {
      throw new ConflictException({
        code: "EXECUTION_NOT_CANCELLABLE",
        message: "Execution reached a terminal state before cancellation could be applied.",
      });
    }

    const removedFromQueue = await this.dispatchPort.cancel(
      row.id,
      check.value.reason,
    );
    this.metrics?.recordCancelled();

    const cancelEvent: ExecutionStatusEvent = {
      protocolVersion: EXECUTION_PROTOCOL_VERSION,
      eventId: randomUUID(),
      executionId: row.id,
      sequence: 999,
      timestamp: cancelledAt.toISOString(),
      phase: "CANCELLED",
      durableStatus: "CANCELLED",
      message: `Cancelled (${check.value.reason}).`,
    };
    await this.dispatchPort.publishEvent(cancelEvent);

    return {
      executionId: row.id,
      previousPhase: currentPhase,
      resultingPhase: "CANCELLED",
      status: "CANCELLED",
      reason: check.value.reason,
      effectiveImmediately: row.status === "QUEUED" || removedFromQueue,
      cancelledAt: cancelledAt.toISOString(),
    };
  }

  async openEventStream(
    executionId: string,
    userId: string,
  ): Promise<{
    initialEvent: ExecutionStatusEvent;
    isTerminal: boolean;
    subscribe: (
      onEvent: (event: ExecutionStatusEvent) => void,
    ) => Promise<ExecutionEventSubscription>;
  }> {
    const status = await this.getStatus(executionId, userId);

    const initialEvent: ExecutionStatusEvent = {
      protocolVersion: EXECUTION_PROTOCOL_VERSION,
      eventId: `snapshot-${executionId}-${status.phase.toLowerCase()}`,
      executionId: status.executionId,
      sequence: 0,
      timestamp: new Date().toISOString(),
      phase: status.phase,
      durableStatus: status.status,
      verdict: status.result?.verdict,
      shortVerdict: status.result?.shortVerdict,
      executionTimeMs: status.result?.executionTimeMs,
      memoryUsedKb: status.result?.memoryUsedKb,
      compileTimeMs: status.result?.compileTimeMs,
      completedTests: status.result?.passedTests,
      totalTests: status.result?.totalTests,
      submissionId: status.result?.submissionId,
    };

    const isTerminal =
      status.status === "COMPLETED" ||
      status.status === "FAILED" ||
      status.status === "CANCELLED";

    return {
      initialEvent,
      isTerminal,
      subscribe: (onEvent) =>
        this.dispatchPort.subscribeEvents(executionId, onEvent),
    };
  }

  async getHealth() {
    return this.dispatchPort.getHealth();
  }

  private async resolveOptionalRunTarget(
    mode: ExecutionMode,
    problemSlug?: string,
  ): Promise<{
    problemId: string | null;
    problemVersionId: string | null;
    simulationProblemId: string | null;
    problemSlug: string | null;
  }> {
    if (!problemSlug) {
      return {
        problemId: null,
        problemVersionId: null,
        simulationProblemId: null,
        problemSlug: null,
      };
    }

    if (mode === "SIMULATION_RUN") {
      const simProblem = await this.prisma.simulationProblem.findFirst({
        where: {
          isPublished: true,
          OR: [
            { slug: problemSlug },
            { code: problemSlug.toUpperCase() },
          ],
        },
        select: { id: true, slug: true },
      });
      if (!simProblem) {
        throw new NotFoundException({
          code: "PROBLEM_NOT_FOUND",
          message: "Simulation problem not found.",
        });
      }
      return {
        problemId: null,
        problemVersionId: null,
        simulationProblemId: simProblem.id,
        problemSlug: simProblem.slug,
      };
    }

    const problem = await this.prisma.problem.findFirst({
      where: {
        slug: problemSlug,
        status: "PUBLISHED",
        visibility: "PUBLIC",
        publishedVersionId: { not: null },
      },
      select: {
        id: true,
        slug: true,
        publishedVersion: { select: { id: true } },
      },
    });
    if (!problem?.publishedVersion) {
      throw new NotFoundException({
        code: "PROBLEM_NOT_FOUND",
        message: "Problem not found.",
      });
    }
    return {
      problemId: problem.id,
      problemVersionId: problem.publishedVersion.id,
      simulationProblemId: null,
      problemSlug: problem.slug,
    };
  }

  private async resolveSubmitTarget(
    userId: string,
    mode: ExecutionMode,
    problemSlug: string,
    contestSlug?: string,
  ): Promise<{
    problemId: string | null;
    problemVersionId: string | null;
    simulationProblemId: string | null;
    problemSlug: string;
    contestSlug: string | null;
  }> {
    if (mode === "SIMULATION_SUBMISSION") {
      const simProblem = await this.prisma.simulationProblem.findFirst({
        where: {
          isPublished: true,
          OR: [
            { slug: problemSlug },
            { code: problemSlug.toUpperCase() },
          ],
        },
        select: { id: true, slug: true },
      });
      if (!simProblem) {
        throw new NotFoundException({
          code: "PROBLEM_NOT_FOUND",
          message: "Simulation problem not found.",
        });
      }
      return {
        problemId: null,
        problemVersionId: null,
        simulationProblemId: simProblem.id,
        problemSlug: simProblem.slug,
        contestSlug: null,
      };
    }

    const problem = await this.prisma.problem.findFirst({
      where: {
        slug: problemSlug,
        status: "PUBLISHED",
        visibility: "PUBLIC",
        publishedVersionId: { not: null },
      },
      select: {
        id: true,
        slug: true,
        publishedVersion: { select: { id: true } },
      },
    });

    if (!problem?.publishedVersion) {
      throw new NotFoundException({
        code: "PROBLEM_NOT_FOUND",
        message: "Problem not found.",
      });
    }

    if (mode === "CONTEST_SUBMISSION") {
      if (!contestSlug) {
        throw new BadRequestException({
          code: "INVALID_REQUEST",
          message: "contestSlug is required for contest submissions.",
        });
      }

      const contest = await this.prisma.contest.findFirst({
        where: {
          slug: contestSlug,
          status: "PUBLISHED",
        },
        select: {
          id: true,
          slug: true,
          startsAt: true,
          endsAt: true,
        },
      });
      if (!contest) {
        throw new NotFoundException({
          code: "CONTEST_INACTIVE",
          message: "Contest not found.",
        });
      }

      const now = new Date();
      if (now < contest.startsAt || now >= contest.endsAt) {
        throw new BadRequestException({
          code: "CONTEST_INACTIVE",
          message: "Contest submissions are accepted only during the active contest window.",
        });
      }

      const registration = await this.prisma.contestRegistration.findUnique({
        where: {
          contestId_userId: { contestId: contest.id, userId },
        },
        select: { id: true },
      });
      if (!registration) {
        throw new ConflictException({
          code: "CONTEST_INACTIVE",
          message: "Register for this contest before submitting solutions.",
        });
      }
    }

    return {
      problemId: problem.id,
      problemVersionId: problem.publishedVersion.id,
      simulationProblemId: null,
      problemSlug: problem.slug,
      contestSlug: contestSlug ?? null,
    };
  }

  private async findByIdempotencyKey(
    userId: string,
    idempotencyKey: string,
  ): Promise<StoredExecutionRow | null> {
    return (await this.prisma.execution.findFirst({
      where: { userId, idempotencyKey },
    })) as StoredExecutionRow | null;
  }

  private async createExecutionRecord(input: {
    id: string;
    userId: string;
    problemId: string | null;
    problemVersionId: string | null;
    simulationProblemId: string | null;
    problemSlug: string | null;
    contestSlug: string | null;
    mode: ExecutionMode;
    language: ExecutionLanguage;
    sourceCode: string;
    stdin: string;
    idempotencyKey: string;
    requestHash: string;
  }): Promise<StoredExecutionRow | { replayed: StoredExecutionRow }> {
    try {
      const created = await this.prisma.execution.create({
        data: {
          id: input.id,
          userId: input.userId,
          problemId: input.problemId,
          problemVersionId: input.problemVersionId,
          simulationProblemId: input.simulationProblemId,
          problemSlug: input.problemSlug,
          contestSlug: input.contestSlug,
          mode: input.mode,
          language: input.language,
          status: "QUEUED",
          phase: "QUEUED",
          sourceCode: input.sourceCode,
          stdin: input.stdin,
          idempotencyKey: input.idempotencyKey,
          requestHash: input.requestHash,
          queueJobId: input.id,
          maxAttempts: 3,
        },
      });
      return created as StoredExecutionRow;
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        const raced = await this.findByIdempotencyKey(
          input.userId,
          input.idempotencyKey,
        );
        if (raced) {
          return { replayed: raced };
        }
      }
      throw error;
    }
  }

  private async enqueueWithRecovery(row: StoredExecutionRow): Promise<void> {
    const mode = row.mode as ExecutionMode;
    try {
      await this.dispatchPort.enqueue({
        executionId: row.id,
        userId: row.userId,
        mode,
        language: row.language as ExecutionLanguage,
      });
    } catch (error) {
      const isCapacityOrQuota =
        error instanceof HttpException &&
        (error.getStatus() === 429 || error.getStatus() === 503);

      await this.prisma.execution.update({
        where: { id: row.id },
        data: {
          status: "FAILED",
          phase: "FAILED",
          failureCategory: isCapacityOrQuota
            ? "CAPACITY_ERROR"
            : "RUNNER_COMMUNICATION_ERROR",
          errorMessage: isCapacityOrQuota
            ? "Execution rejected by queue admission control."
            : "Execution queue is temporarily unavailable.",
          completedAt: new Date(),
        },
      });
      if (error instanceof HttpException) {
        throw error;
      }
      throw new ServiceUnavailableException({
        code: "DEPENDENCY_UNAVAILABLE",
        message: "Could not enqueue execution job.",
        retryAfterSeconds: 10,
      });
    }
  }

  private async handleExistingEnqueue(
    row: StoredExecutionRow,
    requestHash: string,
  ): Promise<AcceptedExecutionEnqueueResponse> {
    if (row.requestHash !== requestHash) {
      throw new ConflictException({
        code: "IDEMPOTENCY_CONFLICT",
        message: "This Idempotency-Key was already used with a different execution payload.",
      });
    }

    if (row.status === "QUEUED") {
      await this.enqueueWithRecovery(row);
      return this.toAcceptedResponse(row, true);
    }

    if (row.status === "FAILED" && row.attempts === 0) {
      const reopened = (await this.prisma.execution.update({
        where: { id: row.id },
        data: {
          status: "QUEUED",
          phase: "QUEUED",
          failureCategory: null,
          errorMessage: null,
          completedAt: null,
        },
      })) as StoredExecutionRow;
      await this.enqueueWithRecovery(reopened);
      return this.toAcceptedResponse(reopened, true);
    }

    return this.toAcceptedResponse(row, true);
  }

  private async publishPhaseEvent(
    row: StoredExecutionRow,
    sequence: number,
    message: string,
  ): Promise<void> {
    const phase = isExecutionPhase(row.phase) ? row.phase : "QUEUED";
    await this.dispatchPort.publishEvent({
      protocolVersion: EXECUTION_PROTOCOL_VERSION,
      eventId: randomUUID(),
      executionId: row.id,
      sequence,
      timestamp: new Date().toISOString(),
      phase,
      durableStatus: row.status as DurableJobStatus,
      message,
    });
  }

  private toAcceptedResponse(
    row: StoredExecutionRow,
    replay: boolean,
  ): AcceptedExecutionEnqueueResponse {
    const phase: ExecutionPhase = isExecutionPhase(row.phase)
      ? row.phase
      : (row.status as ExecutionPhase);

    return {
      executionId: row.id,
      jobId: row.id,
      problemSlug: row.problemSlug ?? undefined,
      mode: row.mode as ExecutionMode,
      language: row.language as ExecutionLanguage,
      status: row.status as DurableJobStatus,
      phase,
      statusUrl: `/api/v1/executions/${row.id}`,
      eventsUrl: `/api/v1/executions/${row.id}/events`,
      cancelUrl: `/api/v1/executions/${row.id}/cancel`,
      idempotentReplay: replay,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private toStatusResponse(
    row: StoredExecutionRow,
    replay: boolean,
  ): PublicExecutionStatusResponse {
    const phase: ExecutionPhase = isExecutionPhase(row.phase)
      ? row.phase
      : (row.status as ExecutionPhase);

    return {
      executionId: row.id,
      jobId: row.id,
      problemSlug: row.problemSlug ?? undefined,
      mode: row.mode as ExecutionMode,
      language: row.language as ExecutionLanguage,
      status: row.status as DurableJobStatus,
      phase,
      attempts: row.attempts,
      maxAttempts: row.maxAttempts,
      result:
        row.status === "COMPLETED" && row.result
          ? this.sanitizeStoredResult(
              row.id,
              row.mode as ExecutionMode,
              row.result,
              row.completedAt ?? new Date(),
            )
          : null,
      errorMessage: row.status === "FAILED" ? row.errorMessage : null,
      createdAt: row.createdAt.toISOString(),
      startedAt: row.startedAt ? row.startedAt.toISOString() : null,
      completedAt: row.completedAt ? row.completedAt.toISOString() : null,
      cancelledAt: row.cancelledAt ? row.cancelledAt.toISOString() : null,
      eventsUrl: `/api/v1/executions/${row.id}/events`,
      cancelUrl: `/api/v1/executions/${row.id}/cancel`,
      idempotentReplay: replay,
    };
  }

  private sanitizeStoredResult(
    executionId: string,
    mode: ExecutionMode,
    raw: unknown,
    completedAt: Date,
  ): PublicExecutionResult | null {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return null;
    }

    const r = raw as Record<string, unknown>;
    const verdict = (typeof r.verdict === "string"
      ? r.verdict
      : "ACCEPTED") as ExecutionVerdict;

    const rawCases = Array.isArray(r.testCases)
      ? (r.testCases as RawTestCaseVerdictInput[])
      : [];

    return {
      executionId,
      mode,
      status: "COMPLETED",
      verdict,
      shortVerdict: toVerdictShortCode(verdict),
      passedTests: typeof r.passedTests === "number" ? r.passedTests : 0,
      totalTests: typeof r.totalTests === "number" ? r.totalTests : rawCases.length,
      score: typeof r.score === "number" ? r.score : 0,
      maxScore: typeof r.maxScore === "number" ? r.maxScore : 0,
      executionTimeMs:
        typeof r.executionTimeMs === "number" ? r.executionTimeMs : 0,
      compileTimeMs: typeof r.compileTimeMs === "number" ? r.compileTimeMs : 0,
      memoryUsedKb:
        typeof r.memoryUsedKb === "number" ? r.memoryUsedKb : null,
      stdout: typeof r.stdout === "string" ? r.stdout : "",
      stderr: sanitizeStderrOutput(
        typeof r.stderr === "string" ? r.stderr : "",
      ),
      compileOutput: sanitizeCompileOutput(
        typeof r.compileOutput === "string" ? r.compileOutput : "",
      ),
      testCases: rawCases.map((tc) => sanitizePublicTestCaseSummary(tc)),
      submissionId:
        typeof r.submissionId === "string" ? r.submissionId : undefined,
      completedAt:
        typeof r.completedAt === "string"
          ? r.completedAt
          : completedAt.toISOString(),
    };
  }

  private hashPayload(payload: unknown): string {
    return createHash("sha256")
      .update(JSON.stringify(payload))
      .digest("hex");
  }

  private assertValidUuid(value: string, fieldName: string): void {
    if (!UUID_REGEX.test(value)) {
      throw new BadRequestException({
        code: "INVALID_REQUEST",
        message: `${fieldName} must be a valid UUID.`,
      });
    }
  }

  private throwProtocolValidationError(error: ExecutionProtocolError): never {
    if (error.code === "PAYLOAD_TOO_LARGE") {
      throw new PayloadTooLargeException({
        code: error.code,
        message: error.message,
      });
    }
    throw new BadRequestException({
      code: error.code,
      message: error.message,
    });
  }

  private isUniqueConstraintError(error: unknown): boolean {
    return (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    );
  }
}
