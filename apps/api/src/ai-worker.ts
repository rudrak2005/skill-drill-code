import "reflect-metadata";

import dotenv from "dotenv";
import { resolve } from "node:path";
import { Worker, UnrecoverableError, type Job } from "bullmq";
import { Redis } from "ioredis";

import { getPrismaClient } from "@algoarenaai/database";
import { BadGatewayException, BadRequestException, GatewayTimeoutException } from "@nestjs/common";
import { AiProviderClient, type AiCompletion } from "./modules/ai-gateway/ai-provider.client.js";
import { validateAiUserPrompt } from "./modules/ai-gateway/ai-safety.js";
import { AI_JOB_DEFAULT_CONCURRENCY, AI_JOB_QUEUE_NAME, type AiQueuePayload } from "./modules/ai-gateway/ai-job.constants.js";
import { estimateCostUsd, readBoundedPositiveInt, sumEstimatedCosts, sumNullableTokenValues } from "./modules/ai-gateway/ai-job.utils.js";

// The database package also loads the repository root .env; these paths mirror the existing worker.
dotenv.config({ path: resolve(process.cwd(), "../../.env"), override: false });
dotenv.config({ path: resolve(process.cwd(), ".env"), override: false });

const redisUrl = process.env.REDIS_URL?.trim();
if (!redisUrl) throw new Error("REDIS_URL is required to start the AI worker.");

const prisma = getPrismaClient();
const provider = new AiProviderClient();
const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });
const concurrency = readBoundedPositiveInt(
  process.env.AI_WORKER_CONCURRENCY,
  AI_JOB_DEFAULT_CONCURRENCY,
  1,
  10,
);

type ProviderFailure = BadGatewayException | GatewayTimeoutException;
function isFallbackEligible(error: unknown): error is ProviderFailure {
  return error instanceof BadGatewayException || error instanceof GatewayTimeoutException;
}

function safeFailureType(error: unknown): string {
  if (error instanceof GatewayTimeoutException) return "ProviderTimeout";
  if (error instanceof BadGatewayException) return "ProviderRequestFailed";
  return error instanceof Error ? error.name.slice(0, 120) : "UnknownError";
}

function safeFailureMessage(error: unknown): string {
  if (error instanceof GatewayTimeoutException) return "AI provider request timed out.";
  if (error instanceof BadGatewayException) return "AI provider request failed.";
  return "AI generation attempt failed.";
}

