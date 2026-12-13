"use client";

import { useState } from "react";
import { MarkdownRenderer } from "../../../components/markdown-renderer";
import type { PublicProblem } from "../../../lib/problems-api";

type ExplanationMode = "INTUITION" | "EXAMPLE_WALKTHROUGH" | "CONSTRAINTS" | "PATTERN_COMPLEXITY";
type ExplanationLanguage = "CPP" | "PYTHON" | "JAVASCRIPT" | "JAVA";
type ExplanationResponse = {
  mode: ExplanationMode;
  label: string;
  explanation: string;
  provider?: string;
  model?: string;
};

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

const MODES: { value: ExplanationMode; label: string; description: string }[] = [
  { value: "INTUITION", label: "Intuition", description: "Understand what the problem is really asking." },
  { value: "EXAMPLE_WALKTHROUGH", label: "Example walkthrough", description: "Trace the supplied example step by step." },
  { value: "CONSTRAINTS", label: "Constraints & edge cases", description: "Translate limits into design choices and checks." },
  { value: "PATTERN_COMPLEXITY", label: "Pattern & complexity", description: "Understand the likely pattern and complexity." },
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
  if (status === 504) return "AI provider is taking too long to respond. Please try again.";
  return `Explanation request failed (${status}). Please retry.`;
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

export function AiExplanationPanel({
  problem,
  language,
  code,
}: {
  problem: PublicProblem;
  language: ExplanationLanguage;
  code: string;
}) {
  const [mode, setMode] = useState<ExplanationMode>("INTUITION");
  const [explanations, setExplanations] = useState<Partial<Record<ExplanationMode, string>>>({});
  const [loadingMode, setLoadingMode] = useState<ExplanationMode | null>(null);
  const [error, setError] = useState("");

  async function requestExplanation() {
    if (loadingMode) return;
    setLoadingMode(mode);
    setError("");

    const payload = {
      problemSlug: problem.slug,
      problemTitle: problem.title,
      problemStatement: problem.statement.slice(0, 3_500),
      problemConstraints: constraintsContext(problem),
      examples: examplesContext(problem),
      mode,
      language,
      currentCode: code.slice(0, 1_800),
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 105_000);
    try {
      const response = await fetch(`${API_BASE_URL}/ai/explanations`, {
        method: "POST",
        credentials: "include",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(getApiError(result, response.status));
      if (!isRecord(result) || !isRecord(result.data)) {
        throw new Error("Backend returned an invalid explanation response.");
      }
      const data = result.data as unknown as ExplanationResponse;
      if (data.mode !== mode || typeof data.explanation !== "string" || !data.explanation.trim()) {
        throw new Error("Explanation response is incomplete.");
      }
      setExplanations((current) => ({ ...current, [mode]: data.explanation }));
    } catch (caught) {
      const message = caught instanceof Error && caught.name === "AbortError"
        ? "Explanation request timed out. Please try again."
        : caught instanceof Error
          ? caught.message
          : "Could not generate explanation. Please try again.";
      setError(message);
    } finally {
      clearTimeout(timeout);
      setLoadingMode(null);
    }
  }

  return (
    <section aria-labelledby="ai-explanation-heading" className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">AI learning assistant</p>
        <h2 id="ai-explanation-heading" className="mt-1 text-xl font-semibold tracking-tight">Understand the problem</h2>
        <p className="mt-1 text-sm leading-6 text-muted">Choose an explanation mode. Each mode is generated separately so you can focus on one concept at a time.</p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="Explanation mode">
        {MODES.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={mode === item.value}
            disabled={loadingMode !== null}
            onClick={() => { setMode(item.value); setError(""); }}
            className={`rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:opacity-60 ${mode === item.value ? "border-accent bg-accent/5" : "border-border hover:bg-surface-muted"}`}
          >
            <span className="block text-sm font-semibold">{item.label}</span>
            <span className="mt-1 block text-xs leading-5 text-muted">{item.description}</span>
            {explanations[item.value] && <span className="mt-2 inline-block text-xs font-medium text-emerald-700 dark:text-emerald-300">Generated this session</span>}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</p>}

      {explanations[mode] && (
        <div className="rounded-xl border border-border bg-surface-muted/40 p-4">
          <h3 className="text-sm font-semibold">{MODES.find((item) => item.value === mode)?.label}</h3>
          <MarkdownRenderer content={explanations[mode] ?? ""} className="mt-3 space-y-3 text-sm leading-6 text-foreground" />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void requestExplanation()}
          disabled={loadingMode !== null}
          className="inline-flex items-center justify-center rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-wait disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          {loadingMode === mode ? "Generating explanation..." : explanations[mode] ? "Regenerate explanation" : "Explain this problem"}
        </button>
        {Object.keys(explanations).length > 0 && (
          <button type="button" disabled={loadingMode !== null} onClick={() => { setExplanations({}); setError(""); }} className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium transition hover:bg-surface-muted disabled:opacity-50">
            Clear explanations
          </button>
        )}
      </div>

      <p className="text-xs leading-5 text-muted">Privacy: the problem statement, constraints, up to two examples, language, and up to 1,800 characters of editor code are sent to the configured AI provider. Results remain in this page session and are not saved to the SkillDrillCode database.</p>
    </section>
  );
}
