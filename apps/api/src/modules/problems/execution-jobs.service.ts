import { createHash, randomUUID } from "node:crypto";

import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";

import { getPrismaClient } from "@algoarenaai/database";

import {
  SUPPORTED_CODE_LANGUAGES,
  type SupportedCodeLanguage,
} from "./dto/execute-problem-code.dto.js";

import { ExecutionQueueService } from "./execution-queue.service.js";

type ExecutionJobKind = "RUN" | "SUBMIT";

export type CreateExecutionJobBody = {
  kind?: unknown;
  language?: unknown;
  sourceCode?: unknown;
  stdin?: unknown;
};

type PublicJobRecord = {
  id: string;
  kind: string;
  status: string;
  language: string;
  attempts: number;
  maxAttempts: number;
  result: unknown;
  errorMessage: string | null;
  createdAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
  problem: {
    slug: string;
  };
};

@Injectable()
export class ExecutionJobsService {
  private readonly prisma = getPrismaClient();

 constructor(
  @Inject(ExecutionQueueService)
  private readonly executionQueueService: ExecutionQueueService,
) {}

  async enqueue(
    slug: string,
    userId: string,
    body: CreateExecutionJobBody,
    rawIdempotencyKey?: string,
  ) {
    const normalized = this.validateRequest(slug, body);
    const idempotencyKey =
      this.validateIdempotencyKey(rawIdempotencyKey);

    const requestHash = createHash("sha256")
      .update(
        JSON.stringify({
          slug: normalized.slug,
          kind: normalized.kind,
          language: normalized.language,
          sourceCode: normalized.sourceCode,
          stdin: normalized.stdin,
        }),
      )
      .digest("hex");

    const existing = await this.findByIdempotencyKey(
      userId,
      idempotencyKey,
    );

    if (existing) {
      return this.handleExistingJob(existing, requestHash);
    }

    const problem = await this.prisma.problem.findFirst({
      where: {
        slug: normalized.slug,
        status: "PUBLISHED",
        visibility: "PUBLIC",
        publishedVersionId: { not: null },
      },
      select: {
        id: true,
        slug: true,
        publishedVersion: {
          select: {
            id: true,
          },
        },
      },
    });

    if (!problem?.publishedVersion) {
      throw new NotFoundException("Problem not found.");
    }

    const executionJobId = randomUUID();

    let job: PublicJobRecord;

    try {
      job = (await this.prisma.executionJob.create({
        data: {
          id: executionJobId,
          userId,
          problemId: problem.id,
          problemVersionId: problem.publishedVersion.id,
          kind: normalized.kind,
          status: "QUEUED",
          language: normalized.language,
          sourceCode: normalized.sourceCode,
          stdin: normalized.stdin,
          idempotencyKey,
          requestHash,
          queueJobId: executionJobId,
          maxAttempts: 3,
        },
        include: {
          problem: {
            select: {
              slug: true,
            },
          },
        },
      })) as PublicJobRecord;
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        const racedJob = await this.findByIdempotencyKey(
          userId,
          idempotencyKey,
        );

        if (racedJob) {
          return this.handleExistingJob(racedJob, requestHash);
        }
      }

      throw error;
    }

    try {
      await this.executionQueueService.enqueue(job.id);
    } catch (error) {
      await this.prisma.executionJob.update({
        where: { id: job.id },
        data: {
          status: "FAILED",
          errorMessage: "Execution queue is temporarily unavailable.",
          completedAt: new Date(),
        },
      });

      if (error instanceof ServiceUnavailableException) {
        throw error;
      }

      throw new ServiceUnavailableException(
        "Could not queue this execution.",
      );
    }

