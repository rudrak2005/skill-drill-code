# Architecture & Multi-Provider AI Gateway

## Separation of Concerns
- **Feature A (`company-bank`)**: Candidate-reported and source-verified company interview intelligence.
- **Feature B (`question-generation`)**: Autonomous original variant generation, validation, scheduling, and publishing.

## Multi-Provider AI Gateway (`apps/api/src/modules/ai-gateway/`)
- **Registry**: `ai-provider-registry.ts` supports `gemini`, `groq`, `openrouter`, `mistral`, `cohere`, `cloudflare`, and `primary` (`AI_PROVIDER`/`AI_API_KEY`).
- **Task Routing**:
  - `research_extraction`: Gemini -> Groq -> OpenRouter -> Primary
  - `variant_generation` / `sql_generation` / `engineering_lab`: Gemini -> Mistral -> OpenRouter -> Primary
  - `difficulty_classification` / `subject_classification`: Groq -> Gemini / Cloudflare -> OpenRouter -> Primary
  - `duplicate_detection`: Cohere -> Cloudflare -> Gemini -> Groq -> Primary
- **Resilience**: Automatic fallback across configured, enabled, within-quota providers; deterministic fallback templates when all external providers are unavailable.
