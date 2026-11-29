"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface BuilderStepSpec {
  stepIndex: number;
  title: string;
  objective: string;
  checkpointCriteria: string;
  starterCode: string;
  sampleTestCode: string;
}

interface BuilderProjectSpec {
  version: string;
  slug: string;
  title: string;
  level: string;
  steps: BuilderStepSpec[];
}

interface BuilderRunResult {
  passed: boolean;
  logs: string[];
  returnValue: string;
  error?: string;
  durationMs: number;
}

interface BuilderAiReview {
  score: number;
  verdict: "READY" | "NEEDS_REFINEMENT";
  strengths: string[];
  suggestions: string[];
  summary: string;
  providerUsed: string;
}

interface ProjectBuildSession {
  id: string;
  projectSlug: string;
  title: string;
  currentStep: number;
  completedStepsJson: number[];
  codeByStepJson: Record<string, string>;
  lastRunOutputJson: BuilderRunResult | null;
  aiReviewJson: BuilderAiReview | null;
  status: string;
}

const PROJECT_OPTIONS = [
  { slug: "lru-cache-engine", label: "LRU Cache Engine" },
  { slug: "autocomplete-search-trie", label: "Autocomplete Search Trie" },
  { slug: "expression-ast-parser", label: "Expression & Rule AST Evaluator" },
  { slug: "rate-limiter-gateway", label: "Sliding Window Rate Limiter" },
  { slug: "task-dependency-scheduler", label: "DAG Task Dependency Scheduler" },
  { slug: "route-pathfinder-engine", label: "Route Pathfinder & Dispatch Engine" },
  { slug: "log-structured-search-index", label: "Mini Log-Structured Search Index" },
  { slug: "consistent-hash-ring", label: "Distributed Consistent Hash Ring" },
];

