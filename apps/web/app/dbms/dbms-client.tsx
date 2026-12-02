"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ChallengeLibraryBoard,
  type LibraryChallengeItem,
} from "../../components/practice/challenge-library-board";
import { ProblemStatementRenderer } from "../problems/[slug]/problem-statement-renderer";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

type DbmsCategory =
  | "TRANSACTIONS"
  | "INDEXING"
  | "NORMALIZATION"
  | "ISOLATION"
  | "LOCKS";

interface ScenarioSummary {
  id: string;
  slug: string;
  title: string;
  category: DbmsCategory;
  difficulty: string;
  summary: string;
  mastered: boolean;
}

interface MasterySummary {
  masteredCount: number;
  totalCount: number;
  percent: number;
}

interface ScenarioDetail {
  id: string;
  slug: string;
  title: string;
  category: DbmsCategory;
  difficulty: string;
  summary: string;
  conceptNotes: string;
  scenarioPrompt: string;
  defaultParams: Record<string, unknown>;
  question: {
    prompt: string;
    options: Array<{ id: string; label: string }>;
  };
  mastered: boolean;
}

interface SimulationOutcome {
  category: DbmsCategory;
  summary: string;
  metrics: Array<{ label: string; value: string }>;
  steps: Array<{ step: string; detail: string; status: "OK" | "WARN" | "ERROR" }>;
}

interface SubmitResult {
  attemptId: string;
  isCorrect: boolean;
  scorePercent: number;
  selectedOptionId: string;
  correctOptionId: string;
  explanation: string;
}

const CATEGORY_TABS: Array<{ id: string; label: string }> = [
  { id: "ALL", label: "All topics" },
  { id: "TRANSACTIONS", label: "Transactions" },
  { id: "INDEXING", label: "Indexing" },
  { id: "NORMALIZATION", label: "Normalization" },
  { id: "ISOLATION", label: "Isolation" },
  { id: "LOCKS", label: "Locks" },
];

