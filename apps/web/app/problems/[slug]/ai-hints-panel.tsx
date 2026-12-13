"use client";

import { useState } from "react";
import { MarkdownRenderer } from "../../../components/markdown-renderer";
import type { PublicProblem } from "../../../lib/problems-api";

type HintStage = "DIRECTION" | "OBSERVATION" | "ALGORITHM" | "PSEUDOCODE";
type HintLanguage = "CPP" | "PYTHON" | "JAVASCRIPT" | "JAVA";

type HintStep = {
  value: HintStage;
  label: string;
  description: string;
};

type AiHintResponse = {
  stage: HintStage;
  label: string;
  hint: string;
  nextStage: HintStage | null;
  provider?: string;
  model?: string;
};

type HintContext = {
  language: HintLanguage;
  currentCode: string;
};

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

const HINT_STEPS: HintStep[] = [
  { value: "DIRECTION", label: "Direction", description: "Find a useful place to start." },
  { value: "OBSERVATION", label: "Observation", description: "Spot the invariant or key relationship." },
  { value: "ALGORITHM", label: "Algorithm", description: "Understand the approach in plain language." },
  { value: "PSEUDOCODE", label: "Pseudocode", description: "Reveal language-independent steps." },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function apiError(payload: unknown, status: number): string {
  if (isRecord(payload)) {
    const error = isRecord(payload.error) ? payload.error : undefined;
    if (error && typeof error.message === "string") return error.message;
    if (typeof payload.message === "string") return payload.message;
  }
  if (status === 401) return "Your login session has expired. Please sign in again and retry.";
  if (status === 429) return "Hint requests are temporarily rate-limited. Please try again in a minute.";
  if (status === 503) return "AI provider is currently unavailable or not configured.";
  return `Hint request failed (${status}). Please try again.`;
}

function makeConstraintContext(problem: PublicProblem): string {
  return problem.constraints
    .map((item) => `${item.label}: ${item.description}`)
    .join("\n")
    .slice(0, 1_000);
}

function makeExampleContext(problem: PublicProblem): string {
  const example = problem.examples[0];
  if (!example) return "";
  return [
    `Input:\n${example.input}`,
    `Output:\n${example.output}`,
    example.explanation ? `Explanation:\n${example.explanation}` : "",
  ].filter(Boolean).join("\n\n").slice(0, 500);
}

export function AiHintsPanel({
  problem,
  language,
  code,
}: {
  problem: PublicProblem;
  language: HintLanguage;
  code: string;
}) {
  const [hints, setHints] = useState<Partial<Record<HintStage, string>>>({});
  const [contextSnapshot, setContextSnapshot] = useState<HintContext | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const nextIndex = HINT_STEPS.findIndex((step) => !hints[step.value]);
  const nextStep = nextIndex >= 0 ? HINT_STEPS[nextIndex] : null;
  const revealedCount = HINT_STEPS.filter((step) => Boolean(hints[step.value])).length;

  async function requestNextHint() {
    if (!nextStep || busy) return;

    const context = contextSnapshot ?? {
      language,
      currentCode: code.slice(0, 1_800),
    };
    if (!contextSnapshot) setContextSnapshot(context);
    setBusy(true);
    setError("");

    const previousHints = HINT_STEPS.slice(0, nextIndex).map((step) =>
      `${step.label}: ${(hints[step.value] ?? "").slice(0, 620)}`.slice(0, 650),
    );
    const payload = {
      problemSlug: problem.slug,
      problemTitle: problem.title,
      problemStatement: problem.statement.slice(0, 3_500),
      problemConstraints: makeConstraintContext(problem),
      example: makeExampleContext(problem),
      stage: nextStep.value,
      language: context.language,
      currentCode: context.currentCode,
      previousHints,
    };

    try {
      const response = await fetch(`${API_BASE_URL}/ai/hints`, {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(apiError(result, response.status));
      if (!isRecord(result) || !isRecord(result.data)) {
        throw new Error("Backend returned an invalid AI hint response.");
      }

      const data = result.data as unknown as AiHintResponse;
      if (data.stage !== nextStep.value || typeof data.hint !== "string" || !data.hint.trim()) {
        throw new Error("Expected hint is missing in the backend response.");
      }
      setHints((current) => ({ ...current, [nextStep.value]: data.hint }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not generate hint. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function resetLadder() {
    if (busy) return;
    setHints({});
    setContextSnapshot(null);
    setError("");
  }

  return (
    <section aria-labelledby="ai-hints-heading" className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">AI learning assistant</p>
          <h2 id="ai-hints-heading" className="mt-1 text-xl font-semibold tracking-tight">Progressive hints</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted">
            Start with a small nudge. Reveal the next level only if needed—the full solution will not be shown all at once.
          </p>
        </div>
        <span className="rounded-full border border-border bg-surface-muted px-3 py-1 text-xs font-medium text-muted">
          {revealedCount} / {HINT_STEPS.length} revealed
        </span>
      </div>

      <ol className="space-y-3">
        {HINT_STEPS.map((step, index) => {
          const hint = hints[step.value];
          const locked = !hint && index > revealedCount;
          return (
            <li key={step.value} className={`rounded-xl border p-3 sm:p-4 ${hint ? "border-emerald-500/30 bg-emerald-500/5" : locked ? "border-border bg-surface-muted/40 opacity-70" : "border-accent/35 bg-surface"}`}>
              <div className="flex items-start gap-3">
                <span className={`grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold ${hint ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-surface-muted text-muted"}`}>
                  {hint ? "✓" : index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold">{step.label}</h3>
                    <span className="text-xs text-muted">{hint ? "Revealed" : locked ? "Locked" : "Next"}</span>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-muted">{step.description}</p>
                  {hint && (
                    <MarkdownRenderer content={hint} className="mt-3 space-y-3 text-sm leading-6 text-foreground" />
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</p>}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void requestNextHint()}
          disabled={busy || !nextStep}
          className="inline-flex items-center justify-center rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          {busy ? `Generating ${nextStep?.label ?? "hint"}...` : nextStep ? `Get ${nextStep.label}` : "All hints revealed"}
        </button>
        {revealedCount > 0 && (
          <button type="button" onClick={resetLadder} disabled={busy} className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium transition hover:bg-surface-muted disabled:opacity-50">
            Start over
          </button>
        )}
      </div>

      <p className="text-xs leading-5 text-muted">
        Privacy: the problem statement, constraints, first sample, and up to 1,800 characters of your editor code are sent to the configured AI provider. Hint history stays in this page session and is not saved to the SkillDrillCode database. Hints use the editor snapshot taken with the first hint; click Start over to refresh the context.
      </p>
    </section>
  );
}
