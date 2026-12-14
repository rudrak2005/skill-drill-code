import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { afterEach, test } from "node:test";
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import {
  createAiRequestHash,
  estimateCostUsd,
  normalizeIdempotencyKey,
  readBoundedPositiveInt,
  sumEstimatedCosts,
  sumNullableTokenValues,
} from "../dist/modules/ai-gateway/ai-job.utils.js";
import { AiProviderClient } from "../dist/modules/ai-gateway/ai-provider.client.js";
import { AiGatewayService } from "../dist/modules/ai-gateway/ai-gateway.service.js";

const envKeys = [
  "AI_PROVIDER", "AI_API_KEY", "AI_MODEL", "AI_BASE_URL", "AI_MAX_OUTPUT_TOKENS",
  "AI_PROVIDER_TIMEOUT_MS", "AI_INPUT_COST_PER_1M_USD", "AI_OUTPUT_COST_PER_1M_USD",
  "AI_FALLBACK_MODEL", "AI_DAILY_JOB_LIMIT", "AI_MAX_JOB_ATTEMPTS",
];
const savedEnv = new Map(envKeys.map((key) => [key, process.env[key]]));
const originalFetch = globalThis.fetch;

afterEach(() => {
  for (const key of envKeys) {
    const oldValue = savedEnv.get(key);
    if (oldValue === undefined) delete process.env[key];
    else process.env[key] = oldValue;
  }
  globalThis.fetch = originalFetch;
});

test("AI request idempotency hash is stable and changes with meaningful request input", () => {
  const input = { prompt: "hello", promptKey: "assistant.default", maxOutputTokens: 128 };
  assert.equal(createAiRequestHash(input), createAiRequestHash({ ...input }));
  assert.notEqual(createAiRequestHash(input), createAiRequestHash({ ...input, prompt: "other" }));
});

test("idempotency key defaults to a UUID and rejects unsafe formats", () => {
  assert.match(normalizeIdempotencyKey(), /^[0-9a-f-]{36}$/i);
  assert.equal(normalizeIdempotencyKey("  request-123  "), "request-123");
  assert.throws(() => normalizeIdempotencyKey("not a valid key"), BadRequestException);
  assert.throws(() => normalizeIdempotencyKey("a".repeat(101)), BadRequestException);
});

test("AI job configuration integer bounds use a safe fallback", () => {
  assert.equal(readBoundedPositiveInt("4", 3, 1, 5), 4);
  assert.equal(readBoundedPositiveInt("100", 3, 1, 5), 3);
  assert.equal(readBoundedPositiveInt("oops", 3, 1, 5), 3);
});

test("cost accounting stays null until prices are configured and computes token-based estimates", () => {
  assert.equal(estimateCostUsd(100, 20, null, null), null);
  assert.equal(estimateCostUsd(1_000_000, 100_000, 0.15, 0.6), "0.21000000");
  assert.equal(sumEstimatedCosts(["0.10000000", null, "0.05000000"]), "0.15000000");
  assert.equal(sumNullableTokenValues([null, 5, 7]), 12);
  assert.equal(sumNullableTokenValues([null, null]), null);
});

test("provider client supports an explicit fallback model and low reasoning for Gemini-compatible endpoints", async () => {
  process.env.AI_PROVIDER = "openai-compatible";
  process.env.AI_API_KEY = "day32-test-key-not-real";
  process.env.AI_MODEL = "primary-test-model";
  process.env.AI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/";
  process.env.AI_MAX_OUTPUT_TOKENS = "512";

  let capturedBody;
  globalThis.fetch = async (_url, init) => {
    capturedBody = JSON.parse(init.body);
    return Response.json({
      model: "fallback-model",
      choices: [{ message: { content: "fallback worked" } }],
      usage: { prompt_tokens: 5, completion_tokens: 2, total_tokens: 7 },
    });
  };

  const result = await new AiProviderClient().complete("system", "prompt", 128, "fallback-model");
  assert.equal(capturedBody.model, "fallback-model");
  assert.equal(capturedBody.reasoning_effort, "low");
  assert.equal(capturedBody.max_tokens, 512);
  assert.equal(result.model, "fallback-model");
  assert.equal(result.output, "fallback worked");
});


