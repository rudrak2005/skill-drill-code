export type AiProviderKey =
  | "primary"
  | "gemini"
  | "groq"
  | "openrouter"
  | "mistral"
  | "voyage"
  | "cloudflare";

export type AiTaskType =
  | "research_extraction"
  | "variant_generation"
  | "difficulty_classification"
  | "subject_classification"
  | "duplicate_detection"
  | "sql_generation"
  | "engineering_lab"
  | "editorial_review"
  | "default";

export type ProviderEndpointConfig = {
  providerKey: AiProviderKey;
  displayName: string;
  apiKey: string;
  model: string;
  baseUrl: string;
  configured: boolean;
  extraHeaders?: Record<string, string>;
};

export const TASK_PROVIDER_ROUTING: Record<AiTaskType, AiProviderKey[]> = {
  research_extraction: ["groq", "openrouter", "gemini", "primary", "mistral"],
  variant_generation: ["groq", "openrouter", "gemini", "mistral", "primary"],
  difficulty_classification: ["groq", "openrouter", "gemini", "cloudflare", "primary"],
  subject_classification: ["groq", "openrouter", "cloudflare", "gemini", "primary"],
  duplicate_detection: ["voyage", "groq", "openrouter", "cloudflare", "gemini", "primary"],
  sql_generation: ["groq", "openrouter", "gemini", "mistral", "primary"],
  engineering_lab: ["groq", "openrouter", "gemini", "mistral", "primary"],
  editorial_review: ["groq", "openrouter", "gemini", "mistral", "primary"],
  default: ["groq", "openrouter", "gemini", "mistral", "cloudflare", "primary"],
};

function sanitizeBaseUrl(raw: string): string {
  try {
    const parsed = new URL(raw.trim());
    if (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      !parsed.username &&
      !parsed.password &&
      !parsed.search &&
      !parsed.hash
    ) {
      return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, "");
    }
  } catch {
    // Invalid URLs result in unconfigured provider status without leaking secrets.
  }
  return "";
}

export function readAllProviderConfigs(): ProviderEndpointConfig[] {
  const primaryProvider = (process.env.AI_PROVIDER ?? "openai-compatible").trim().toLowerCase();
  const primarySupported = ["openai", "openai-compatible", "gemini", "groq", "openrouter", "mistral"].includes(primaryProvider);
  const primaryKey = (process.env.AI_API_KEY ?? "").trim();
  const primaryModel = (process.env.AI_MODEL ?? "").trim();
  const rawPrimaryBaseUrl = (process.env.AI_BASE_URL ?? "").trim();
  const primaryBaseUrl = sanitizeBaseUrl(rawPrimaryBaseUrl || "https://api.openai.com/v1");
  const primaryLooksMismatchedOpenAi =
    !rawPrimaryBaseUrl &&
    primaryBaseUrl === "https://api.openai.com/v1" &&
    Boolean(primaryKey) &&
    !primaryKey.startsWith("sk-");

  const geminiKey = (process.env.GEMINI_API_KEY ?? "").trim();
  const groqKey = (process.env.GROQ_API_KEY ?? "").trim();
  const openrouterKey = (process.env.OPENROUTER_API_KEY ?? "").trim();
  const mistralKey = (process.env.MISTRAL_API_KEY ?? "").trim();
  const voyageKey = (process.env.VOYAGE_API_KEY ?? "").trim();
  const cfToken = (process.env.CLOUDFLARE_API_TOKEN ?? "").trim();
  const cfAccountId = (process.env.CLOUDFLARE_ACCOUNT_ID ?? "").trim();

  const cfBaseUrl = cfAccountId
    ? sanitizeBaseUrl(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfAccountId)}/ai/v1`)
    : "";

  return [
    {
      providerKey: "gemini",
      displayName: "Google Gemini",
      apiKey: geminiKey,
      model: (process.env.GEMINI_MODEL ?? "gemini-2.5-flash").trim(),
      baseUrl: sanitizeBaseUrl(
        process.env.GEMINI_BASE_URL ?? "https://generativelanguage.googleapis.com/v1beta/openai",
      ),
      configured: Boolean(geminiKey),
    },
    {
      providerKey: "groq",
      displayName: "GroqCloud",
      apiKey: groqKey,
      model: (process.env.GROQ_MODEL ?? "openai/gpt-oss-20b").trim(),
      baseUrl: sanitizeBaseUrl(process.env.GROQ_BASE_URL ?? "https://api.groq.com/openai/v1"),
      configured: Boolean(groqKey),
    },
    {
      providerKey: "openrouter",
      displayName: "OpenRouter",
      apiKey: openrouterKey,
      model: (process.env.OPENROUTER_MODEL ?? "openrouter/free").trim(),
      baseUrl: sanitizeBaseUrl(process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1"),
      configured: Boolean(openrouterKey),
      extraHeaders: {
        "HTTP-Referer": (process.env.APP_ORIGIN ?? "http://localhost:3000").trim(),
        "X-Title": "AlgoArenaAI",
      },
    },
    {
      providerKey: "mistral",
      displayName: "Mistral AI",
      apiKey: mistralKey,
      model: (process.env.MISTRAL_MODEL ?? "mistral-small-latest").trim(),
      baseUrl: sanitizeBaseUrl(process.env.MISTRAL_BASE_URL ?? "https://api.mistral.ai/v1"),
      configured: Boolean(mistralKey),
    },
    {
      providerKey: "voyage",
      displayName: "Voyage AI (Embeddings)",
      apiKey: voyageKey,
      model: (process.env.VOYAGE_MODEL ?? "voyage-3-lite").trim(),
      baseUrl: sanitizeBaseUrl(process.env.VOYAGE_BASE_URL ?? "https://api.voyageai.com/v1"),
      configured: Boolean(voyageKey),
    },
    {
      providerKey: "cloudflare",
      displayName: "Cloudflare Workers AI",
      apiKey: cfToken,
      model: (process.env.CLOUDFLARE_AI_MODEL ?? "@cf/meta/llama-3.1-8b-instruct").trim(),
      baseUrl: cfBaseUrl,
      configured: Boolean(cfToken && cfBaseUrl),
    },
    {
      providerKey: "primary",
      displayName: "Primary Configured Provider",
      apiKey: primaryKey,
      model: primaryModel,
      baseUrl: primaryBaseUrl,
      configured: Boolean(
        primarySupported &&
          primaryKey &&
          primaryModel &&
          primaryBaseUrl &&
          !primaryLooksMismatchedOpenAi,
      ),
    },
  ];
}
