"use client";

import { useState } from "react";
import { MarkdownRenderer } from "../../../components/markdown-renderer";
import type { PublicProblem } from "../../../lib/problems-api";

type ReviewLanguage = "CPP" | "PYTHON" | "JAVASCRIPT" | "JAVA";
type OptimizationRecord = {
  id: string;
  problemSlug: string;
  problemTitle: string;
  language: ReviewLanguage;
  review: string;
  provider: string;
  model: string;
  promptVersion: string;
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
  createdAt: string;
};

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getApiError(payload: unknown, status: number): string {
  if (isRecord(payload)) {
    const error = isRecord(payload.error) ? payload.error : undefined;
    if (error && typeof error.message === "string") return error.message;
    if (typeof payload.message === "string") return payload.message;
  }
  if (status === 401) return "Your login session has expired. Please sign in again and retry.";
  if (status === 429) return "AI request limit reached. Please retry in a moment.";
  if (status === 503) return "AI provider is currently unavailable or not configured.";
  if (status === 504) return "AI provider is taking too long to respond. Please try again.";
  return `Optimization review request failed (${status}). Please retry.`;
}

function constraintsContext(problem: PublicProblem): string {
  return problem.constraints.map((item) => `${item.label}: ${item.description}`).join("\n").slice(0, 700);
}

function examplesContext(problem: PublicProblem): string {
  return problem.examples.slice(0, 2).map((item) => `Input: ${item.input}\nOutput: ${item.output}${item.explanation ? `\nExplanation: ${item.explanation}` : ""}`).join("\n\n").slice(0, 1_000);
}

function isOptimizationRecord(value: unknown): value is OptimizationRecord {
  return isRecord(value)
    && typeof value.id === "string"
    && typeof value.problemSlug === "string"
    && typeof value.problemTitle === "string"
    && typeof value.language === "string"
    && typeof value.review === "string"
    && typeof value.provider === "string"
    && typeof value.model === "string"
    && typeof value.promptVersion === "string"
    && typeof value.createdAt === "string";
}

export function AiOptimizationReviewPanel({
  problem,
  language,
  code,
}: {
  problem: PublicProblem;
  language: ReviewLanguage;
  code: string;
}) {
  const [review, setReview] = useState<OptimizationRecord | null>(null);
  const [history, setHistory] = useState<OptimizationRecord[]>([]);
  const [loadingReview, setLoadingReview] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState("");

  async function requestReview() {
    if (loadingReview) return;
    if (!code.trim()) {
      setError("Write your solution in the editor first, then request an optimization review.");
      return;
    }
    setLoadingReview(true);
    setError("");
    const payload = {
      problemSlug: problem.slug,
      problemTitle: problem.title.slice(0, 180),
      problemStatement: problem.statement.slice(0, 3_000),
      problemConstraints: constraintsContext(problem),
      examples: examplesContext(problem),
      language,
      currentCode: code.slice(0, 6_000),
    };
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 105_000);
    try {
      const response = await fetch(`${API_BASE_URL}/ai/optimization-reviews`, {
        method: "POST",
        credentials: "include",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(getApiError(result, response.status));
      const data = isRecord(result) && isRecord(result.data) ? result.data : null;
      if (!isOptimizationRecord(data)) throw new Error("Backend returned an invalid optimization review response.");
      setReview(data);
      setHistory((current) => [data, ...current.filter((item) => item.id !== data.id)].slice(0, 20));
    } catch (caught) {
      const message = caught instanceof Error && caught.name === "AbortError"
        ? "Optimization review request timed out. Please try again."
        : caught instanceof Error ? caught.message : "Could not generate optimization review. Please try again.";
      setError(message);
    } finally {
      clearTimeout(timeout);
      setLoadingReview(false);
    }
  }

  async function loadHistory() {
    if (loadingHistory) return;
    setLoadingHistory(true);
    setError("");
    try {
      const response = await fetch(
        `${API_BASE_URL}/ai/optimization-reviews?problemSlug=${encodeURIComponent(problem.slug)}`,
        { method: "GET", credentials: "include", headers: { Accept: "application/json" } },
      );
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(getApiError(result, response.status));
      const data = isRecord(result) && isRecord(result.data) ? result.data : null;
      const records = data && Array.isArray(data.reviews) ? data.reviews.filter(isOptimizationRecord) : null;
      if (!records) throw new Error("Backend returned an invalid optimization history response.");
      setHistory(records);
      if (records.length > 0 && !review) setReview(records[0]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load optimization history.");
    } finally {
      setLoadingHistory(false);
    }
  }

  return (
    <section aria-labelledby="ai-optimization-review-heading" className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">AI optimization coach</p>
        <h2 id="ai-optimization-review-heading" className="mt-1 text-xl font-semibold tracking-tight">Optimize & explain your solution</h2>
        <p className="mt-1 text-sm leading-6 text-muted">Explore algorithm alternatives, correctness-preserving refactors, complexity trade-offs, and how to explain your approach in an interview.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <span className="rounded-full border border-border px-2.5 py-1">Language: {language}</span>
        <span className="rounded-full border border-border px-2.5 py-1">Code sent: up to 6,000 characters</span>
      </div>
      {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
      {review && (
        <article className="space-y-3 rounded-xl border border-border bg-surface-muted/40 p-4" aria-live="polite">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">Optimization review</h3>
              <p className="mt-1 text-xs text-muted">{new Date(review.createdAt).toLocaleString()} · {review.model}</p>
            </div>
            {review.totalTokens !== null && <span className="text-xs text-muted">{review.totalTokens} tokens</span>}
          </div>
          <MarkdownRenderer content={review.review} />
        </article>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void requestReview()} disabled={loadingReview || loadingHistory || !code.trim()} className="inline-flex items-center justify-center rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-wait disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          {loadingReview ? "Analyzing trade-offs..." : review ? "Review optimization again" : "Review optimization"}
        </button>
        <button type="button" onClick={() => void loadHistory()} disabled={loadingReview || loadingHistory} className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium transition hover:bg-surface-muted disabled:opacity-50">
          {loadingHistory ? "Loading history..." : "Load optimization history"}
        </button>
      </div>
      {history.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Recent optimization reviews</h3>
          <ul className="space-y-2">
            {history.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => { setReview(item); setError(""); }} aria-current={review?.id === item.id ? "true" : undefined} className={`w-full rounded-lg border px-3 py-2 text-left text-sm transition ${review?.id === item.id ? "border-accent bg-accent/5" : "border-border hover:bg-surface-muted"}`}>
                  <span className="block font-medium">{item.language} · {new Date(item.createdAt).toLocaleString()}</span>
                  <span className="mt-1 block text-xs text-muted">{item.model} · {item.promptVersion}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs leading-5 text-muted">Privacy: problem context and up to 6,000 characters of editor code are sent to the configured AI provider. The code snapshot and review are saved to your private account history. Suggestions are not benchmark results; verify correctness and run tests before adopting any change.</p>
    </section>
  );
}
