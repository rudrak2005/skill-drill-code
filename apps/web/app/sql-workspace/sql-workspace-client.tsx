"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ChallengeLibraryBoard,
  type LibraryChallengeItem,
} from "../../components/practice/challenge-library-board";
import { FormatDocumentButton } from "../../components/ui/format-document-button";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface ChallengeSummary {
  id: string;
  slug: string;
  title: string;
  difficulty: string;
  topic: string;
  description: string;
  orderSensitive: boolean;
  solved: boolean;
}

interface TableColumnMeta {
  name: string;
  type: string;
  key?: string;
}

interface TableSchemaMeta {
  name: string;
  columns: TableColumnMeta[];
  sampleRows: Array<Record<string, unknown>>;
}

interface ChallengeDetail {
  id: string;
  slug: string;
  title: string;
  difficulty: string;
  topic: string;
  description: string;
  orderSensitive: boolean;
  performanceHint?: string | null;
  tables: TableSchemaMeta[];
  solved: boolean;
}

interface SubmissionRecord {
  id: string;
  verdict: string;
  executionTimeMs: number;
  rowCount: number;
  performanceRating?: string | null;
  querySql: string;
  errorMessage?: string | null;
  createdAt: string;
}

interface QueryPlanStep {
  id: number;
  parent: number;
  detail: string;
}

interface PerformanceAnalysis {
  executionTimeMs: number;
  rating: "OPTIMAL" | "GOOD" | "NEEDS_OPTIMIZATION";
  usesIndex: boolean;
  hasFullTableScan: boolean;
  notes: string[];
  queryPlan: QueryPlanStep[];
}

interface QueryExecutionResponse {
  mode: "RUN" | "SUBMIT";
  verdict?: string;
  validationMessage?: string;
  success: boolean;
  columns: string[];
  rows: Array<Record<string, unknown>>;
  rowCount: number;
  truncated: boolean;
  performance: PerformanceAnalysis;
  errorMessage?: string;
}