export function BuilderClient() {
  const [slug, setSlug] = useState("lru-cache-engine");
  const [spec, setSpec] = useState<BuilderProjectSpec | null>(null);
  const [session, setSession] = useState<ProjectBuildSession | null>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [code, setCode] = useState("");
  const [runResult, setRunResult] = useState<BuilderRunResult | null>(null);
  const [aiReview, setAiReview] = useState<BuilderAiReview | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("slug");
      if (q) setSlug(q);
    }
  }, []);

  const loadBuilder = useCallback(async (targetSlug: string) => {
    setLoading(true);
    setError(null);
    setStatus(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/projects/${encodeURIComponent(targetSlug)}/builder`,
        { credentials: "include" },
      );
      if (!res.ok) {
        throw new Error(`Sign in to open project builder (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      const loadedSpec: BuilderProjectSpec | null = payload?.spec ?? null;
      const loadedSession: ProjectBuildSession | null = payload?.session ?? null;
      setSpec(loadedSpec);
      setSession(loadedSession);
      if (loadedSpec && loadedSession) {
        const idx = loadedSession.currentStep ?? 0;
        setActiveStep(idx);
        const savedCode =
          loadedSession.codeByStepJson?.[String(idx)] ??
          loadedSpec.steps[idx]?.starterCode ??
          "";
        setCode(savedCode);
        setRunResult(loadedSession.lastRunOutputJson ?? null);
        setAiReview(loadedSession.aiReviewJson ?? null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load project builder.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBuilder(slug);
  }, [slug, loadBuilder]);

  const handleSelectStep = (idx: number) => {
    setActiveStep(idx);
    const saved =
      session?.codeByStepJson?.[String(idx)] ??
      spec?.steps[idx]?.starterCode ??
      "";
    setCode(saved);
    setStatus(null);
  };

  const handleSaveCheckpoint = async (markCompleted: boolean) => {
    if (saving) return;
    setSaving(true);
    setError(null);
    setStatus(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/projects/${encodeURIComponent(slug)}/builder/checkpoint`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ stepIndex: activeStep, code, markCompleted }),
        },
      );
      if (!res.ok) throw new Error(`Checkpoint save failed (${res.status})`);
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.session) {
        setSession(payload.session);
      }
      setStatus(
        markCompleted
          ? `Step ${activeStep + 1} marked complete and saved.`
          : `Step ${activeStep + 1} draft saved.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save checkpoint.");
    } finally {
      setSaving(false);
    }
  };

  const handleRunAndReview = async () => {
    if (running) return;
    setRunning(true);
    setError(null);
    setStatus(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/projects/${encodeURIComponent(slug)}/builder/run-review`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ stepIndex: activeStep, code }),
        },
      );
      if (!res.ok) throw new Error(`Run & review failed (${res.status})`);
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      setRunResult(payload?.runResult ?? null);
      setAiReview(payload?.aiReview ?? null);
      if (payload?.session) setSession(payload.session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run & review.");
    } finally {
      setRunning(false);
    }
  };

  const currentStepSpec = spec?.steps[activeStep] ?? null;
  const completedSet = new Set(session?.completedStepsJson ?? []);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Step-by-Step Project Builder
          </h1>
          <p className="mt-1 text-sm text-muted">
            Build each DSA milestone incrementally with persistent checkpoints,
            sandboxed run & inspect, and AI code review.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/projects"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            All Projects
          </Link>
          <Link
            href={`/projects/architecture?slug=${encodeURIComponent(slug)}`}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            View Architecture
          </Link>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4">
        <div className="flex items-center gap-3">
          <label
            htmlFor="builder-project-select"
            className="text-xs font-medium text-muted"
          >
            Project
          </label>
          <select
            id="builder-project-select"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
          >
            {PROJECT_OPTIONS.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        {session && (
          <div className="flex items-center gap-2 text-xs text-muted tabular-nums">
            <span>
              Checkpoints: {completedSet.size}/{spec?.steps.length ?? 0}
            </span>
            <span className="rounded border border-border bg-surface-muted px-2 py-0.5 font-medium text-foreground">
              {session.status}
            </span>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm text-foreground">
          {error}
        </div>
      )}
      {status && (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm text-foreground">
          {status}
        </div>
      )}

      {loading || !spec || !currentStepSpec ? (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
          Loading project builder...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Step Checkpoints Sidebar */}
          <aside className="flex flex-col gap-3 lg:col-span-4">
            <div className="rounded-xl border border-border bg-surface p-4">
              <h2 className="text-base font-semibold text-foreground">
                Build Checkpoints
              </h2>
              <div className="mt-3 flex flex-col gap-2">
                {spec.steps.map((s) => {
                  const isActive = s.stepIndex === activeStep;
                  const isDone = completedSet.has(s.stepIndex);
                  return (
                    <button
                      key={s.stepIndex}
                      type="button"
                      onClick={() => handleSelectStep(s.stepIndex)}
                      className={`flex flex-col gap-1 rounded-lg border p-3 text-left transition ${
                        isActive
                          ? "border-accent bg-surface-muted"
                          : "border-border bg-surface hover:bg-surface-muted"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground">
                          {s.title}
                        </span>
                        <span className="rounded border border-border bg-surface px-1.5 py-0.5 text-xs text-muted">
                          {isDone ? "Done" : "Pending"}
                        </span>
                      </div>
                      <p className="text-xs text-muted">{s.objective}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {aiReview && (
              <div className="rounded-xl border border-border bg-surface p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    AI Code Review
                  </h3>
                  <span className="rounded border border-border bg-surface-muted px-2 py-0.5 text-xs font-semibold text-foreground tabular-nums">
                    {aiReview.score}/100
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  {aiReview.summary}
                </p>
                {aiReview.strengths.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-foreground">
                    {aiReview.strengths.map((st, idx) => (
                      <li key={idx}>{st}</li>
                    ))}
                  </ul>
                )}
                {aiReview.suggestions.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted">
                    {aiReview.suggestions.map((sg, idx) => (
                      <li key={idx}>{sg}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </aside>

          {/* Code Editor + Run & Inspect */}
          <section className="flex flex-col gap-4 lg:col-span-8">
            <div className="rounded-xl border border-border bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-foreground">
                    {currentStepSpec.title}
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Checkpoint: {currentStepSpec.checkpointCriteria}
                  </p>
                </div>
              </div>

              <textarea
                rows={14}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                spellCheck={false}
                className="mt-3 w-full rounded-lg border border-border bg-surface-muted p-3 font-mono text-xs leading-relaxed text-foreground outline-none focus:border-accent"
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveCheckpoint(false)}
                    disabled={saving}
                    className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs font-medium text-foreground transition hover:bg-surface disabled:opacity-50"
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveCheckpoint(true)}
                    disabled={saving}
                    className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs font-medium text-foreground transition hover:bg-surface disabled:opacity-50"
                  >
                    Mark Checkpoint Done
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => void handleRunAndReview()}
                  disabled={running}
                  className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-50"
                >
                  {running ? "Running & Reviewing..." : "Run, Inspect & AI Review"}
                </button>
              </div>
            </div>

            {runResult && (
              <div className="rounded-xl border border-border bg-surface p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    Run & Inspect Output
                  </h3>
                  <span className="rounded border border-border bg-surface-muted px-2 py-0.5 text-xs font-medium text-foreground tabular-nums">
                    {runResult.passed ? "PASSED" : "FAILED"} ·{" "}
                    {runResult.durationMs}ms
                  </span>
                </div>
                {runResult.error && (
                  <p className="mt-2 text-xs text-foreground">
                    Error: {runResult.error}
                  </p>
                )}
                <pre className="mt-2 overflow-x-auto rounded-lg border border-border bg-surface-muted p-3 font-mono text-xs text-foreground">
                  {runResult.logs.length > 0
                    ? runResult.logs.join("\n")
                    : `Return value: ${runResult.returnValue}`}
                </pre>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
