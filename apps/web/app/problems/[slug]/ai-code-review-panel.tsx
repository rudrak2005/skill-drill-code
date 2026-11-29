"use client";

import { useState } from "react";
import type { PublicProblem } from "../../../lib/problems-api";

type ReviewLanguage = "CPP" | "PYTHON" | "JAVASCRIPT" | "JAVA";
type CodeReviewRecord = {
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
  if (status === 401) return "Login session expire ho gaya hai. Dobara login karke try karo.";
  if (status === 429) return "AI request limit reach ho gayi hai. Thodi der baad retry karo.";
  if (status === 503) return "AI provider abhi available ya configured nahi hai.";
  if (status === 504) return "AI provider response dene mein time le raha hai. Dobara try karo.";
  return `Code review request failed (${status}). Please retry.`;
}

function constraintsContext(problem: PublicProblem): string {
  return problem.constraints
    .map((item) => `${item.label}: ${item.description}`)
    .join("\n")
    .slice(0, 700);
}

function examplesContext(problem: PublicProblem): string {
  return problem.examples.slice(0, 2).map((example, index) => [
    `Example ${index + 1}`,
    `Input:\n${example.input}`,
    `Output:\n${example.output}`,
    example.explanation ? `Explanation:\n${example.explanation}` : "",
  ].filter(Boolean).join("\n\n")).join("\n\n---\n\n").slice(0, 1_000);
}

function isCodeReviewRecord(value: unknown): value is CodeReviewRecord {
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

export function AiCodeReviewPanel({
  problem,
  language,
  code,
}: {
  problem: PublicProblem;
  language: ReviewLanguage;
  code: string;
}) {
  const [review, setReview] = useState<CodeReviewRecord | null>(null);
  const [history, setHistory] = useState<CodeReviewRecord[]>([]);
  const [loadingReview, setLoadingReview] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState("");

  async function requestReview() {
    if (loadingReview) return;
    if (!code.trim()) {
      setError("Pehle editor mein apna solution likho, phir code review request karo.");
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
      currentCode: code.slice(0, 5_000),
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 105_000);
    try {
      const response = await fetch(`${API_BASE_URL}/ai/code-reviews`, {
        method: "POST",
        credentials: "include",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(getApiError(result, response.status));
      const data = isRecord(result) && isRecord(result.data) ? result.data : null;
      if (!isCodeReviewRecord(data)) throw new Error("Backend ne invalid code review response return kiya.");
      setReview(data);
      setHistory((current) => [data, ...current.filter((item) => item.id !== data.id)].slice(0, 20));
    } catch (caught) {
      const message = caught instanceof Error && caught.name === "AbortError"
        ? "Code review request time out ho gayi. Dobara try karo."
        : caught instanceof Error
          ? caught.message
          : "Code review generate nahi ho paya. Dobara try karo.";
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
        `${API_BASE_URL}/ai/code-reviews?problemSlug=${encodeURIComponent(problem.slug)}`,
        { method: "GET", credentials: "include", headers: { Accept: "application/json" } },
      );
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(getApiError(result, response.status));
      const data = isRecord(result) && isRecord(result.data) ? result.data : null;
      const records = data && Array.isArray(data.reviews) ? data.reviews.filter(isCodeReviewRecord) : null;
      if (!records) throw new Error("Backend ne invalid review history return ki.");
      setHistory(records);
      if (records.length > 0 && !review) setReview(records[0]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Review history load nahi ho payi.");
    } finally {
      setLoadingHistory(false);
    }
  }

  return (
    <section aria-labelledby="ai-code-review-heading" className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">AI code quality assistant</p>
        <h2 id="ai-code-review-heading" className="mt-1 text-xl font-semibold tracking-tight">Review your solution</h2>
        <p className="mt-1 text-sm leading-6 text-muted">Get focused feedback on correctness, likely bugs, edge cases, complexity, quality, and readability. This is static advice—not a verdict from running your code.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <span className="rounded-full border border-border px-2.5 py-1">Language: {language}</span>
        <span className="rounded-full border border-border px-2.5 py-1">Code sent: up to 5,000 characters</span>
      </div>

      {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</p>}

      {review && (
        <article className="space-y-3 rounded-xl border border-border bg-surface-muted/40 p-4" aria-live="polite">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">Code review</h3>
              <p className="mt-1 text-xs text-muted">{new Date(review.createdAt).toLocaleString()} · {review.model}</p>
            </div>
            {review.totalTokens !== null && <span className="text-xs text-muted">{review.totalTokens} tokens</span>}
          </div>
          <div className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground">{review.review}</div>
        </article>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void requestReview()}
          disabled={loadingReview || loadingHistory || !code.trim()}
          className="inline-flex items-center justify-center rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-wait disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          {loadingReview ? "Reviewing code..." : review ? "Review current code again" : "Review current code"}
        </button>
        <button
          type="button"
          onClick={() => void loadHistory()}
          disabled={loadingReview || loadingHistory}
          className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium transition hover:bg-surface-muted disabled:opacity-50"
        >
          {loadingHistory ? "Loading history..." : "Load review history"}
        </button>
      </div>

      {history.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Recent reviews for this problem</h3>
          <ul className="space-y-2">
            {history.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => { setReview(item); setError(""); }}
                  aria-current={review?.id === item.id ? "true" : undefined}
                  className={`w-full rounded-lg border px-3 py-2 text-left text-sm transition ${review?.id === item.id ? "border-accent bg-accent/5" : "border-border hover:bg-surface-muted"}`}
                >
                  <span className="block font-medium">{item.language} · {new Date(item.createdAt).toLocaleString()}</span>
                  <span className="mt-1 block text-xs text-muted">{item.model} · {item.promptVersion}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-xs leading-5 text-muted">Privacy: the problem context and up to 5,000 characters of editor code are sent to the configured AI provider. The code snapshot and review are saved to your private account history; history endpoints only return records belonging to your signed-in account. Verify suggestions yourself and run the solution against the problem tests.</p>
    </section>
  );
}
