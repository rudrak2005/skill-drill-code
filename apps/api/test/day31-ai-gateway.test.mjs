import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { AiProviderClient } from "../dist/modules/ai-gateway/ai-provider.client.js";
import { applyAiSafetyPolicy } from "../dist/modules/ai-gateway/ai-safety.js";
import { BadGatewayException, ServiceUnavailableException } from "@nestjs/common";

const envKeys = ["AI_PROVIDER", "AI_API_KEY", "AI_MODEL", "AI_BASE_URL", "AI_MAX_OUTPUT_TOKENS"];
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

function configureAi(overrides = {}) {
  const values = {
    AI_PROVIDER: "openai-compatible",
    AI_API_KEY: "day31-test-key-not-real",
    AI_MODEL: "test-model",
    AI_BASE_URL: "https://provider.example/v1",
    AI_MAX_OUTPUT_TOKENS: "512",
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) process.env[key] = value;
}

test("AI provider status never exposes API key and reports missing configuration", () => {
  configureAi({ AI_API_KEY: "", AI_MODEL: "" });
  const status = new AiProviderClient().getRuntimeMetadata();
  assert.equal(status.configured, false);
  assert.equal("apiKey" in status, false);
  assert.equal(JSON.stringify(status).includes("day31-test-key"), false);
});

test("AI provider rejects missing credentials without making a network request", async () => {
  configureAi({ AI_API_KEY: "" });
  let fetchCalled = false;
  globalThis.fetch = async () => {
    fetchCalled = true;
    throw new Error("should not run");
  };
  await assert.rejects(
    () => new AiProviderClient().complete("system", "user"),
    (error) => error instanceof ServiceUnavailableException,
  );
  assert.equal(fetchCalled, false);
});

test("AI provider calls the OpenAI-compatible endpoint and returns normalized output and token usage", async () => {
  configureAi();
  let capturedUrl = "";
  let capturedHeaders;
  let capturedBody;
  globalThis.fetch = async (url, init) => {
    capturedUrl = String(url);
    capturedHeaders = init.headers;
    capturedBody = JSON.parse(init.body);
    return Response.json({
      model: "test-model-response",
      choices: [{ message: { content: "  Hello from AI  " } }],
      usage: { prompt_tokens: 9, completion_tokens: 4, total_tokens: 13 },
    });
  };

  const result = await new AiProviderClient().complete("system note", "hello", 80);
  assert.equal(capturedUrl, "https://provider.example/v1/chat/completions");
  assert.equal(capturedHeaders.authorization, "Bearer day31-test-key-not-real");
  assert.equal(capturedBody.model, "test-model");
  assert.equal(capturedBody.max_tokens, 512);
  assert.deepEqual(capturedBody.messages, [
    { role: "system", content: applyAiSafetyPolicy("system note") },
    { role: "user", content: "hello" },
  ]);
  assert.equal(result.output, "Hello from AI");
  assert.equal(result.model, "test-model-response");
  assert.deepEqual(result.usage, { promptTokens: 9, completionTokens: 4, totalTokens: 13 });
});

test("AI provider converts upstream errors to a safe message without leaking provider body", async () => {
  configureAi();
  globalThis.fetch = async () => new Response("private upstream error with secret detail", { status: 429 });
  await assert.rejects(
    () => new AiProviderClient().complete("system", "user"),
    (error) => {
      assert.ok(error instanceof BadGatewayException);
      assert.equal(error.message.includes("private upstream error"), false);
      assert.equal(error.message.includes("day31-test-key-not-real"), false);
      return true;
    },
  );
});