function displayLabel(val: string): string {
  return val
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function DbmsClient() {
  const [scenarios, setScenarios] = useState<ScenarioSummary[]>([]);
  const [mastery, setMastery] = useState<MasterySummary>({
    masteredCount: 0,
    totalCount: 0,
    percent: 0,
  });
  const [activeCategory, setActiveCategory] = useState<string>("ALL");
  const [selectedSlug, setSelectedSlug] = useState<string>("");
  const [detail, setDetail] = useState<ScenarioDetail | null>(null);
  const [simulation, setSimulation] = useState<SimulationOutcome | null>(null);
  const [simParams, setSimParams] = useState<Record<string, unknown>>({});
  const [selectedOptionId, setSelectedOptionId] = useState<string>("");
  const [submitResult, setSubmitResult] = useState<SubmitResult | null>(null);

  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"library" | "workspace">("library");
  const [failedSlugs, setFailedSlugs] = useState<Set<string>>(() => new Set());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSearch, setDrawerSearch] = useState("");

  const loadScenarios = useCallback(async (category: string) => {
    setLoadingList(true);
    setError(null);
    try {
      const qs = category !== "ALL" ? `?category=${encodeURIComponent(category)}` : "";
      const res = await fetch(`${API_BASE_URL}/dbms/scenarios${qs}`, {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) {
        if (res.status === 401) {
          throw new Error("Please log in to access DBMS Learning labs.");
        }
        throw new Error(`Failed to load DBMS scenarios (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      const list = (payload?.scenarios ?? []) as ScenarioSummary[];
      setScenarios(list);
      if (payload?.mastery) setMastery(payload.mastery);
      if (list.length > 0) {
        setSelectedSlug((prev) =>
          list.some((s) => s.slug === prev) ? prev : list[0].slug
        );
      } else {
        setSelectedSlug("");
        setDetail(null);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to load DBMS scenarios.");
    } finally {
      setLoadingList(false);
    }
  }, []);

  const loadDetail = useCallback(async (slug: string) => {
    if (!slug) return;
    setLoadingDetail(true);
    setSubmitResult(null);
    setSelectedOptionId("");
    try {
      const res = await fetch(`${API_BASE_URL}/dbms/scenarios/${encodeURIComponent(slug)}`, {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(`Failed to load scenario (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      const scen = payload?.scenario as ScenarioDetail;
      setDetail(scen);
      setSimParams(scen?.defaultParams ?? {});
      setSimulation(payload?.initialSimulation ?? null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to load scenario.");
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    void loadScenarios(activeCategory);
  }, [activeCategory, loadScenarios]);

  useEffect(() => {
    if (selectedSlug) {
      void loadDetail(selectedSlug);
    }
  }, [selectedSlug, loadDetail]);

  const runSimulation = async (nextParams: Record<string, unknown>) => {
    if (!selectedSlug) return;
    setSimParams(nextParams);
    setSimulating(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/dbms/scenarios/${encodeURIComponent(selectedSlug)}/simulate`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(nextParams),
        }
      );
      if (res.ok) {
        const raw = await res.json();
        setSimulation((raw?.data ?? raw) as SimulationOutcome);
      }
    } finally {
      setSimulating(false);
    }
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlug || !selectedOptionId || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/dbms/scenarios/${encodeURIComponent(selectedSlug)}/submit`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ selectedOptionId }),
        }
      );
      if (!res.ok) {
        throw new Error(`Submission failed (${res.status})`);
      }
      const raw = await res.json();
      const result = (raw?.data ?? raw) as SubmitResult;
      setSubmitResult(result);
      if (result.isCorrect) {
        void loadScenarios(activeCategory);
      } else {
        setFailedSlugs((prev) => new Set(prev).add(selectedSlug));
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to submit answer.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingList && scenarios.length === 0) {
    return (
      <main className="mx-auto max-w-6xl space-y-6">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-surface-muted" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl border border-border bg-surface lg:col-span-4" />
          <div className="h-96 animate-pulse rounded-2xl border border-border bg-surface lg:col-span-8" />
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto max-w-6xl space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          DBMS Learning
        </h1>
        <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/5 p-6">
          <p className="font-semibold text-foreground">Unable to load DBMS Learning</p>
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
              onClick={() => void loadScenarios(activeCategory)}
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
    const libraryItems: LibraryChallengeItem[] = scenarios.map((s, idx) => ({
      id: s.slug,
      code: `DBMS-${String(idx + 1).padStart(2, "0")}`,
      title: s.title,
      topic: displayLabel(s.category),
      difficulty: s.difficulty,
      summary: s.summary,
      solved: s.mastered,
      failed: !s.mastered && failedSlugs.has(s.slug),
    }));

    return (
      <main className="mx-auto max-w-6xl space-y-6">
        <ChallengeLibraryBoard
          trackLabel="DBMS Practice"
          heading="DBMS Challenge Library"
          subtitle="Master transactions, indexing, normalization, isolation levels, and locking protocols across interactive production labs."
          items={libraryItems}
          actionLabel="Open Lab"
          onSelectChallenge={(item) => {
            setSelectedSlug(item.id);
            setViewMode("workspace");
          }}
        />
      </main>
    );
  }

  const currentIdx = scenarios.findIndex((s) => s.slug === selectedSlug);
  const prevScenario = currentIdx > 0 ? scenarios[currentIdx - 1] : null;
  const nextScenario =
    currentIdx >= 0 && currentIdx < scenarios.length - 1
      ? scenarios[currentIdx + 1]
      : null;
  const drawerFiltered = scenarios.filter((s) => {
    const q = drawerSearch.trim().toLowerCase();
    if (!q) return true;
    return `${s.title} ${s.category} ${s.difficulty}`.toLowerCase().includes(q);
  });

  return (
    <main className="mx-auto max-w-7xl space-y-5">
      {/* Aligned Workspace Action Bar */}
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
            DBMS Scenarios ({scenarios.length})
          </button>

          <div className="hidden items-center gap-1 sm:flex">
            <button
              type="button"
              disabled={!prevScenario}
              onClick={() => prevScenario && setSelectedSlug(prevScenario.slug)}
              className="inline-flex h-9 items-center rounded-xl border border-border bg-background px-2.5 text-xs font-medium text-muted transition hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              ‹ Prev
            </button>
            <button
              type="button"
              disabled={!nextScenario}
              onClick={() => nextScenario && setSelectedSlug(nextScenario.slug)}
              className="inline-flex h-9 items-center rounded-xl border border-border bg-background px-2.5 text-xs font-medium text-muted transition hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next ›
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
            {mastery.masteredCount} / {mastery.totalCount} Mastered
          </span>
          <select
            aria-label="Select DBMS scenario"
            value={selectedSlug}
            onChange={(e) => setSelectedSlug(e.target.value)}
            className="h-9 max-w-[260px] rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-accent"
          >
            {scenarios.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.mastered ? "✓ " : ""}
                {s.title} ({displayLabel(s.difficulty)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* In-Page DBMS Scenarios Slide-Over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <button
            type="button"
            aria-label="Close DBMS scenarios drawer"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-slate-950/35"
          />
          <aside className="relative z-10 flex h-full w-full max-w-sm flex-col border-r border-border bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
              <div>
                <h2 className="text-sm font-bold text-foreground">DBMS Scenarios</h2>
                <p className="text-[11px] text-muted">
                  {mastery.masteredCount} mastered of {mastery.totalCount}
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
            <div className="space-y-2 border-b border-border p-3">
              <input
                type="search"
                value={drawerSearch}
                onChange={(e) => setDrawerSearch(e.target.value)}
                placeholder="Search DBMS scenarios..."
                className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-accent"
              />
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCategory(tab.id)}
                    className={`rounded-lg border px-2 py-0.5 text-[10px] font-medium transition ${
                      activeCategory === tab.id
                        ? "border-accent bg-accent text-white"
                        : "border-border bg-background text-muted hover:text-foreground"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
              {drawerFiltered.map((scen, idx) => {
                const active = scen.slug === selectedSlug;
                const isFailed = !scen.mastered && failedSlugs.has(scen.slug);
                return (
                  <button
                    key={scen.slug}
                    type="button"
                    onClick={() => {
                      setSelectedSlug(scen.slug);
                      setDrawerOpen(false);
                    }}
                    className={`w-full rounded-xl border p-2.5 text-left transition ${
                      active
                        ? "border-accent bg-accent-soft/40"
                        : scen.mastered
                          ? "border-emerald-500/40 bg-emerald-500/5 hover:border-emerald-500"
                          : isFailed
                            ? "border-amber-500/40 bg-amber-500/5 hover:border-amber-500"
                            : "border-border bg-background hover:border-accent/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold text-muted">
                        #{String(idx + 1).padStart(2, "0")} · {displayLabel(scen.category)}
                      </span>
                      <span className="flex items-center gap-1">
                        {scen.mastered && (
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
                          {displayLabel(scen.difficulty)}
                        </span>
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-foreground">{scen.title}</p>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      {/* Aligned 2-Column Workspace */}
      {loadingDetail || !detail ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl border border-border bg-surface lg:col-span-6" />
          <div className="h-96 animate-pulse rounded-2xl border border-border bg-surface lg:col-span-6" />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          {/* Left: Concept Notes, Visual Diagram & Production Scenario */}
          <div className="min-w-0 space-y-5 lg:sticky lg:top-[92px] lg:col-span-6 lg:max-h-[calc(100vh-116px)] lg:overflow-y-auto lg:pr-1">
            <section className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-muted">
                  {displayLabel(detail.category)}
                </span>
                <span className="inline-flex rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-muted">
                  {displayLabel(detail.difficulty)}
                </span>
                {detail.mastered && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    ✓ Mastered
                  </span>
                )}
              </div>

              <div>
                <h2 className="text-xl font-bold tracking-tight text-foreground">{detail.title}</h2>
                <div className="mt-3">
                  <ProblemStatementRenderer
                    content={detail.conceptNotes}
                    title={detail.title}
                    slug={detail.slug}
                    diagramMode="mermaid"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-border bg-surface-muted/60 p-4">
                <h3 className="text-xs font-semibold text-foreground">Production scenario</h3>
                <p className="mt-1 text-sm leading-relaxed text-foreground">{detail.scenarioPrompt}</p>
              </div>
            </section>
          </div>

          {/* Right: Interactive Simulator + Decision Check */}
          <div className="min-w-0 space-y-5 lg:col-span-6">

              {/* Interactive Simulator */}
              <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                  <div>
                    <h3 className="text-base font-semibold text-foreground">Interactive lab simulator</h3>
                    <p className="text-xs text-muted">Adjust parameters to observe database behavior</p>
                  </div>
                  {simulating && <span className="text-xs text-muted">Simulating…</span>}
                </div>

                {/* Category-specific Controls */}
                <div className="flex flex-wrap gap-3">
                  {detail.category === "TRANSACTIONS" && (
                    <>
                      <button
                        type="button"
                        onClick={() => void runSimulation({ ...simParams, useTransaction: true })}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                          simParams.useTransaction
                            ? "border-accent bg-accent text-white"
                            : "border-border bg-surface text-muted hover:bg-surface-muted"
                        }`}
                      >
                        With Transaction (BEGIN/COMMIT)
                      </button>
                      <button
                        type="button"
                        onClick={() => void runSimulation({ ...simParams, useTransaction: false })}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                          simParams.useTransaction === false
                            ? "border-accent bg-accent text-white"
                            : "border-border bg-surface text-muted hover:bg-surface-muted"
                        }`}
                      >
                        Auto-Commit (No Transaction)
                      </button>
                      <select
                        value={String(simParams.crashAtStep ?? "AFTER_DEBIT")}
                        onChange={(e) => void runSimulation({ ...simParams, crashAtStep: e.target.value })}
                        className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:border-accent"
                      >
                        <option value="NONE">No Crash</option>
                        <option value="AFTER_DEBIT">Crash After Debit</option>
                        <option value="AFTER_CREDIT">Crash After Commit</option>
                      </select>
                    </>
                  )}

                  {detail.category === "INDEXING" && (
                    <>
                      <button
                        type="button"
                        onClick={() => void runSimulation({ ...simParams, hasIndex: false, isCoveringIndex: false })}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                          !simParams.hasIndex
                            ? "border-accent bg-accent text-white"
                            : "border-border bg-surface text-muted hover:bg-surface-muted"
                        }`}
                      >
                        Full Table Scan
                      </button>
                      <button
                        type="button"
                        onClick={() => void runSimulation({ ...simParams, hasIndex: true, isCoveringIndex: false })}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                          simParams.hasIndex && !simParams.isCoveringIndex
                            ? "border-accent bg-accent text-white"
                            : "border-border bg-surface text-muted hover:bg-surface-muted"
                        }`}
                      >
                        B-Tree Index Seek
                      </button>
                      <button
                        type="button"
                        onClick={() => void runSimulation({ ...simParams, hasIndex: true, isCoveringIndex: true })}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                          simParams.hasIndex && simParams.isCoveringIndex
                            ? "border-accent bg-accent text-white"
                            : "border-border bg-surface text-muted hover:bg-surface-muted"
                        }`}
                      >
                        Covering Index-Only
                      </button>
                    </>
                  )}

                  {detail.category === "ISOLATION" && (
                    <div className="flex flex-wrap gap-2">
                      {["READ_UNCOMMITTED", "READ_COMMITTED", "REPEATABLE_READ", "SERIALIZABLE"].map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => void runSimulation({ ...simParams, isolationLevel: lvl })}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                            simParams.isolationLevel === lvl
                              ? "border-accent bg-accent text-white"
                              : "border-border bg-surface text-muted hover:bg-surface-muted"
                          }`}
                        >
                          {displayLabel(lvl)}
                        </button>
                      ))}
                    </div>
                  )}

                  {detail.category === "LOCKS" && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void runSimulation({ txALock: "SHARED", txBLock: "SHARED", reverseOrderDeadlock: false })
                        }
                        className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                          !simParams.reverseOrderDeadlock && simParams.txALock === "SHARED" && simParams.txBLock === "SHARED"
                            ? "border-accent bg-accent text-white"
                            : "border-border bg-surface text-muted hover:bg-surface-muted"
                        }`}
                      >
                        Shared + Shared
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void runSimulation({ txALock: "SHARED", txBLock: "EXCLUSIVE", reverseOrderDeadlock: false })
                        }
                        className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                          !simParams.reverseOrderDeadlock && simParams.txBLock === "EXCLUSIVE"
                            ? "border-accent bg-accent text-white"
                            : "border-border bg-surface text-muted hover:bg-surface-muted"
                        }`}
                      >
                        Shared + Exclusive (Wait)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void runSimulation({ txALock: "EXCLUSIVE", txBLock: "EXCLUSIVE", reverseOrderDeadlock: true })
                        }
                        className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                          simParams.reverseOrderDeadlock
                            ? "border-accent bg-accent text-white"
                            : "border-border bg-surface text-muted hover:bg-surface-muted"
                        }`}
                      >
                        Reverse Order (Deadlock)
                      </button>
                    </div>
                  )}

                  {detail.category === "NORMALIZATION" && (
                    <div className="flex flex-wrap gap-2">
                      {["UNF", "1NF", "2NF", "3NF"].map((nf) => (
                        <button
                          key={nf}
                          type="button"
                          onClick={() => void runSimulation({ targetForm: nf })}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                            simParams.targetForm === nf
                              ? "border-accent bg-accent text-white"
                              : "border-border bg-surface text-muted hover:bg-surface-muted"
                          }`}
                        >
                          {nf}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Simulation Output */}
                {simulation && (
                  <div className="space-y-4 pt-2">
                    <p className="text-sm text-foreground">{simulation.summary}</p>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {simulation.metrics.map((m, idx) => (
                        <div key={idx} className="rounded-xl border border-border bg-background/50 p-3">
                          <p className="text-xs text-muted">{m.label}</p>
                          <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">
                            {m.value}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2">
                      {simulation.steps.map((st, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-3 rounded-xl border border-border bg-background/40 px-3.5 py-2.5 text-xs"
                        >
                          <span className="font-semibold text-foreground min-w-[96px]">{st.step}</span>
                          <span className="text-muted flex-1">{st.detail}</span>
                          <span className="text-[11px] font-medium text-muted">{st.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* Scenario Decision Check */}
              <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
                <h3 className="text-base font-semibold text-foreground">Scenario check</h3>
                <p className="mt-1 text-sm text-muted">{detail.question.prompt}</p>

                <form onSubmit={handleSubmitAnswer} className="mt-4 space-y-2.5">
                  {detail.question.options.map((opt) => (
                    <label
                      key={opt.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition ${
                        selectedOptionId === opt.id
                          ? "border-accent bg-accent-soft/40"
                          : "border-border bg-surface hover:bg-surface-muted/40"
                      }`}
                    >
                      <input
                        type="radio"
                        name="dbms-option"
                        value={opt.id}
                        checked={selectedOptionId === opt.id}
                        onChange={() => setSelectedOptionId(opt.id)}
                        className="mt-1 size-4 text-accent focus:ring-accent"
                      />
                      <span className="text-foreground">{opt.label}</span>
                    </label>
                  ))}

                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={!selectedOptionId || submitting}
                      className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
                    >
                      {submitting ? "Checking…" : "Submit answer"}
                    </button>
                  </div>
                </form>

                {submitResult && (
                  <div
                    className={`mt-4 rounded-xl border p-4 text-sm ${
                      submitResult.isCorrect
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "border-red-500/30 bg-red-500/5 text-foreground"
                    }`}
                  >
                    <p className="font-semibold">
                      {submitResult.isCorrect ? "✓ Correct!" : "Not quite right"}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed opacity-90">
                      {submitResult.explanation}
                    </p>
                  </div>
                )}
              </section>
          </div>
        </div>
      )}
    </main>
  );
}