    return this.toPublicJob(job, false);
  }

  async getStatus(jobId: string, userId: string) {
    const job = (await this.prisma.executionJob.findFirst({
      where: {
        id: jobId,
        userId,
      },
      include: {
        problem: {
          select: {
            slug: true,
          },
        },
      },
    })) as PublicJobRecord | null;

    if (!job) {
      throw new NotFoundException("Execution job not found.");
    }

    return this.toPublicJob(job, false);
  }

  private async findByIdempotencyKey(
    userId: string,
    idempotencyKey: string,
  ) {
    return this.prisma.executionJob.findFirst({
      where: {
        userId,
        idempotencyKey,
      },
      include: {
        problem: {
          select: {
            slug: true,
          },
        },
      },
    });
  }

  private async handleExistingJob(
    job: PublicJobRecord & {
      idempotencyKey?: string;
      requestHash?: string;
    },
    requestHash: string,
  ) {
    if (job.requestHash !== requestHash) {
      throw new ConflictException(
        "This idempotency key was already used with a different request.",
      );
    }

    if (job.status === "QUEUED") {
      // Re-adding the same BullMQ job ID is safe and helps recover
      // from a crash between database persistence and enqueueing.
      try {
        await this.executionQueueService.enqueue(job.id);
      } catch {
        await this.prisma.executionJob.updateMany({
          where: {
            id: job.id,
            status: "QUEUED",
            attempts: 0,
          },
          data: {
            status: "FAILED",
            errorMessage: "Execution queue is temporarily unavailable.",
            completedAt: new Date(),
          },
        });

        throw new ServiceUnavailableException(
          "Execution queue is temporarily unavailable.",
        );
      }
    } else if (job.status === "FAILED" && job.attempts === 0) {
      // This means queue delivery failed before a worker attempt.
      // A later retry with the same key can safely try enqueueing again.
      const reopened = await this.prisma.executionJob.update({
        where: { id: job.id },
        data: {
          status: "QUEUED",
          errorMessage: null,
          completedAt: null,
        },
        include: {
          problem: {
            select: {
              slug: true,
            },
          },
        },
      });

      try {
        await this.executionQueueService.enqueue(job.id);
      } catch {
        await this.prisma.executionJob.update({
          where: { id: job.id },
          data: {
            status: "FAILED",
            errorMessage: "Execution queue is temporarily unavailable.",
            completedAt: new Date(),
          },
        });

        throw new ServiceUnavailableException(
          "Execution queue is temporarily unavailable.",
        );
      }

      return this.toPublicJob(reopened as PublicJobRecord, true);
    }

    return this.toPublicJob(job, true);
  }

  private validateRequest(
    slug: string,
    body: CreateExecutionJobBody,
  ) {
    const normalizedSlug =
      typeof slug === "string" ? slug.trim().toLowerCase() : "";

    if (
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalizedSlug) ||
      normalizedSlug.length > 160
    ) {
      throw new NotFoundException("Problem not found.");
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      throw new BadRequestException("Invalid execution request.");
    }

    if (body.kind !== "RUN" && body.kind !== "SUBMIT") {
      throw new BadRequestException(
        "kind must be RUN or SUBMIT.",
      );
    }

    if (
      typeof body.language !== "string" ||
      !SUPPORTED_CODE_LANGUAGES.includes(
        body.language as SupportedCodeLanguage,
      )
    ) {
      throw new BadRequestException(
        "Choose a supported programming language.",
      );
    }

    if (
      typeof body.sourceCode !== "string" ||
      !body.sourceCode.trim() ||
      body.sourceCode.length > 50_000
    ) {
      throw new BadRequestException(
        "Source code must contain 1-50000 characters.",
      );
    }

    const rawStdin = body.stdin ?? "";

    if (
      typeof rawStdin !== "string" ||
      rawStdin.length > 20_000
    ) {
      throw new BadRequestException(
        "Input must not exceed 20000 characters.",
      );
    }

    const kind = body.kind as ExecutionJobKind;

    return {
      slug: normalizedSlug,
      kind,
      language: body.language as SupportedCodeLanguage,
      sourceCode: body.sourceCode,
      // Submit uses the problem test cases, not custom stdin.
      stdin: kind === "RUN" ? rawStdin : "",
    };
  }

  private validateIdempotencyKey(rawKey?: string): string {
    const key = rawKey?.trim();

    if (!key || !/^[A-Za-z0-9._:-]{8,100}$/.test(key)) {
      throw new BadRequestException(
        "A valid Idempotency-Key header with 8-100 safe characters is required.",
      );
    }

    return key;
  }

  private toPublicJob(job: PublicJobRecord, replay: boolean) {
    return {
      jobId: job.id,
      problemSlug: job.problem.slug,
      kind: job.kind,
      language: job.language,
      status: job.status,
      attempts: job.attempts,
      maxAttempts: job.maxAttempts,
      result: job.status === "COMPLETED" ? job.result : null,
      errorMessage:
        job.status === "FAILED" ? job.errorMessage : null,
      createdAt: job.createdAt,
      startedAt: job.startedAt,
      completedAt: job.completedAt,
      statusUrl: `/api/v1/execution-jobs/${job.id}`,
      idempotentReplay: replay,
    };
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