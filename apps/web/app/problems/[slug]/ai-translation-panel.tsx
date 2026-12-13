"use client";

import { useState } from "react";
import { MarkdownRenderer } from "../../../components/markdown-renderer";
import type { PublicProblem } from "../../../lib/problems-api";

type TranslationTarget = "ENGLISH" | "HINDI" | "HINGLISH";
type TranslationResponse = {
  targetLanguage: TranslationTarget;
  targetLabel: string;
  translation: string;
  promptVersion: string;
  cache: { hit: boolean; ttlSeconds: number };
  provider?: string;
  model?: string;
};

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

const TARGETS: { value: TranslationTarget; label: string; description: string }[] = [
  { value: "ENGLISH", label: "English", description: "Clear, learner-friendly English." },
  { value: "HINDI", label: "Hindi", description: "Natural Hindi in Devanagari script." },
  { value: "HINGLISH", label: "Hinglish", description: "Hindi in Roman script with English tech terms." },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getApiError(payload: unknown, status: number): string {
  if (isRecord(payload)) {
    const error = isRecord(payload.error) ? payload.error : undefined;
    if (error && typeof error.message === "string") return error.message;
    if (typeof payload.message === "string") return payload.message;
  }
  if (status === 401) return "Session expired. Please sign in again and retry.";
  if (status === 429) return "AI request limit reached. Please retry in a moment.";
  if (status === 503) return "AI provider is currently unavailable or not configured.";
  if (status === 504) return "Translation provider is taking too long to respond. Please try again.";
  return `Translation request failed (${status}). Please retry.`;
}

function constraintsContext(problem: PublicProblem): string {
  return problem.constraints
    .map((item) => `${item.label}: ${item.description}`)
    .join("\n")
    .slice(0, 1_000);
}

function examplesContext(problem: PublicProblem): string {
  return problem.examples.slice(0, 2).map((example, index) => [
    `Example ${index + 1}`,
    `Input:\n${example.input}`,
    `Output:\n${example.output}`,
    example.explanation ? `Explanation:\n${example.explanation}` : "",
  ].filter(Boolean).join("\n\n")).join("\n\n---\n\n").slice(0, 1_400);
}

export function AiTranslationPanel({ problem }: { problem: PublicProblem }) {
  const [targetLanguage, setTargetLanguage] = useState<TranslationTarget>("HINGLISH");
  const [translations, setTranslations] = useState<Partial<Record<TranslationTarget, TranslationResponse>>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function translateProblem() {
    if (loading) return;
    setLoading(true);
    setError("");

    const payload = {
      problemSlug: problem.slug,
      problemTitle: problem.title.slice(0, 180),
      problemStatement: problem.statement.slice(0, 3_500),
      problemConstraints: constraintsContext(problem),
      examples: examplesContext(problem),
      targetLanguage,
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 105_000);
    try {
      const response = await fetch(`${API_BASE_URL}/ai/translations`, {
        method: "POST",
        credentials: "include",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(getApiError(result, response.status));
      if (!isRecord(result) || !isRecord(result.data)) {
        throw new Error("Backend returned an invalid translation response.");
      }
      const data = result.data as unknown as TranslationResponse;
      if (data.targetLanguage !== targetLanguage || typeof data.translation !== "string" || !data.translation.trim()) {
        throw new Error("Translation response is incomplete.");
      }
      setTranslations((current) => ({ ...current, [targetLanguage]: data }));
    } catch (caught) {
      const message = caught instanceof Error && caught.name === "AbortError"
        ? "Translation request timed out. Please try again."
        : caught instanceof Error
          ? caught.message
          : "Could not generate translation. Please try again.";
      setError(message);
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  }

  const shown = translations[targetLanguage];

  return (
    <section aria-labelledby="ai-translation-heading" className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">AI language assistant</p>
        <h2 id="ai-translation-heading" className="mt-1 text-xl font-semibold tracking-tight">Translate this problem</h2>
        <p className="mt-1 text-sm leading-6 text-muted">Understand the problem statement, constraints, and examples in your preferred language. Protected markers are used to preserve code and mathematical notation.</p>
      </div>

      <div className="grid gap-2 sm:grid-cols-3" role="group" aria-label="Translation language">
        {TARGETS.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={targetLanguage === item.value}
            disabled={loading}
            onClick={() => { setTargetLanguage(item.value); setError(""); }}
            className={`rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:opacity-60 ${targetLanguage === item.value ? "border-accent bg-accent/5" : "border-border hover:bg-surface-muted"}`}
          >
            <span className="block text-sm font-semibold">{item.label}</span>
            <span className="mt-1 block text-xs leading-5 text-muted">{item.description}</span>
            {translations[item.value] && <span className="mt-2 inline-block text-xs font-medium text-emerald-700 dark:text-emerald-300">Translated this session</span>}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</p>}

      {shown && (
        <div className="rounded-xl border border-border bg-surface-muted/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">{shown.targetLabel} translation</h3>
            <span className="text-xs text-muted">{shown.promptVersion} · {shown.cache.hit ? `Cache hit (${shown.cache.ttlSeconds / 60} min TTL)` : "Fresh translation"}</span>
          </div>
          <MarkdownRenderer content={shown.translation} className="mt-3 space-y-3 text-sm leading-6 text-foreground" />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void translateProblem()}
          disabled={loading}
          className="inline-flex items-center justify-center rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-wait disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          {loading ? "Translating problem..." : shown ? "Translate again" : "Translate problem"}
        </button>
      </div>

      <p className="text-xs leading-5 text-muted">Privacy: only the published problem title, statement, constraints, and up to two examples are sent to the configured AI provider. Editor code and account data are not sent. Results are held in this page session; translations are cached in server memory for 15 minutes using a versioned key and are not persisted to the database.</p>
    </section>
  );
}
