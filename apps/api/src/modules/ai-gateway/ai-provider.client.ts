import {
  BadGatewayException,
  GatewayTimeoutException,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import {
  AI_PROVIDER_MAX_RESPONSE_BYTES,
  applyAiSafetyPolicy,
  validateAiOutput,
  validateAiUserPrompt,
} from "./ai-safety.js";
import {
  readAllProviderConfigs,
  TASK_PROVIDER_ROUTING,
  type AiProviderKey,
  type AiTaskType,
  type ProviderEndpointConfig,
} from "./ai-provider-registry.js";

export type AiTokenUsage = {
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
};

export type AiCompletion = {
  output: string;
  provider: string;
  model: string;
  usage: AiTokenUsage;
  attemptedProviders?: string[];
};

export type ProviderOverride = {
  providerKey: string;
  enabled: boolean;
  priority: number;
  defaultModel?: string | null;
  dailyLimit: number;
  dailyUsed: number;
};

type RuntimeConfig = {
  provider: string;
  apiKey: string;
  model: string;
  baseUrl: string;
  maxOutputTokens: number;
};

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readOptionalInteger(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : null;
}

async function readLimitedResponseText(response: Response, maxBytes: number): Promise<string> {
  const contentLengthHeader = response.headers.get("content-length");
  if (contentLengthHeader && /^\d+$/.test(contentLengthHeader)) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isSafeInteger(contentLength) && contentLength > maxBytes) {
      throw new Error("RESPONSE_TOO_LARGE");
    }
  }

  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new Error("RESPONSE_TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

@Injectable()
export class AiProviderClient {
  private readRuntimeConfig(): RuntimeConfig {
    const provider = (process.env.AI_PROVIDER ?? "openai-compatible").trim().toLowerCase();
    const apiKey = (process.env.AI_API_KEY ?? "").trim();
    const model = (process.env.AI_MODEL ?? "").trim();
    const rawBaseUrl = (process.env.AI_BASE_URL ?? "").trim();
    const configuredBaseUrl = rawBaseUrl || "https://api.openai.com/v1";
    const maxOutputTokensRaw = process.env.AI_MAX_OUTPUT_TOKENS ?? "1024";
    const parsedMaxOutputTokens = Number(maxOutputTokensRaw);
    const maxOutputTokens =
      Number.isInteger(parsedMaxOutputTokens) && parsedMaxOutputTokens >= 1 && parsedMaxOutputTokens <= 4096
        ? parsedMaxOutputTokens
        : 1024;

    let baseUrl = "";
    try {
      const parsed = new URL(configuredBaseUrl);
      if ((parsed.protocol === "https:" || parsed.protocol === "http:") && !parsed.username && !parsed.password && !parsed.search && !parsed.hash) {
        baseUrl = `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, "");
      }
    } catch {
      // An invalid URL results in an unconfigured gateway, without echoing the value.
    }

    const looksMismatchedOpenAi =
      !rawBaseUrl &&
      baseUrl === "https://api.openai.com/v1" &&
      Boolean(apiKey) &&
      !apiKey.startsWith("sk-");

    return {
      provider,
      apiKey: looksMismatchedOpenAi ? "" : apiKey,
      model,
      baseUrl,
      maxOutputTokens,
    };
  }

  getRuntimeMetadata(): {
    provider: string;
    model: string;
    baseUrl: string;
    maxOutputTokens: number;
    configured: boolean;
  } {
    const config = this.readRuntimeConfig();
    const providerSupported = ["openai", "openai-compatible"].includes(config.provider);
    const configured = Boolean(config.apiKey && config.model && config.baseUrl && providerSupported);
    const anyMultiConfigured = readAllProviderConfigs().some((item) => item.configured);
    return {
      provider: config.provider,
      model: config.model,
      baseUrl: config.baseUrl,
      maxOutputTokens: config.maxOutputTokens,
      configured: configured || anyMultiConfigured,
    };
  }

  listProviderStatus() {
    return readAllProviderConfigs().map((item) => ({
      providerKey: item.providerKey,
      displayName: item.displayName,
      model: item.model || null,
      baseUrl: item.baseUrl || null,
      configured: item.configured,
    }));
  }

  async completeForTask(
    task: AiTaskType,
    systemPrompt: string,
    userPrompt: string,
    maxOutputTokens?: number,
    options?: {
      modelOverride?: string;
      overrides?: ProviderOverride[];
      excludeProviders?: string[];
    },
  ): Promise<AiCompletion> {
    const safeUserPrompt = validateAiUserPrompt(userPrompt);
    const runtime = this.readRuntimeConfig();
    const allConfigs = readAllProviderConfigs();
    const overrideMap = new Map(
      (options?.overrides ?? []).map((o) => [o.providerKey, o]),
    );

    const taskOrder = TASK_PROVIDER_ROUTING[task] ?? TASK_PROVIDER_ROUTING.default;
    const ordered: ProviderEndpointConfig[] = [];

    for (const key of taskOrder) {
      if (key === "voyage") continue; // Voyage AI is embeddings-only, not chat completions.
      const cfg = allConfigs.find((c) => c.providerKey === key);
      if (cfg && cfg.configured) ordered.push(cfg);
    }
    for (const cfg of allConfigs) {
      if (cfg.providerKey === "voyage") continue;
      if (cfg.configured && !ordered.some((o) => o.providerKey === cfg.providerKey)) {
        ordered.push(cfg);
      }
    }

    // Apply DB priority / enabled / quota filters if overrides exist
    const excluded = new Set(options?.excludeProviders ?? []);
    const eligible = ordered
      .filter((cfg) => {
        if (excluded.has(cfg.providerKey)) return false;
        const ov = overrideMap.get(cfg.providerKey);
        if (!ov) return true;
        if (!ov.enabled) return false;
        if (ov.dailyLimit > 0 && ov.dailyUsed >= ov.dailyLimit) return false;
        return true;
      })
      .sort((a, b) => {
        const pa = overrideMap.get(a.providerKey)?.priority ?? 100;
        const pb = overrideMap.get(b.providerKey)?.priority ?? 100;
        if (pa !== pb) return pa - pb;
        return taskOrder.indexOf(a.providerKey) - taskOrder.indexOf(b.providerKey);
      });

    if (eligible.length === 0) {
      throw new ServiceUnavailableException(
        "No configured AI provider is currently available or within quota.",
      );
    }

    const attemptedProviders: string[] = [];
    let lastError: unknown = null;

    for (const cfg of eligible) {
      const ov = overrideMap.get(cfg.providerKey);
      const modelToUse =
        options?.modelOverride?.trim() ||
        ov?.defaultModel?.trim() ||
        cfg.model;

      if (!modelToUse) continue;
      attemptedProviders.push(cfg.providerKey);

      try {
        const result = await this.executeOpenAiCompatibleCompletion({
          provider: cfg.providerKey,
          apiKey: cfg.apiKey,
          model: modelToUse,
          baseUrl: cfg.baseUrl,
          maxOutputTokens: maxOutputTokens ?? runtime.maxOutputTokens,
          systemPrompt,
          safeUserPrompt,
          extraHeaders: cfg.extraHeaders,
        });
        return { ...result, attemptedProviders };
      } catch (err) {
        lastError = err;
        // Fall back to the next eligible provider in the chain.
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new BadGatewayException("All configured AI providers failed. Please retry later.");
  }

  async computeEmbedding(text: string): Promise<number[] | null> {
    const voyage = readAllProviderConfigs().find((c) => c.providerKey === "voyage");
    if (!voyage?.configured || !voyage.baseUrl || !voyage.apiKey) {
      return null;
    }
    try {
      const response = await fetch(`${voyage.baseUrl}/embeddings`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${voyage.apiKey}`,
          "content-type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({
          model: voyage.model || "voyage-3-lite",
          input: text.slice(0, 4000),
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) return null;
      const payload = (await response.json()) as unknown;
      if (
        isRecord(payload) &&
        Array.isArray(payload.data) &&
        isRecord(payload.data[0]) &&
        Array.isArray(payload.data[0].embedding)
      ) {
        return payload.data[0].embedding.filter((n): n is number => typeof n === "number");
      }
      return null;
    } catch {
      return null;
    }
  }

  async complete(
    systemPrompt: string,
    userPrompt: string,
    maxOutputTokens?: number,
    modelOverride?: string,
  ): Promise<AiCompletion> {
    const safeUserPrompt = validateAiUserPrompt(userPrompt);
    const config = this.readRuntimeConfig();
    const requestedModel = modelOverride?.trim() || config.model;
    const providerSupported = ["openai", "openai-compatible", "gemini", "groq", "openrouter", "mistral"].includes(config.provider);
    if (!config.apiKey || !requestedModel || !config.baseUrl || !providerSupported) {
      return this.completeForTask("default", systemPrompt, userPrompt, maxOutputTokens, {
        modelOverride,
      });
    }

    try {
      return await this.executeOpenAiCompatibleCompletion({
        provider: config.provider,
        apiKey: config.apiKey,
        model: requestedModel,
        baseUrl: config.baseUrl,
        maxOutputTokens: maxOutputTokens ?? config.maxOutputTokens,
        systemPrompt,
        safeUserPrompt,
      });
    } catch (primaryError) {
      // Auto-switch to OpenRouter / Mistral / Groq / Cloudflare if primary (e.g. Gemini) quota or network fails.
      const excludeProviders = ["primary"];
      if (config.baseUrl.includes("generativelanguage.googleapis.com")) {
        excludeProviders.push("gemini");
      }
      try {
        return await this.completeForTask("default", systemPrompt, userPrompt, maxOutputTokens, {
          excludeProviders,
        });
      } catch {
        throw primaryError;
      }
    }
  }

  private async executeOpenAiCompatibleCompletion(params: {
    provider: string;
    apiKey: string;
    model: string;
    baseUrl: string;
    maxOutputTokens: number;
    systemPrompt: string;
    safeUserPrompt: string;
    extraHeaders?: Record<string, string>;
  }): Promise<AiCompletion> {
    const timeoutCandidate = Number(process.env.AI_PROVIDER_TIMEOUT_MS ?? "25000");
    const timeoutMs =
      Number.isInteger(timeoutCandidate) && timeoutCandidate >= 5_000 && timeoutCandidate <= 180_000
        ? timeoutCandidate
        : 25_000;

    const effectiveMaxTokens = Math.min(4096, Math.max(params.maxOutputTokens, 512));

    const endpoint = `${params.baseUrl}/chat/completions`;
    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: {
          authorization: `Bearer ${params.apiKey}`,
          "content-type": "application/json",
          accept: "application/json",
          ...(params.extraHeaders ?? {}),
        },
        body: JSON.stringify({
          model: params.model,
          ...(params.baseUrl.includes("generativelanguage.googleapis.com")
            ? { reasoning_effort: "low" }
            : {}),
          messages: [
            { role: "system", content: applyAiSafetyPolicy(params.systemPrompt) },
            { role: "user", content: params.safeUserPrompt },
          ],
          max_tokens: effectiveMaxTokens,
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      const errorName = error instanceof Error ? error.name : "UnknownError";
      const cause = error instanceof Error ? (error as Error & { cause?: unknown }).cause : undefined;
      const causeCode =
        cause && typeof cause === "object" && "code" in cause && typeof (cause as { code?: unknown }).code === "string"
          ? (cause as { code: string }).code.slice(0, 80)
          : undefined;
      if (error instanceof Error && error.name === "TimeoutError") {
        console.warn(
          "[AiProvider] Provider request timed out",
          JSON.stringify({ provider: params.provider, model: params.model, timeoutMs }),
        );
        throw new GatewayTimeoutException("AI provider request timed out.");
      }
      console.error(
        "[AiProvider] Provider transport failure",
        JSON.stringify({
          provider: params.provider,
          model: params.model,
          errorName,
          ...(causeCode ? { causeCode } : {}),
        }),
      );
      throw new BadGatewayException("AI provider could not be reached. Please retry later.");
    }

    if (!response.ok) {
      console.warn(
        "[AiProvider] Provider returned non-success HTTP status",
        JSON.stringify({ provider: params.provider, model: params.model, status: response.status }),
      );
      void response.body?.cancel().catch(() => undefined);
      throw new BadGatewayException("AI provider request failed. Please retry later.");
    }

    let payload: unknown = null;
    try {
      const responseText = await readLimitedResponseText(response, AI_PROVIDER_MAX_RESPONSE_BYTES);
      payload = responseText ? (JSON.parse(responseText) as unknown) : null;
    } catch (error) {
      console.warn(
        "[AiProvider] Provider response could not be safely parsed",
        JSON.stringify({
          provider: params.provider,
          model: params.model,
          status: response.status,
          reason:
            error instanceof Error && error.message === "RESPONSE_TOO_LARGE"
              ? "response_too_large"
              : "invalid_json_or_body",
        }),
      );
      throw new BadGatewayException("AI provider returned an invalid response.");
    }

    if (!isRecord(payload) || !Array.isArray(payload.choices)) {
      console.warn(
        "[AiProvider] Provider returned invalid response shape",
        JSON.stringify({ provider: params.provider, model: params.model, status: response.status }),
      );
      throw new BadGatewayException("AI provider returned an invalid response.");
    }

    const firstChoice = payload.choices[0];
    const message = isRecord(firstChoice) && isRecord(firstChoice.message) ? firstChoice.message : null;
    const rawOutput = message && typeof message.content === "string" ? message.content : "";
    if (!rawOutput.trim()) {
      console.warn(
        "[AiProvider] Provider returned empty content",
        JSON.stringify({ provider: params.provider, model: params.model, status: response.status }),
      );
      throw new BadGatewayException("AI provider returned empty output.");
    }
    let output: string;
    try {
      output = validateAiOutput(rawOutput);
    } catch {
      console.warn(
        "[AiProvider] Provider output rejected by safety validation",
        JSON.stringify({ provider: params.provider, model: params.model, status: response.status }),
      );
      throw new BadGatewayException("AI response failed safety validation.");
    }

    const usage = isRecord(payload.usage) ? payload.usage : {};
    return {
      output,
      provider: params.provider,
      model: typeof payload.model === "string" ? payload.model : params.model,
      usage: {
        promptTokens: readOptionalInteger(usage.prompt_tokens),
        completionTokens: readOptionalInteger(usage.completion_tokens),
        totalTokens: readOptionalInteger(usage.total_tokens),
      },
    };
  }
}