function makeGatewayFixture({ queueFails = false } = {}) {
  const jobs = new Map();
  let enqueueCount = 0;
  const prisma = {
    aiPromptTemplate: {
      findFirst: async () => ({
        key: "assistant.default",
        version: 1,
        name: "AlgoArenaAi Assistant",
        systemPrompt: "System prompt snapshot",
      }),
      findMany: async () => [],
    },
    aiModelMetadata: { upsert: async () => ({}) },
    aiJob: {
      findUnique: async ({ where }) => {
        const target = where.userId_idempotencyKey;
        return [...jobs.values()].find(
          (job) => job.userId === target.userId && job.idempotencyKey === target.idempotencyKey,
        ) ?? null;
      },
      count: async ({ where }) => [...jobs.values()].filter(
        (job) => job.userId === where.userId && job.createdAt >= where.createdAt.gte,
      ).length,
      create: async ({ data }) => {
        const now = new Date();
        const job = {
          id: randomUUID(),
          status: "QUEUED",
          attempts: 0,
          fallbackUsed: false,
          output: null,
          errorCode: null,
          errorMessage: null,
          promptTokens: null,
          completionTokens: null,
          totalTokens: null,
          estimatedCostUsd: null,
          startedAt: null,
          completedAt: null,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        jobs.set(job.id, job);
        return job;
      },
      update: async ({ where, data }) => {
        const job = jobs.get(where.id);
        if (!job) throw new Error("mock job missing");
        Object.assign(job, data, { updatedAt: new Date() });
        return job;
      },
      findFirst: async ({ where }) => {
        const job = jobs.get(where.id);
        return job && job.userId === where.userId ? job : null;
      },
    },
  };
  const database = { client: prisma };
  const provider = {
    getRuntimeMetadata: () => ({
      configured: true,
      provider: "openai-compatible",
      model: "primary-test-model",
      baseUrl: "https://provider.example/v1",
      maxOutputTokens: 128,
    }),
    complete: async () => ({
      output: "test output",
      provider: "openai-compatible",
      model: "primary-test-model",
      usage: { promptTokens: 10, completionTokens: 4, totalTokens: 14 },
    }),
  };
  const queue = {
    enqueue: async () => {
      enqueueCount += 1;
      if (queueFails) throw new Error("mock queue unavailable");
      return "mock-queue-job-id";
    },
  };
  return {
    service: new AiGatewayService(database, provider, queue),
    jobs,
    getEnqueueCount: () => enqueueCount,
  };
}

test("AI job submission persists a queued job and queues it once", async () => {
  delete process.env.AI_FALLBACK_MODEL;
  process.env.AI_MAX_JOB_ATTEMPTS = "3";
  const fixture = makeGatewayFixture();
  const result = await fixture.service.submitJob(
    "user-a",
    { prompt: "Explain arrays", maxOutputTokens: 128 },
    "day32-request-1",
  );
  assert.equal(result.status, "QUEUED");
  assert.equal(result.maxAttempts, 3);
  assert.equal(result.usageLimit.used, 1);
  assert.equal(result.idempotencyKey, "day32-request-1");
  assert.equal(fixture.jobs.size, 1);
  assert.equal(fixture.getEnqueueCount(), 1);
});

test("same idempotency key reuses the original job; different input is rejected", async () => {
  const fixture = makeGatewayFixture();
  const input = { prompt: "Explain arrays", maxOutputTokens: 128 };
  const first = await fixture.service.submitJob("user-a", input, "repeat-key");
  const replay = await fixture.service.submitJob("user-a", input, "repeat-key");
  assert.equal(replay.id, first.id);
  assert.equal(fixture.getEnqueueCount(), 1);
  await assert.rejects(
    () => fixture.service.submitJob("user-a", { ...input, prompt: "Explain trees" }, "repeat-key"),
    ConflictException,
  );
});

test("per-user rolling daily limit rejects a new job after the configured limit", async () => {
  const oldLimit = process.env.AI_DAILY_JOB_LIMIT;
  process.env.AI_DAILY_JOB_LIMIT = "1";
  try {
    const fixture = makeGatewayFixture();
    await fixture.service.submitJob("user-a", { prompt: "First", maxOutputTokens: 128 }, "limit-1");
    await assert.rejects(
      () => fixture.service.submitJob("user-a", { prompt: "Second", maxOutputTokens: 128 }, "limit-2"),
      (error) => error instanceof HttpException && error.getStatus() === HttpStatus.TOO_MANY_REQUESTS,
    );
    // Another user has an independent limit.
    const otherUser = await fixture.service.submitJob("user-b", { prompt: "Other user", maxOutputTokens: 128 }, "limit-3");
    assert.equal(otherUser.status, "QUEUED");
  } finally {
    if (oldLimit === undefined) delete process.env.AI_DAILY_JOB_LIMIT;
    else process.env.AI_DAILY_JOB_LIMIT = oldLimit;
  }
});

test("AI job status is scoped to its owner", async () => {
  const fixture = makeGatewayFixture();
  const job = await fixture.service.submitJob("user-a", { prompt: "Private job", maxOutputTokens: 128 }, "private-1");
  await assert.rejects(() => fixture.service.getJob("user-b", job.id), NotFoundException);
  const ownerView = await fixture.service.getJob("user-a", job.id);
  assert.equal(ownerView.id, job.id);
});

test("queue delivery failure persists a sanitized failed job", async () => {
  const fixture = makeGatewayFixture({ queueFails: true });
  await assert.rejects(
    () => fixture.service.submitJob("user-a", { prompt: "Queue failure", maxOutputTokens: 128 }, "queue-down"),
    ServiceUnavailableException,
  );
  const job = [...fixture.jobs.values()][0];
  assert.equal(job.status, "FAILED");
  assert.equal(job.errorCode, "QUEUE_UNAVAILABLE");
  assert.equal(job.errorMessage, "AI job queue is temporarily unavailable.");
});
