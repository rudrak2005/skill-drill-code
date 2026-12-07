"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { PaginationControls } from "../../components/ui/pagination-controls";
import { formatPowersOfTen } from "../../lib/format-math";
import {
  advanceCompanySimulation,
  getCompanyBankDashboard,
  listCompanies,
  listCompanyQuestions,
  startCompanySimulation,
  toggleCompanyBookmark,
  updateCompanyQuestionProgress,
  type CompanyQuestionItem,
  type CompanySummary,
} from "../../lib/company-bank-api";

const VERIFICATION_LABELS: Record<string, string> = {
  SOURCE_VERIFIED: "Source Verified",
  CANDIDATE_REPORTED: "Candidate Reported",
  OUTDATED: "Outdated",
  DISPUTED: "Disputed",
};

const VERIFICATION_STYLES: Record<string, string> = {
  ADMIN_REVIEWED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  SOURCE_VERIFIED: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  CANDIDATE_REPORTED: "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  UNVERIFIED: "border-border bg-surface-muted text-muted",
  OUTDATED: "border-border bg-surface-muted text-muted",
  DISPUTED: "border-danger/40 bg-danger/10 text-danger",
};

const PAGE_SIZE = 24;

export default function CompanyBankPage() {
  const [companies, setCompanies] = useState<CompanySummary[]>([]);
  const [questions, setQuestions] = useState<CompanyQuestionItem[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [selectedCompany, setSelectedCompany] = useState("");
  const [category, setCategory] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [verificationStatus, setVerificationStatus] = useState("");
  const [search, setSearch] = useState("");
  const [dashboard, setDashboard] = useState<Awaited<ReturnType<typeof getCompanyBankDashboard>> | null>(null);
  const [simCompany, setSimCompany] = useState("google");
  const [simTemplate, setSimTemplate] = useState("coding-sprint");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const cacheRef = useRef<Map<string, { items: CompanyQuestionItem[]; total: number }>>(new Map());

  const queryKeyFor = useCallback(
    (p: number) =>
      JSON.stringify({ selectedCompany, category, difficulty, verificationStatus, search, p }),
    [selectedCompany, category, difficulty, verificationStatus, search],
  );

  const loadQuestions = useCallback(async (forceRefresh = false) => {
    const key = queryKeyFor(page);
    const cached = !forceRefresh ? cacheRef.current.get(key) : undefined;
    if (cached) {
      setQuestions(cached.items);
      setTotal(cached.total);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const res = cached
        ? cached
        : await listCompanyQuestions({
            company: selectedCompany || undefined,
            category: category || undefined,
            difficulty: difficulty || undefined,
            verificationStatus: verificationStatus || undefined,
            search: search || undefined,
            page,
            limit: PAGE_SIZE,
          });
      cacheRef.current.set(key, { items: res.items, total: res.total });
      setQuestions(res.items);
      setTotal(res.total);

      const totalPages = Math.max(1, Math.ceil(res.total / PAGE_SIZE));
      const nextKey = queryKeyFor(page + 1);
      if (page + 1 <= totalPages && !cacheRef.current.has(nextKey)) {
        void listCompanyQuestions({
          company: selectedCompany || undefined,
          category: category || undefined,
          difficulty: difficulty || undefined,
          verificationStatus: verificationStatus || undefined,
          search: search || undefined,
          page: page + 1,
          limit: PAGE_SIZE,
        })
          .then((nextRes) => {
            cacheRef.current.set(nextKey, { items: nextRes.items, total: nextRes.total });
          })
          .catch(() => undefined);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load company questions.");
    } finally {
      setLoading(false);
    }
  }, [selectedCompany, category, difficulty, verificationStatus, search, page, queryKeyFor]);

  useEffect(() => {
    listCompanies()
      .then((c) => setCompanies(c))
      .catch(() => undefined);
    getCompanyBankDashboard()
      .then((d) => setDashboard(d))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  async function handleStartSimulation() {
    setError(null);
    try {
      await startCompanySimulation(simCompany, simTemplate);
      const updated = await getCompanyBankDashboard();
      setDashboard(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in to start a practice simulation.");
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Header */}
      <section className="rounded-2xl border border-border bg-surface-solid p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              Company-Wise Interview Bank
            </p>
            <h1 className="mt-1 text-2xl font-bold text-foreground sm:text-3xl">
              Real-World Company Interview Patterns &amp; Question Explorer
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-muted">
              Browse company-tagged DSA, Debugging, System Design, Security, and LLD rounds with transparent source attribution and verification badges.
            </p>
          </div>
          {dashboard && (
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl border border-border bg-surface-muted px-3 py-2">
                <div className="font-bold text-foreground">{dashboard.solvedCount}</div>
                <div className="text-[11px] text-muted">Solved</div>
              </div>
              <div className="rounded-xl border border-border bg-surface-muted px-3 py-2">
                <div className="font-bold text-foreground">{dashboard.attemptedCount}</div>
                <div className="text-[11px] text-muted">Attempted</div>
              </div>
              <div className="rounded-xl border border-border bg-surface-muted px-3 py-2">
                <div className="font-bold text-foreground">{dashboard.bookmarksCount}</div>
                <div className="text-[11px] text-muted">Saved</div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Company Directory */}
      <section className="rounded-2xl border border-border bg-surface-solid p-4">
        <div className="text-xs font-bold uppercase tracking-wider text-muted">
          Company Directory ({companies.length})
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedCompany("");
              setPage(1);
            }}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
              selectedCompany === ""
                ? "bg-accent text-accent-foreground"
                : "border border-border bg-surface-muted text-muted hover:text-foreground"
            }`}
          >
            All Companies
          </button>
          {companies.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setSelectedCompany(c.slug);
                setPage(1);
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                selectedCompany === c.slug
                  ? "bg-accent text-accent-foreground"
                  : "border border-border bg-surface-muted text-foreground hover:border-accent"
              }`}
            >
              {c.name} ({c._count?.questions ?? 0})
            </button>
          ))}
        </div>
      </section>

      {/* Round-Wise Practice Simulation */}
      <section className="rounded-2xl border border-border bg-surface-solid p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-sm font-bold text-foreground">
              Round-Wise Practice Simulator
            </h2>
            <p className="text-xs text-muted">
              Practice simulation inspired by industry interview patterns — not an official company hiring process.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Simulation company"
              value={simCompany}
              onChange={(e) => setSimCompany(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
            >
              {companies.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}-Style Practice
                </option>
              ))}
            </select>
            <select
              aria-label="Simulation template"
              value={simTemplate}
              onChange={(e) => setSimTemplate(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
            >
              <option value="coding-sprint">Coding &amp; Debugging Sprint (3 Rounds)</option>
              <option value="full-loop">Full Engineering Loop (4 Rounds)</option>
            </select>
            <button
              type="button"
              onClick={() => void handleStartSimulation()}
              className="rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-accent-foreground"
            >
              Start Practice Simulation
            </button>
          </div>
        </div>

        {dashboard && dashboard.simulations.length > 0 && (
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {dashboard.simulations.slice(0, 4).map((sim) => (
              <div
                key={sim.id}
                className="flex items-center justify-between rounded-xl border border-border bg-background p-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-foreground">{sim.title}</div>
                  <div className="text-muted">
                    Round {Math.min(sim.currentRoundIndex + 1, sim.roundSequenceJson.length)} / {sim.roundSequenceJson.length} · {sim.status}
                  </div>
                </div>
                {sim.status === "ACTIVE" && (
                  <button
                    type="button"
                    onClick={() =>
                      void advanceCompanySimulation(sim.id).then(() =>
                        getCompanyBankDashboard().then(setDashboard),
                      )
                    }
                    className="rounded-lg border border-border bg-surface-muted px-2.5 py-1 font-semibold"
                  >
                    Next Round →
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Filters & Question Explorer */}
      <section className="rounded-2xl border border-border bg-surface-solid p-5">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search questions, roles, rounds..."
            className="w-64 rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
          />
          <select
            aria-label="Category filter"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
          >
            <option value="">All Categories</option>
            <option value="DSA_ALGORITHMS">DSA &amp; Algorithms</option>
            <option value="DEBUGGING">Debugging</option>
            <option value="CODE_REVIEW">Code Review</option>
            <option value="CODE_OPTIMIZATION">Code Optimization</option>
            <option value="LOW_LEVEL_DESIGN">Low-Level Design</option>
            <option value="SYSTEM_DESIGN">System Design</option>
            <option value="CYBERSECURITY">Cybersecurity</option>
            <option value="REAL_WORLD_ENGINEERING">Real-World Engineering</option>
          </select>
          <select
            aria-label="Difficulty filter"
            value={difficulty}
            onChange={(e) => {
              setDifficulty(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
          >
            <option value="">All Difficulties</option>
            <option value="ROOKIE">ROOKIE</option>
            <option value="CORE">CORE</option>
            <option value="ELITE">ELITE</option>
            <option value="APEX">APEX</option>
          </select>
          <select
            aria-label="Verification status filter"
            value={verificationStatus}
            onChange={(e) => {
              setVerificationStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
          >
            <option value="">All Sources</option>
            <option value="SOURCE_VERIFIED">Source Verified</option>
            <option value="CANDIDATE_REPORTED">Candidate Reported</option>
          </select>
          <span className="ml-auto text-xs text-muted">{total} question(s)</span>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-4 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-xl border border-border bg-surface-muted" />
            ))}
          </div>
        ) : questions.length === 0 ? (
          <div className="mt-4 rounded-xl border border-border bg-surface-muted p-6 text-center text-xs text-muted">
            No questions match your filters.
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {questions.map((q) => {
              const isBookmarked = Boolean(q.bookmarks && q.bookmarks.length > 0);
              const progressStatus = q.progress?.[0]?.status ?? "TODO";
              return (
                <div
                  key={q.id}
                  className="rounded-xl border border-border bg-background p-4 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-accent-soft px-2 py-0.5 font-bold text-accent">
                          {q.company.name}
                        </span>
                        <span className="font-semibold text-muted">
                          {q.jobRole} · Round {q.roundNumber} ({q.roundType}) · {q.interviewYear}
                        </span>
                        {q.verificationStatus !== "ADMIN_REVIEWED" &&
                          VERIFICATION_LABELS[q.verificationStatus] && (
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                                VERIFICATION_STYLES[q.verificationStatus] ??
                                VERIFICATION_STYLES.UNVERIFIED
                              }`}
                            >
                              {VERIFICATION_LABELS[q.verificationStatus]}
                            </span>
                          )}
                      </div>
                      <h3 className="mt-2 text-sm font-bold text-foreground">{q.title}</h3>
                      <p className="mt-1 text-muted">{formatPowersOfTen(q.questionStatement)}</p>
                      {q.attribution && (
                        <p className="mt-1.5 text-[11px] text-muted">
                          Source: {q.sourceType} — {q.attribution}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {q.linkedEngineeringChallengeId && (
                        <Link
                          href={`/engineering-lab/challenges/${q.linkedEngineeringChallengeId}`}
                          className="rounded-lg bg-accent px-3 py-1.5 font-semibold text-accent-foreground"
                        >
                          Solve in Engineering Lab →
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          void toggleCompanyBookmark(q.id)
                            .then(() => loadQuestions(true))
                            .catch((err) =>
                              setError(err instanceof Error ? err.message : "Sign in to bookmark."),
                            )
                        }
                        className="rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 font-semibold"
                      >
                        {isBookmarked ? "Saved ★" : "Save ☆"}
                      </button>
                      <select
                        aria-label="Question progress"
                        value={progressStatus}
                        onChange={(e) =>
                          void updateCompanyQuestionProgress(
                            q.id,
                            e.target.value as "TODO" | "ATTEMPTED" | "SOLVED",
                          )
                            .then(() => {
                              void loadQuestions(true);
                              void getCompanyBankDashboard().then(setDashboard).catch(() => undefined);
                            })
                            .catch((err) =>
                              setError(err instanceof Error ? err.message : "Sign in to track progress."),
                            )
                        }
                        className="rounded-lg border border-border bg-surface-solid px-2 py-1.5 font-semibold"
                      >
                        <option value="TODO">To Do</option>
                        <option value="ATTEMPTED">Attempted</option>
                        <option value="SOLVED">Solved</option>
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <PaginationControls
        page={page}
        totalPages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
        totalItems={total}
        pageSize={PAGE_SIZE}
        loading={loading}
        onPageChange={(next) => {
          setPage(next);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
    </div>
  );
}
