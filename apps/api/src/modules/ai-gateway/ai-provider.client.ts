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
    const configuredBaseUrl = (process.env.AI_BASE_URL ?? "https://api.openai.com/v1").trim();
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

    return { provider, apiKey, model, baseUrl, maxOutputTokens };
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
    return {
      provider: config.provider,
      model: config.model,
      baseUrl: config.baseUrl,
      maxOutputTokens: config.maxOutputTokens,
      configured,
    };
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
    const timeoutCandidate = Number(process.env.AI_PROVIDER_TIMEOUT_MS ?? "90000");
    const timeoutMs = Number.isInteger(timeoutCandidate) && timeoutCandidate >= 5_000 && timeoutCandidate <= 180_000
      ? timeoutCandidate
      : 90_000;
    const providerSupported = ["openai", "openai-compatible"].includes(config.provider);
    if (!config.apiKey || !requestedModel || !config.baseUrl || !providerSupported) {
      throw new ServiceUnavailableException(
        "AI provider is not configured. Set AI_PROVIDER, AI_API_KEY, AI_MODEL, and a valid AI_BASE_URL.",
      );
    }

    const endpoint = `${config.baseUrl}/chat/completions`;
    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: {
          authorization: `Bearer ${config.apiKey}`,
          "content-type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({
          model: requestedModel,
          ...(config.baseUrl.includes("generativelanguage.googleapis.com")
            ? { reasoning_effort: "low" }
            : {}),
          messages: [
            { role: "system", content: applyAiSafetyPolicy(systemPrompt) },
            { role: "user", content: safeUserPrompt },
          ],
          max_tokens: maxOutputTokens ?? config.maxOutputTokens,
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      const errorName = error instanceof Error ? error.name : "UnknownError";
      const cause = error instanceof Error ? (error as Error & { cause?: unknown }).cause : undefined;
      const causeCode = cause && typeof cause === "object" && "code" in cause &&
        typeof (cause as { code?: unknown }).code === "string"
        ? (cause as { code: string }).code.slice(0, 80)
        : undefined;
      if (error instanceof Error && error.name === "TimeoutError") {
        console.warn("[AiProvider] Provider request timed out", JSON.stringify({
          provider: config.provider,
          model: requestedModel,
          timeoutMs,
        }));
        throw new GatewayTimeoutException("AI provider request timed out.");
      }
      console.error("[AiProvider] Provider transport failure", JSON.stringify({
        provider: config.provider,
        model: requestedModel,
        errorName,
        ...(causeCode ? { causeCode } : {}),
      }));
      throw new BadGatewayException("AI provider could not be reached. Please retry later.");
    }

    if (!response.ok) {
      // Do not read or log provider error bodies; they may contain sensitive diagnostic details.
      console.warn("[AiProvider] Provider returned non-success HTTP status", JSON.stringify({
        provider: config.provider,
        model: requestedModel,
        status: response.status,
      }));
      void response.body?.cancel().catch(() => undefined);
      throw new BadGatewayException("AI provider request failed. Please retry later.");
    }

    let payload: unknown = null;
    try {
      const responseText = await readLimitedResponseText(response, AI_PROVIDER_MAX_RESPONSE_BYTES);
      payload = responseText ? JSON.parse(responseText) as unknown : null;
    } catch (error) {
      console.warn("[AiProvider] Provider response could not be safely parsed", JSON.stringify({
        provider: config.provider,
        model: requestedModel,
        status: response.status,
        reason: error instanceof Error && error.message === "RESPONSE_TOO_LARGE"
          ? "response_too_large"
          : "invalid_json_or_body",
      }));
      throw new BadGatewayException("AI provider returned an invalid response.");
    }

    if (!isRecord(payload) || !Array.isArray(payload.choices)) {
      console.warn("[AiProvider] Provider returned invalid response shape", JSON.stringify({
        provider: config.provider,
        model: requestedModel,
        status: response.status,
      }));
      throw new BadGatewayException("AI provider returned an invalid response.");
    }

    const firstChoice = payload.choices[0];
    const message = isRecord(firstChoice) && isRecord(firstChoice.message)
      ? firstChoice.message
      : null;
    const rawOutput = message && typeof message.content === "string"
      ? message.content
      : "";
    let output: string;
    try {
      output = validateAiOutput(rawOutput);
    } catch {
      // Never include model-generated content in logs or public error messages.
      console.warn("[AiProvider] Provider output rejected by safety validation", JSON.stringify({
        provider: config.provider,
        model: requestedModel,
        status: response.status,
      }));
      throw new BadGatewayException("AI response failed safety validation.");
    }

    const usage = isRecord(payload.usage) ? payload.usage : {};
    return {
      output,
      provider: config.provider,
      model: typeof payload.model === "string" ? payload.model : requestedModel,
      usage: {
        promptTokens: readOptionalInteger(usage.prompt_tokens),
        completionTokens: readOptionalInteger(usage.completion_tokens),
        totalTokens: readOptionalInteger(usage.total_tokens),
      },
    };
  }
}
