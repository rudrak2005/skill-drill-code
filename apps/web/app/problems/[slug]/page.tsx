
"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { formatPowersOfTen } from "../../../lib/format-math";
import { splitInputLines } from "../../../lib/simulation-example-parser";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import {
  getMyProblemProgress,
  getPublicProblem,
  listAllPublishedProblems,
  type ProblemSummary,
  type PublicProblem,
} from "../../../lib/problems-api";
import { ProblemWorkspace } from "./problem-workspace";
import { ProblemSubmissionHistory } from "./problem-submission-history";
import { ProblemStatementRenderer } from "./problem-statement-renderer";
function ContentSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-foreground">
        {title}
      </h2>
      <div className="mt-4 min-w-0">{children}</div>
    </section>
  );
}

export default function ProblemDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = params.slug;

  const [problem, setProblem] = useState<PublicProblem | null>(null);
  const [loadedSlug, setLoadedSlug] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [allProblems, setAllProblems] = useState<ProblemSummary[]>([]);
  const [solvedSlugs, setSolvedSlugs] = useState<Set<string>>(() => new Set());
  const [failedSlugs, setFailedSlugs] = useState<Set<string>>(() => new Set());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSearch, setDrawerSearch] = useState("");
  const [leftTab, setLeftTab] = useState<
    "description" | "examples" | "constraints" | "submissions"
  >("description");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  async function copySampleText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1600);
    } catch {
      // Ignore clipboard failures in restricted contexts.
    }
  }

  useEffect(() => {
    const controller = new AbortController();

    void getPublicProblem(slug, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;

        setProblem(result);
        setError(null);
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;

        setProblem(null);
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load this problem.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadedSlug(slug);
        }
      });

    return () => controller.abort();
  }, [slug, retryCount]);

  useEffect(() => {
    const controller = new AbortController();
    void listAllPublishedProblems(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setAllProblems(items);
        }
      })
      .catch(() => {
        // Non-blocking: drawer list is optional
      });

    void getMyProblemProgress(controller.signal)
      .then((progress) => {
        if (controller.signal.aborted) return;
        setSolvedSlugs(new Set(progress.solvedProblemSlugs));
        setFailedSlugs(new Set(progress.failedProblemSlugs ?? []));
      })
      .catch(() => {
        // Unauthenticated users won't have progress
      });

    return () => controller.abort();
  }, []);

  const currentIdx = useMemo(
    () => allProblems.findIndex((p) => p.slug === slug),
    [allProblems, slug],
  );
  const prevProblem = currentIdx > 0 ? allProblems[currentIdx - 1] : null;
  const nextProblem =
    currentIdx >= 0 && currentIdx < allProblems.length - 1
      ? allProblems[currentIdx + 1]
      : null;

  const filteredDrawerProblems = useMemo(() => {
    const q = drawerSearch.trim().toLowerCase();
    if (!q) return allProblems;
    return allProblems.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.difficulty.toLowerCase().includes(q) ||
        p.tags.some((t) => t.name.toLowerCase().includes(q)),
    );
  }, [allProblems, drawerSearch]);

  const loading = loadedSlug !== slug;

  if (loading) {
    return (
      <div
        role="status"
        className="mx-auto max-w-4xl py-16 text-center"
      >
        <div
          className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-border border-t-accent"
          aria-hidden="true"
        />
        <p className="mt-4 text-sm text-muted">
          Loading problem…
        </p>
      </div>
    );
  }

  if (error || !problem) {
    const isNotFound =
      error?.includes("404") ||
      error?.toLowerCase().includes("not found");

    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-border bg-surface p-8 text-center">
        <h1 className="text-2xl font-semibold">
          Problem unavailable
        </h1>

        <p
          role="status"
          className="mt-3 text-sm leading-6 text-muted"
        >
          {isNotFound
            ? "This problem does not exist or is not publicly available."
            : error || "This problem could not be found."}
        </p>

        {!isNotFound && (
          <button
            type="button"
            onClick={() => {
              setProblem(null);
              setError(null);
              setLoadedSlug(null);
              setRetryCount((count) => count + 1);
            }}
            className="mt-5 rounded-xl border border-border px-4 py-2 text-sm font-medium hover:bg-surface-muted"
          >
            Try again
          </button>
        )}

        <div>
          <Link
            href="/problems"
            className="mt-5 inline-flex rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:brightness-110"
          >
            Back to Problem Library
          </Link>
        </div>
      </div>
    );
  }

  return (
    <article className="mx-auto w-full max-w-[1440px] space-y-5 pb-12">
      {/* SQL-style Top Navigation Bar + Problem Drawer Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-surface px-4 py-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/problems"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-medium text-foreground transition hover:border-accent/50 hover:text-accent"
          >
            <span aria-hidden="true">←</span>
            <span>All Challenges</span>
          </Link>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-accent/40 bg-accent-soft/50 px-3 text-xs font-semibold text-accent transition hover:bg-accent-soft"
          >
            <span aria-hidden="true">☰</span>
            <span>DSA Problems ({allProblems.length || "…"})</span>
          </button>

          <button
            type="button"
            disabled={!prevProblem}
            onClick={() => prevProblem && router.push(`/problems/${encodeURIComponent(prevProblem.slug)}`)}
            className="inline-flex h-8 items-center rounded-full border border-border bg-background px-3 text-xs font-medium text-foreground transition hover:bg-surface-muted disabled:opacity-40"
          >
            ‹ Prev
          </button>
          <button
            type="button"
            disabled={!nextProblem}
            onClick={() => nextProblem && router.push(`/problems/${encodeURIComponent(nextProblem.slug)}`)}
            className="inline-flex h-8 items-center rounded-full border border-border bg-background px-3 text-xs font-medium text-foreground transition hover:bg-surface-muted disabled:opacity-40"
          >
            Next ›
          </button>
        </div>

        <span className="text-xs text-muted">
          {solvedSlugs.size} solved
        </span>
      </div>

      {/* In-Page Slide-Over DSA Problems Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[60] flex">
          <button
            type="button"
            aria-label="Close DSA problems drawer"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-2xs"
          />
          <aside className="relative z-10 flex h-full w-full max-w-sm flex-col border-r border-border bg-surface-solid shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
              <div>
                <h2 className="text-sm font-bold text-foreground">DSA Problems</h2>
                <p className="text-[11px] text-muted">
                  {solvedSlugs.size} solved of {allProblems.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-muted hover:text-foreground"
              >
                ✕
              </button>
            </div>
            <div className="border-b border-border p-3">
              <input
                type="search"
                value={drawerSearch}
                onChange={(e) => setDrawerSearch(e.target.value)}
                placeholder="Search DSA problem, topic, or tier..."
                className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-accent"
              />
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
              {filteredDrawerProblems.map((item, idx) => {
                const isActive = item.slug === slug;
                const isSolved = solvedSlugs.has(item.slug);
                const isFailed = !isSolved && failedSlugs.has(item.slug);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      router.push(`/problems/${encodeURIComponent(item.slug)}`);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border p-2.5 text-left transition ${
                      isSolved
                        ? isActive
                          ? "border-emerald-600 bg-emerald-500/25 ring-1 ring-emerald-500/40 dark:border-emerald-400 dark:bg-emerald-900/50"
                          : "border-emerald-500/80 bg-emerald-500/20 hover:bg-emerald-500/25 dark:border-emerald-500/60 dark:bg-emerald-900/40 dark:hover:bg-emerald-900/50"
                        : isActive
                          ? "border-accent bg-accent-soft/60"
                          : "border-border bg-background/70 hover:border-accent/40 hover:bg-surface-muted"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] font-semibold text-muted">
                          #{String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="rounded border border-border bg-surface-muted px-1.5 py-0.5 text-[9px] font-medium text-muted">
                          {item.difficulty}
                        </span>
                        {isSolved && (
                          <span className="rounded-full bg-emerald-500/20 px-1.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-300">
                            ✓
                          </span>
                        )}
                        {isFailed && (
                          <span className="rounded-full bg-amber-500/25 px-1.5 text-[9px] font-bold text-amber-800 dark:text-amber-300">
                            !
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs font-semibold text-foreground">
                        {item.title}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      {/* Split-Pane LeetCode-Style IDE Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Pane: Problem Header + Tabbed Statement / Examples / Constraints / Submissions */}
        <section className="flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-sm lg:sticky lg:top-20 lg:col-span-5 xl:col-span-4 lg:max-h-[calc(100vh-6.5rem)]">
          {/* Problem Header */}
          <header className="border-b border-border bg-surface p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-accent/30 bg-accent-soft px-2.5 py-0.5 text-[11px] font-bold text-accent">
                {problem.difficulty}
              </span>
              {solvedSlugs.has(problem.slug) && (
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  ✓ Solved
                </span>
              )}
              {problem.tags.slice(0, 4).map((tag) => (
                <span
                  key={tag.slug}
                  className="rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-[11px] text-muted"
                >
                  {tag.name}
                </span>
              ))}
            </div>

            <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-[26px]">
              {problem.title}
            </h1>

            <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
              <span>Time limit: {problem.timeLimitMs} ms</span>
              <span>Memory limit: {problem.memoryLimitMb} MB</span>
            </div>
          </header>

          {/* Left Pane Tabs */}
          <div className="flex shrink-0 gap-1 overflow-x-auto overflow-y-hidden border-b border-border bg-surface-muted/40 px-3 py-2">
            {(
              [
                ["description", "Description"],
                ["examples", `Examples (${problem.examples.length})`],
                ["constraints", "Constraints & I/O"],
                ["submissions", "Submissions"],
              ] as const
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setLeftTab(tabId)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  leftTab === tabId
                    ? "bg-accent text-white shadow-2xs"
                    : "text-muted hover:bg-surface hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Left Pane Scrollable Body */}
          <div className="flex-1 space-y-5 overflow-y-auto p-5">
            {leftTab === "description" && (
              <>
                <ProblemStatementRenderer
                  content={problem.statement}
                  topics={problem.topics}
                  title={problem.title}
                  slug={problem.slug}
                  examples={problem.examples}
                />

                {(() => {
                  if (/complexity\s*:/i.test(problem.statement)) return null;
                  const complexityItems = problem.constraints.filter((c) =>
                    /complexity/i.test(c.label),
                  );
                  if (complexityItems.length === 0) return null;
                  return (
                    <div className="space-y-2 border-t border-border pt-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                        Time &amp; Space Complexity
                      </p>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {complexityItems.map((item, idx) => (
                          <div
                            key={`${item.label}-${idx}`}
                            className="min-w-0 rounded-xl border border-accent/25 bg-accent-soft/30 p-3"
                          >
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                              {item.label}
                            </p>
                            <p className="mt-1 break-words font-mono text-xs font-semibold text-foreground">
                              {item.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {(() => {
                  const nonComplexityConstraints = problem.constraints.filter(
                    (c) => !/complexity/i.test(c.label),
                  );
                  const inputLines = splitInputLines(
                    formatPowersOfTen(problem.inputFormat),
                  );
                  return (
                    <div className="space-y-4 border-t border-border pt-4 text-xs">
                      {inputLines.length > 0 && (
                        <div className="space-y-1">
                          <h3 className="text-sm font-bold text-foreground">Input</h3>
                          <div className="space-y-1 leading-relaxed text-muted">
                            {inputLines.map((line, idx) => (
                              <p key={idx}>{line}</p>
                            ))}
                          </div>
                        </div>
                      )}

                      {problem.outputFormat && (
                        <div className="space-y-1">
                          <h3 className="text-sm font-bold text-foreground">Output</h3>
                          <p className="leading-relaxed text-muted">
                            {formatPowersOfTen(problem.outputFormat)}
                          </p>
                        </div>
                      )}

                      {nonComplexityConstraints.length > 0 && (
                        <div className="space-y-1.5">
                          <h3 className="text-sm font-bold text-foreground">Constraints</h3>
                          <ul className="space-y-1 text-muted">
                            {nonComplexityConstraints.map((c, idx) => (
                              <li key={`${c.label}-${idx}`} className="leading-relaxed">
                                <strong className="text-foreground">{c.label}: </strong>
                                <span className="font-mono text-[11px]">
                                  {formatPowersOfTen(c.description)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {problem.examples.length > 0 && (
                  <div className="space-y-2.5 border-t border-border pt-4">
                    <h3 className="text-sm font-bold text-foreground">Example</h3>
                    <div className="overflow-hidden rounded-xl border border-border bg-background/70">
                      <div className="flex items-center justify-between border-b border-border bg-surface-muted/60 px-3 py-1.5">
                        <span className="font-mono text-[11px] font-bold text-foreground">
                          input
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void copySampleText("desc-in", problem.examples[0].input)
                          }
                          className="rounded border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-foreground transition hover:border-accent"
                        >
                          {copiedKey === "desc-in" ? "Copied" : "Copy"}
                        </button>
                      </div>
                      <pre className="max-w-full select-all overflow-x-auto whitespace-pre-wrap break-words p-3 font-mono text-xs text-foreground">
                        {problem.examples[0].input}
                      </pre>

                      <div className="flex items-center justify-between border-y border-border bg-surface-muted/60 px-3 py-1.5">
                        <span className="font-mono text-[11px] font-bold text-foreground">
                          output
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void copySampleText("desc-out", problem.examples[0].output)
                          }
                          className="rounded border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-foreground transition hover:border-accent"
                        >
                          {copiedKey === "desc-out" ? "Copied" : "Copy"}
                        </button>
                      </div>
                      <pre className="max-w-full select-all overflow-x-auto whitespace-pre-wrap break-words p-3 font-mono text-xs text-foreground">
                        {problem.examples[0].output}
                      </pre>
                    </div>

                    {problem.examples[0].explanation && (
                      <div className="space-y-1 pt-1 text-xs">
                        <h4 className="font-bold text-foreground">Note</h4>
                        <p className="whitespace-pre-wrap break-words leading-relaxed text-muted">
                          {problem.examples[0].explanation}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {leftTab === "examples" && (
              <>
                {problem.examples.length === 0 ? (
                  <p className="text-sm text-muted">
                    No examples have been published for this problem.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {problem.examples.map((example, index) => (
                      <div
                        key={`example-${index}`}
                        className="rounded-xl border border-border bg-background/60 p-4"
                      >
                        <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                          Example {index + 1}
                        </h3>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          <div className="min-w-0">
                            <p className="mb-1.5 text-[11px] font-semibold text-muted">Input</p>
                            <pre className="max-w-full overflow-x-auto whitespace-pre-wrap break-words rounded-lg bg-surface-muted p-2.5 font-mono text-xs">
                              {example.input}
                            </pre>
                          </div>
                          <div className="min-w-0">
                            <p className="mb-1.5 text-[11px] font-semibold text-muted">Output</p>
                            <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-lg bg-surface-muted p-2.5 font-mono text-xs">
                              {example.output}
                            </pre>
                          </div>
                        </div>
                        {example.explanation && (
                          <div className="mt-3">
                            <p className="mb-1 text-[11px] font-semibold text-muted">Explanation</p>
                            <p className="whitespace-pre-wrap break-words text-xs leading-5 text-foreground/90">
                              {example.explanation}
                            </p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {leftTab === "constraints" && (
              <div className="space-y-5">
                {problem.constraints.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Constraints
                    </h3>
                    <ul className="space-y-2.5">
                      {problem.constraints.map((constraint, index) => (
                        <li
                          key={`${constraint.label}-${index}`}
                          className="rounded-xl border border-border bg-surface-muted/60 p-3"
                        >
                          <p className="text-xs font-semibold text-foreground">{constraint.label}</p>
                          <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-5 text-muted">
                            {formatPowersOfTen(constraint.description)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Input Format
                  </h3>
                  <p className="whitespace-pre-wrap break-words rounded-xl border border-border bg-background/60 p-3 text-xs leading-6 text-foreground">
                    {formatPowersOfTen(problem.inputFormat)}
                  </p>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Output Format
                  </h3>
                  <p className="whitespace-pre-wrap break-words rounded-xl border border-border bg-background/60 p-3 text-xs leading-6 text-foreground">
                    {problem.outputFormat}
                  </p>
                </div>
              </div>
            )}

            {leftTab === "submissions" && (
              <ProblemSubmissionHistory key={problem.id} slug={problem.slug} />
            )}
          </div>
        </section>

        {/* Right Pane: Code Editor, Run/Submit, AI Tools & Visualizer */}
        <div className="min-w-0 lg:col-span-7 xl:col-span-8">
          <ProblemWorkspace key={problem.id} problem={problem} />
        </div>
      </div>
    </article>
  );
}