function displayDifficulty(value?: string): string {
  if (!value) return "";
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function formatCell(val: unknown): string {
  if (val === null || val === undefined) return "NULL";
  return String(val);
}

export function SqlWorkspaceClient() {
  const [challenges, setChallenges] = useState<ChallengeSummary[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>("");
  const [challengeDetail, setChallengeDetail] = useState<ChallengeDetail | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [querySql, setQuerySql] = useState<string>("");

  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [executionResult, setExecutionResult] = useState<QueryExecutionResponse | null>(null);
  const [activeTab, setActiveTab] = useState<"results" | "performance" | "submissions">("results");
  const [viewMode, setViewMode] = useState<"library" | "workspace">("library");
  const [failedSlugs, setFailedSlugs] = useState<Set<string>>(() => new Set());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSearch, setDrawerSearch] = useState("");

  const loadChallenges = useCallback(async () => {
    setLoadingList(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/sql-workspace/challenges`, {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) {
        if (res.status === 401) {
          throw new Error("Please log in to use the SQL Workspace.");
        }
        throw new Error(`Failed to load SQL challenges (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      const list = (payload?.challenges ?? []) as ChallengeSummary[];
      setChallenges(list);
      if (list.length > 0 && !selectedSlug) {
        setSelectedSlug(list[0].slug);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to load SQL challenges.");
    } finally {
      setLoadingList(false);
    }
  }, [selectedSlug]);

  const loadChallengeDetail = useCallback(async (slug: string) => {
    if (!slug) return;
    setLoadingDetail(true);
    setExecutionResult(null);
    setActiveTab("results");
    try {
      const res = await fetch(`${API_BASE_URL}/sql-workspace/challenges/${encodeURIComponent(slug)}`, {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(`Failed to load challenge details (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      const detail = payload?.challenge as ChallengeDetail;
      const subs = (payload?.recentSubmissions ?? []) as SubmissionRecord[];

      setChallengeDetail(detail);
      setSubmissions(subs);

      if (subs.length > 0) {
        setQuerySql(subs[0].querySql);
      } else if (detail?.tables?.length > 0) {
        setQuerySql(`SELECT *\nFROM ${detail.tables[0].name}\nLIMIT 10;`);
      } else {
        setQuerySql("SELECT 1;");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load challenge.");
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    void loadChallenges();
  }, [loadChallenges]);

  useEffect(() => {
    if (selectedSlug) {
      void loadChallengeDetail(selectedSlug);
    }
  }, [selectedSlug, loadChallengeDetail]);

  const executeQuery = async (mode: "run" | "submit") => {
    if (!selectedSlug || executing) return;
    setExecuting(true);
    setActiveTab("results");

    try {
      const res = await fetch(
        `${API_BASE_URL}/sql-workspace/challenges/${encodeURIComponent(selectedSlug)}/${mode}`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ querySql }),
        }
      );

      if (!res.ok) {
        throw new Error(`Execution request failed (${res.status})`);
      }

      const raw = await res.json();
      const result = (raw?.data ?? raw) as QueryExecutionResponse;
      setExecutionResult(result);

      if (mode === "submit") {
        if (result.verdict && result.verdict !== "ACCEPTED") {
          setFailedSlugs((prev) => new Set(prev).add(selectedSlug));
        }
        // Refresh challenge detail & list to update solved badge & submission history
        void loadChallengeDetailSilent(selectedSlug);
      }
    } catch (err: unknown) {
      setExecutionResult({
        mode: mode === "submit" ? "SUBMIT" : "RUN",
        success: false,
        columns: [],
        rows: [],
        rowCount: 0,
        truncated: false,
        performance: {
          executionTimeMs: 0,
          rating: "NEEDS_OPTIMIZATION",
          usesIndex: false,
          hasFullTableScan: false,
          notes: [],
          queryPlan: [],
        },
        errorMessage: err instanceof Error ? err.message : "Execution failed.",
      });
    } finally {
      setExecuting(false);
    }
  };

  const loadChallengeDetailSilent = async (slug: string) => {
    try {
      const [detailRes, listRes] = await Promise.all([
        fetch(`${API_BASE_URL}/sql-workspace/challenges/${encodeURIComponent(slug)}`, {
          credentials: "include",
          cache: "no-store",
        }),
        fetch(`${API_BASE_URL}/sql-workspace/challenges`, {
          credentials: "include",
          cache: "no-store",
        }),
      ]);
      if (detailRes.ok) {
        const raw = await detailRes.json();
        const payload = raw?.data ?? raw;
        if (payload?.challenge) setChallengeDetail(payload.challenge);
        if (payload?.recentSubmissions) setSubmissions(payload.recentSubmissions);
      }
      if (listRes.ok) {
        const raw = await listRes.json();
        const payload = raw?.data ?? raw;
        if (payload?.challenges) setChallenges(payload.challenges);
      }
    } catch {
      // ignore silent refresh error
    }
  };

  if (loadingList) {
    return (
      <main className="mx-auto max-w-6xl space-y-6">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-surface-muted" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl border border-border bg-surface lg:col-span-5" />
          <div className="h-96 animate-pulse rounded-2xl border border-border bg-surface lg:col-span-7" />
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto max-w-6xl space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          SQL Workspace
        </h1>
        <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/5 p-6">
          <p className="font-semibold text-foreground">Unable to load SQL Workspace</p>
          <p className="mt-2 text-sm text-muted">{error}</p>
          {error.toLowerCase().includes("log in") ? (
            <Link
              href="/login"
              className="mt-4 inline-flex rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white"
            >
              Log in
            </Link>
          ) : (
            <button
              onClick={() => void loadChallenges()}
              className="mt-4 inline-flex rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold hover:bg-surface-muted"
            >
              Try again
            </button>
          )}
        </div>
      </main>
    );
  }

  if (viewMode === "library") {
    const normalizeSqlTopic = (raw: string) => {
      const lower = raw.trim().toLowerCase();
      if (lower === "filtering & joins" || lower === "joins") return "JOINs";
      if (lower === "aggregations & group by" || lower === "aggregation & group by") {
        return "Aggregation & GROUP BY";
      }
      return raw.trim();
    };
    const libraryItems: LibraryChallengeItem[] = challenges.map((c, idx) => ({
      id: c.slug,
      code: `SQL-${String(idx + 1).padStart(2, "0")}`,
      title: c.title,
      topic: normalizeSqlTopic(c.topic),
      difficulty: c.difficulty,
      summary: c.description,
      solved: c.solved,
      failed: !c.solved && failedSlugs.has(c.slug),
    }));

    return (
      <main className="mx-auto max-w-6xl space-y-6">
        <ChallengeLibraryBoard
          trackLabel="SQL Practice"
          heading="SQL Challenge Library"
          subtitle="Browse SQL problems by topic and difficulty level. Click any challenge to open the interactive sandbox and query plan inspector."
          items={libraryItems}
          actionLabel="Solve SQL"
          onSelectChallenge={(item) => {
            setSelectedSlug(item.id);
            setViewMode("workspace");
          }}
        />
      </main>
    );
  }

  const currentIdx = challenges.findIndex((c) => c.slug === selectedSlug);
  const prevChallenge = currentIdx > 0 ? challenges[currentIdx - 1] : null;
  const nextChallenge =
    currentIdx >= 0 && currentIdx < challenges.length - 1
      ? challenges[currentIdx + 1]
      : null;
  const solvedTotal = challenges.filter((c) => c.solved).length;
  const drawerFiltered = challenges.filter((c) => {
    const q = drawerSearch.trim().toLowerCase();
    if (!q) return true;
    return `${c.title} ${c.topic} ${c.difficulty}`.toLowerCase().includes(q);
  });

  return (
    <main className="mx-auto max-w-7xl space-y-5">
      {/* Aligned Workspace Action Bar (includes in-page SQL Challenges drawer trigger) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode("library")}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground transition hover:border-accent/50 hover:text-accent"
          >
            <span aria-hidden="true">←</span>
            All Challenges
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-accent/35 bg-accent-soft/50 px-3 text-xs font-semibold text-accent transition hover:bg-accent-soft"
          >
            <span aria-hidden="true">☰</span>
            SQL Challenges ({challenges.length})
          </button>

          <div className="hidden items-center gap-1 sm:flex">
            <button
              type="button"
              disabled={!prevChallenge}
              onClick={() => prevChallenge && setSelectedSlug(prevChallenge.slug)}
              className="inline-flex h-9 items-center rounded-xl border border-border bg-background px-2.5 text-xs font-medium text-muted transition hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              ‹ Prev
            </button>
            <button
              type="button"
              disabled={!nextChallenge}
              onClick={() => nextChallenge && setSelectedSlug(nextChallenge.slug)}
              className="inline-flex h-9 items-center rounded-xl border border-border bg-background px-2.5 text-xs font-medium text-muted transition hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next ›
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface-muted/60 px-3 py-1.5">
            <span className="text-xs font-medium text-muted">Solved</span>
            <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
              {solvedTotal}/{challenges.length}
            </span>
          </div>
        </div>
      </div>

      {/* In-Page SQL Challenges Slide-Over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <button
            type="button"
            aria-label="Close SQL challenges drawer"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-slate-950/35"
          />
          <aside className="relative z-10 flex h-full w-full max-w-sm flex-col border-r border-border bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
              <div>
                <h2 className="text-sm font-bold text-foreground">SQL Challenges</h2>
                <p className="text-[11px] text-muted">
                  {solvedTotal} solved of {challenges.length}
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
                placeholder="Search SQL challenges..."
                className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-accent"
              />
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
              {drawerFiltered.map((c, idx) => {
                const active = c.slug === selectedSlug;
                const isFailed = !c.solved && failedSlugs.has(c.slug);
                return (
                  <button
                    key={c.slug}
                    type="button"
                    onClick={() => {
                      setSelectedSlug(c.slug);
                      setDrawerOpen(false);
                    }}
                    className={`w-full rounded-xl border p-2.5 text-left transition ${
                      active
                        ? "border-accent bg-accent-soft/40"
                        : c.solved
                          ? "border-emerald-500/40 bg-emerald-500/5 hover:border-emerald-500"
                          : isFailed
                            ? "border-amber-500/40 bg-amber-500/5 hover:border-amber-500"
                            : "border-border bg-background hover:border-accent/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold text-muted">
                        #{String(idx + 1).padStart(2, "0")} · {c.topic}
                      </span>
                      <span className="flex items-center gap-1">
                        {c.solved && (
                          <span className="rounded-full bg-emerald-500/20 px-1.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            ✓
                          </span>
                        )}
                        {isFailed && (
                          <span className="rounded-full bg-amber-500/25 px-1.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                            !
                          </span>
                        )}
                        <span className="rounded border border-border bg-surface px-1.5 py-0.5 text-[10px] text-muted">
                          {displayDifficulty(c.difficulty)}
                        </span>
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-foreground">{c.title}</p>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      {/* Main Split Workspace */}
      {loadingDetail || !challengeDetail ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl border border-border bg-surface lg:col-span-5" />
          <div className="h-96 animate-pulse rounded-2xl border border-border bg-surface lg:col-span-7" />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          {/* Left Panel: Problem Description & Schema Explorer */}
          <div className="min-w-0 space-y-5 lg:sticky lg:top-[92px] lg:col-span-5 lg:max-h-[calc(100vh-116px)] lg:overflow-y-auto lg:pr-1">
            <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-muted">
                  {displayDifficulty(challengeDetail.difficulty)}
                </span>
                <span className="inline-flex rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-muted">
                  {challengeDetail.topic}
                </span>
                {challengeDetail.solved && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    ✓ Solved
                  </span>
                )}
              </div>

              <h2 className="mt-3 text-lg font-semibold text-foreground">
                {challengeDetail.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {challengeDetail.description}
              </p>

              {challengeDetail.performanceHint && (
                <div className="mt-4 rounded-xl border border-border bg-surface-muted/60 p-3 text-xs text-muted">
                  <strong className="font-semibold text-foreground">Performance hint:</strong>{" "}
                  {challengeDetail.performanceHint}
                </div>
              )}
            </section>

            {/* Schema Explorer */}
            <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Sandbox schema & sample data</h3>
                <p className="text-xs text-muted">Tables available in your isolated database</p>
              </div>

              <div className="space-y-4">
                {challengeDetail.tables.map((table) => (
                  <div key={table.name} className="rounded-xl border border-border bg-background/50 p-3.5">
                    <div className="flex items-center justify-between mb-2">
                      <span className="code-font text-xs font-semibold text-foreground">
                        {table.name}
                      </span>
                      <span className="text-xs text-muted">
                        {table.columns.length} columns
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {table.columns.map((col) => (
                        <span
                          key={col.name}
                          className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-xs text-muted"
                        >
                          <span className="code-font text-foreground">{col.name}</span>{" "}
                          <span className="text-[11px]">({col.type}{col.key ? `, ${col.key}` : ""})</span>
                        </span>
                      ))}
                    </div>

                    {table.sampleRows && table.sampleRows.length > 0 && (
                      <div className="overflow-x-auto rounded-lg border border-border">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-border bg-surface-muted text-muted">
                            <tr>
                              {Object.keys(table.sampleRows[0]).map((col) => (
                                <th key={col} className="code-font px-2.5 py-1.5 font-medium">
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border bg-surface">
                            {table.sampleRows.map((row, idx) => (
                              <tr key={idx}>
                                {Object.values(row).map((val, cIdx) => (
                                  <td key={cIdx} className="code-font px-2.5 py-1 text-foreground whitespace-nowrap">
                                    {formatCell(val)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right Panel: SQL Editor & Results */}
          <div className="space-y-5 lg:col-span-7">
            {/* Query Editor */}
            <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-foreground">SQL query editor</h3>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted">Read-only sandbox (SELECT / WITH)</span>
                  <FormatDocumentButton
                    value={querySql}
                    language="sql"
                    onFormat={(formatted) => setQuerySql(formatted)}
                    disabled={executing}
                    size="sm"
                  />
                </div>
              </div>

              <textarea
                value={querySql}
                onChange={(e) => setQuerySql(e.target.value)}
                rows={8}
                spellCheck={false}
                placeholder="Write your SQL query here..."
                className="code-font w-full rounded-xl border border-border bg-background p-3.5 text-sm text-foreground outline-none transition placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/15"
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-muted">
                  {challengeDetail.orderSensitive
                    ? "Row order matters for this challenge."
                    : "Row order is flexible for this challenge."}
                </p>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={executing}
                    onClick={() => void executeQuery("run")}
                    className="rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted disabled:opacity-50"
                  >
                    {executing ? "Running…" : "Run query"}
                  </button>
                  <button
                    type="button"
                    disabled={executing}
                    onClick={() => void executeQuery("submit")}
                    className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
                  >
                    {executing ? "Submitting…" : "Submit"}
                  </button>
                </div>
              </div>
            </section>

            {/* Results & Validation Panel */}
            <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
              {/* Tabs */}
              <div className="flex items-center gap-4 border-b border-border pb-3">
                <button
                  type="button"
                  onClick={() => setActiveTab("results")}
                  className={`text-sm font-semibold transition ${
                    activeTab === "results" ? "text-accent" : "text-muted hover:text-foreground"
                  }`}
                >
                  Result set
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("performance")}
                  className={`text-sm font-semibold transition ${
                    activeTab === "performance" ? "text-accent" : "text-muted hover:text-foreground"
                  }`}
                >
                  Query plan & performance
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("submissions")}
                  className={`text-sm font-semibold transition ${
                    activeTab === "submissions" ? "text-accent" : "text-muted hover:text-foreground"
                  }`}
                >
                  Submissions ({submissions.length})
                </button>
              </div>

              <div className="mt-4">
                {activeTab === "results" && (
                  <>
                    {!executionResult ? (
                      <p className="py-8 text-center text-sm text-muted">
                        Run or submit your SQL query to inspect results.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {/* Status / Verdict Banner */}
                        {executionResult.mode === "SUBMIT" && (
                          <div
                            className={`rounded-xl border p-3.5 text-sm ${
                              executionResult.verdict === "ACCEPTED"
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                : "border-red-500/30 bg-red-500/5 text-foreground"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-semibold">
                                {executionResult.verdict === "ACCEPTED"
                                  ? "✓ Accepted"
                                  : executionResult.verdict === "WRONG_ANSWER"
                                  ? "Wrong answer"
                                  : executionResult.verdict === "SECURITY_BLOCKED"
                                  ? "Blocked by sandbox policy"
                                  : "Runtime error"}
                              </span>
                              <span className="text-xs">
                                {executionResult.performance.executionTimeMs} ms · {executionResult.rowCount} rows
                              </span>
                            </div>
                            {executionResult.validationMessage && (
                              <p className="mt-1 text-xs opacity-90">{executionResult.validationMessage}</p>
                            )}
                          </div>
                        )}

                        {executionResult.mode === "RUN" && (
                          <div
                            className={`rounded-xl border p-3 text-xs ${
                              executionResult.success
                                ? "border-border bg-surface-muted/60 text-muted"
                                : "border-red-500/30 bg-red-500/5 text-foreground"
                            }`}
                          >
                            {executionResult.success ? (
                              <span>
                                Executed in <strong className="text-foreground">{executionResult.performance.executionTimeMs} ms</strong> ·{" "}
                                <strong className="text-foreground">{executionResult.rowCount}</strong> rows returned
                                {executionResult.truncated ? " (showing first 500)" : ""}
                              </span>
                            ) : (
                              <span>
                                <strong className="font-semibold">Error:</strong> {executionResult.errorMessage}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Result Data Table */}
                        {executionResult.success && executionResult.rows.length > 0 && (
                          <div className="overflow-x-auto rounded-xl border border-border">
                            <table className="w-full text-left text-xs">
                              <thead className="border-b border-border bg-surface-muted text-muted">
                                <tr>
                                  {executionResult.columns.map((col) => (
                                    <th key={col} className="code-font px-3 py-2 font-semibold">
                                      {col}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border bg-background/40">
                                {executionResult.rows.map((row, rIdx) => (
                                  <tr key={rIdx} className="hover:bg-surface-muted/40">
                                    {executionResult.columns.map((col) => (
                                      <td key={col} className="code-font px-3 py-2 text-foreground whitespace-nowrap">
                                        {formatCell(row[col])}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {executionResult.success && executionResult.rows.length === 0 && (
                          <p className="py-4 text-center text-xs text-muted">
                            Query returned 0 rows.
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}

                {activeTab === "performance" && (
                  <>
                    {!executionResult ? (
                      <p className="py-8 text-center text-sm text-muted">
                        Execute a query first to view its execution plan and performance metrics.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <div className="rounded-xl border border-border bg-background/50 p-3">
                            <p className="text-xs text-muted">Execution time</p>
                            <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                              {executionResult.performance.executionTimeMs} ms
                            </p>
                          </div>
                          <div className="rounded-xl border border-border bg-background/50 p-3">
                            <p className="text-xs text-muted">Performance rating</p>
                            <p className="mt-1 text-sm font-semibold text-foreground">
                              {executionResult.performance.rating.replace(/_/g, " ")}
                            </p>
                          </div>
                          <div className="rounded-xl border border-border bg-background/50 p-3">
                            <p className="text-xs text-muted">Index utilization</p>
                            <p className="mt-1 text-sm font-semibold text-foreground">
                              {executionResult.performance.usesIndex
                                ? "Index search used"
                                : executionResult.performance.hasFullTableScan
                                ? "Full table scan"
                                : "Standard scan"}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <h4 className="text-xs font-semibold text-foreground">Analysis notes</h4>
                          <ul className="space-y-1 text-xs text-muted">
                            {executionResult.performance.notes.map((note, idx) => (
                              <li key={idx}>• {note}</li>
                            ))}
                          </ul>
                        </div>

                        {executionResult.performance.queryPlan.length > 0 && (
                          <div className="space-y-2">
                            <h4 className="text-xs font-semibold text-foreground">EXPLAIN QUERY PLAN</h4>
                            <div className="rounded-xl border border-border bg-background/60 p-3 space-y-1">
                              {executionResult.performance.queryPlan.map((step, idx) => (
                                <div key={idx} className="code-font text-xs text-foreground">
                                  {step.detail}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                {activeTab === "submissions" && (
                  <>
                    {submissions.length === 0 ? (
                      <p className="py-8 text-center text-sm text-muted">
                        No submissions recorded for this challenge yet.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {submissions.map((sub) => (
                          <div
                            key={sub.id}
                            className="flex flex-col gap-2 rounded-xl border border-border bg-background/50 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span
                                  className={`text-xs font-semibold ${
                                    sub.verdict === "ACCEPTED"
                                      ? "text-emerald-700 dark:text-emerald-300"
                                      : "text-foreground"
                                  }`}
                                >
                                  {sub.verdict === "ACCEPTED" ? "✓ Accepted" : sub.verdict.replace(/_/g, " ")}
                                </span>
                                <span className="text-xs text-muted">
                                  {sub.executionTimeMs} ms · {sub.rowCount} rows
                                </span>
                                {sub.performanceRating && (
                                  <span className="rounded-full border border-border bg-surface-muted px-2 py-0.5 text-[11px] text-muted">
                                    {sub.performanceRating}
                                  </span>
                                )}
                              </div>
                              {sub.errorMessage && (
                                <p className="mt-1 text-xs text-muted">{sub.errorMessage}</p>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => setQuerySql(sub.querySql)}
                              className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-foreground transition hover:bg-surface-muted"
                            >
                              Load query
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </main>
  );
}