async function processAiJob(queueJob: Job<AiQueuePayload>) {
  const aiJobId = queueJob.data.aiJobId;
  const record = await prisma.aiJob.findUnique({ where: { id: aiJobId } });
  if (!record) throw new UnrecoverableError("AI job record was not found.");
  if (record.status === "COMPLETED") {
    return { aiJobId, status: "COMPLETED" };
  }
  if (record.status === "FAILED") {
    throw new UnrecoverableError("AI job has already failed permanently.");
  }

  let safeUserPrompt: string;
  try {
    safeUserPrompt = validateAiUserPrompt(record.userPrompt);
  } catch {
    await prisma.aiJob.update({
      where: { id: record.id },
      data: {
        status: "FAILED",
        errorCode: "SAFETY_INPUT_REJECTED",
        errorMessage: "AI job input failed safety validation.",
        completedAt: new Date(),
      },
    });
    throw new UnrecoverableError("AI job input failed safety validation.");
  }

  try {
    await prisma.aiJob.update({
      where: { id: record.id },
      data: {
        status: "PROCESSING",
        attempts: { increment: 1 },
        startedAt: record.startedAt ?? new Date(),
        errorCode: null,
        errorMessage: null,
      },
    });

    const callModel = async (model: string): Promise<AiCompletion> => {
      const lastAttempt = await prisma.aiJobAttempt.findFirst({
        where: { aiJobId: record.id },
        orderBy: { attemptNumber: "desc" },
        select: { attemptNumber: true },
      });
      const attemptNumber = (lastAttempt?.attemptNumber ?? 0) + 1;
      const attempt = await prisma.aiJobAttempt.create({
        data: {
          aiJobId: record.id,
          attemptNumber,
          provider: record.provider,
          model,
          status: "PROCESSING",
          startedAt: new Date(),
        },
      });

      try {
        const completion = await provider.complete(
          record.systemPromptSnapshot,
          safeUserPrompt,
          record.maxOutputTokens,
          model,
        );
        const estimatedCostUsd = estimateCostUsd(
          completion.usage.promptTokens,
          completion.usage.completionTokens,
        );
        await prisma.aiJobAttempt.update({
          where: { id: attempt.id },
          data: {
            status: "COMPLETED",
            provider: completion.provider,
            model: completion.model,
            promptTokens: completion.usage.promptTokens,
            completionTokens: completion.usage.completionTokens,
            totalTokens: completion.usage.totalTokens,
            estimatedCostUsd,
            completedAt: new Date(),
          },
        });
        return completion;
      } catch (error) {
        await prisma.aiJobAttempt.update({
          where: { id: attempt.id },
          data: {
            status: "FAILED",
            failureType: safeFailureType(error),
            errorMessage: safeFailureMessage(error),
            completedAt: new Date(),
          },
        }).catch(() => undefined);
        throw error;
      }
    };

    let completion: AiCompletion;
    let fallbackUsed = false;
    try {
      completion = await callModel(record.model);
    } catch (primaryError) {
      if (!record.fallbackModel || !isFallbackEligible(primaryError)) throw primaryError;
      fallbackUsed = true;
      completion = await callModel(record.fallbackModel);
    }

    const attempts = await prisma.aiJobAttempt.findMany({
      where: { aiJobId: record.id },
      select: {
        promptTokens: true,
        completionTokens: true,
        totalTokens: true,
        estimatedCostUsd: true,
      },
    });

    await prisma.aiJob.update({
      where: { id: record.id },
      data: {
        status: "COMPLETED",
        output: completion.output,
        provider: completion.provider,
        model: completion.model,
        fallbackUsed,
        promptTokens: sumNullableTokenValues(attempts.map((attempt) => attempt.promptTokens)),
        completionTokens: sumNullableTokenValues(attempts.map((attempt) => attempt.completionTokens)),
        totalTokens: sumNullableTokenValues(attempts.map((attempt) => attempt.totalTokens)),
        estimatedCostUsd: sumEstimatedCosts(attempts.map((attempt) => attempt.estimatedCostUsd?.toString() ?? null)),
        errorCode: null,
        errorMessage: null,
        completedAt: new Date(),
      },
    });

    console.info("[AiWorker] AI job completed:", record.id, JSON.stringify({
      model: completion.model,
      fallbackUsed,
      attemptCount: attempts.length,
      totalTokens: sumNullableTokenValues(attempts.map((attempt) => attempt.totalTokens)),
    }));
    return { aiJobId: record.id, status: "COMPLETED" };
  } catch (error) {
    const queueAttempt = queueJob.attemptsMade + 1;
    const maxAttempts = record.maxAttempts;
    const safetyRejected = error instanceof BadRequestException;
    const terminal = safetyRejected || queueAttempt >= maxAttempts;
    await prisma.aiJob.update({
      where: { id: record.id },
      data: {
        status: terminal ? "FAILED" : "QUEUED",
        errorCode: safetyRejected ? "SAFETY_INPUT_REJECTED" : safeFailureType(error),
        errorMessage: safetyRejected
          ? "AI job input failed safety validation."
          : terminal
            ? "AI generation failed after all configured attempts."
            : "AI generation attempt failed; a retry may follow.",
        completedAt: terminal ? new Date() : null,
      },
    });
    console.error(
      `[AiWorker] AI job ${record.id} attempt ${queueAttempt}/${maxAttempts} failed:`,
      safeFailureType(error),
    );
    if (safetyRejected) throw new UnrecoverableError("AI job input failed safety validation.");
    throw error;
  }
}

const worker = new Worker<AiQueuePayload>(AI_JOB_QUEUE_NAME, processAiJob, {
  connection,
  concurrency,
  stalledInterval: 30_000,
  maxStalledCount: 1,
});

worker.on("ready", () => {
  console.info(`[AiWorker] Listening on queue "${AI_JOB_QUEUE_NAME}" (concurrency ${concurrency}).`);
});
worker.on("error", (error: Error) => {
  console.error("[AiWorker] Worker error:", error.name || "WorkerError");
});
worker.on("failed", (job, error) => {
  if (!job) return;
  console.error(
    `[AiWorker] Queue job ${job.id} failed on attempt ${job.attemptsMade}/${job.opts.attempts ?? 1}:`,
    safeFailureType(error),
  );
});

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.info(`[AiWorker] Received ${signal}; shutting down.`);
  try {
    await worker.close();
  } finally {
    if (connection.status !== "end") connection.disconnect();
    await prisma.$disconnect();
  }
}

process.once("SIGINT", () => {
  void shutdown("SIGINT").catch(() => { process.exitCode = 1; });
});
process.once("SIGTERM", () => {
  void shutdown("SIGTERM").catch(() => { process.exitCode = 1; });
});
