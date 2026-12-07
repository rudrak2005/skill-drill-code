"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChallengeLibraryBoard,
  type LibraryChallengeItem,
} from "../../components/practice/challenge-library-board";
import { PaginationControls } from "../../components/ui/pagination-controls";
import {
  getSimulationContest,
  getSimulationLeaderboard,
  listSimulationContests,
  listSimulationProblems,
  registerSimulationContest,
  type SimulationContestDetail,
  type SimulationContestSummary,
  type SimulationLeaderboardRow,
  type SimulationProblemPage,
  type SimulationProblemSummary,
} from "../../lib/simulation-arena-api";

type TabMode = "problems" | "contests" | "leaderboard";
const PAGE_SIZE = 24;

export default function SimulationArenaPage() {
  const router = useRouter();
  const [tab, setTab] = useState<TabMode>("problems");
  const [problems, setProblems] = useState<SimulationProblemSummary[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [contests, setContests] = useState<SimulationContestSummary[]>([]);
  const [contestsLoaded, setContestsLoaded] = useState(false);
  const [selectedContest, setSelectedContest] = useState<SimulationContestDetail | null>(null);
  const [leaderboard, setLeaderboard] = useState<SimulationLeaderboardRow[]>([]);
  const [leaderboardLoaded, setLeaderboardLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const pageCacheRef = useRef<Map<number, SimulationProblemPage>>(new Map());

  useEffect(() => {
    let cancelled = false;
    const cached = pageCacheRef.current.get(page);
    if (cached) {
      setProblems(cached.items);
      setTotal(cached.total);
      setTotalPages(cached.totalPages);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);

    const fetchPage = cached
      ? Promise.resolve(cached)
      : listSimulationProblems({ page, limit: PAGE_SIZE });

    fetchPage
      .then((res) => {
        if (cancelled) return;
        pageCacheRef.current.set(page, res);
        setProblems(res.items);
        setTotal(res.total);
        setTotalPages(res.totalPages);

        // Background prefetch of next page for instant navigation
        const nextPage = page + 1;
        if (nextPage <= res.totalPages && !pageCacheRef.current.has(nextPage)) {
          void listSimulationProblems({ page: nextPage, limit: PAGE_SIZE })
            .then((nextRes) => {
              if (!cancelled) pageCacheRef.current.set(nextPage, nextRes);
            })
            .catch(() => undefined);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load Simulation Arena.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page]);

  useEffect(() => {
    if (tab === "contests" && !contestsLoaded) {
      listSimulationContests()
        .then((conts) => {
          setContests(conts);
          setContestsLoaded(true);
          if (conts[0]) {
            void getSimulationContest(conts[0].slug).then(setSelectedContest);
          }
        })
        .catch((err) =>
          setError(err instanceof Error ? err.message : "Failed to load contests."),
        );
    }
    if (tab === "leaderboard" && !leaderboardLoaded) {
      getSimulationLeaderboard()
        .then((lb) => {
          setLeaderboard(lb);
          setLeaderboardLoaded(true);
        })
        .catch((err) =>
          setError(err instanceof Error ? err.message : "Failed to load leaderboard."),
        );
    }
  }, [tab, contestsLoaded, leaderboardLoaded]);

  const libraryItems: LibraryChallengeItem[] = useMemo(
    () =>
      problems.map((p) => ({
        id: p.code,
        code: p.code,
        title: p.title,
        topic: p.topic,
        difficulty: p.difficulty,
        summary: `${p.pattern} · ${p.complexity}`,
        solved: p.solved,
      })),
    [problems],
  );

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface-solid px-4 py-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-accent">
            Simulation Arena
          </span>
          <p className="text-xs text-muted">
            Deterministic state traces, cycle detection, 10^18 folding, high-level contests &amp; public rankings.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("problems")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === "problems"
                ? "bg-accent text-accent-foreground"
                : "border border-border bg-surface-muted text-foreground hover:border-accent"
            }`}
          >
            Simulation Bank {total > 0 ? `(${total})` : ""}
          </button>
          <button
            type="button"
            onClick={() => setTab("contests")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === "contests"
                ? "bg-accent text-accent-foreground"
                : "border border-border bg-surface-muted text-foreground hover:border-accent"
            }`}
          >
            Simulation Contests
          </button>
          <button
            type="button"
            onClick={() => setTab("leaderboard")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === "leaderboard"
                ? "bg-accent text-accent-foreground"
                : "border border-border bg-surface-muted text-foreground hover:border-accent"
            }`}
          >
            Public Leaderboard
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
          {error}
        </div>
      )}

      {tab === "problems" && (
        <>
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-40 animate-pulse rounded-2xl border border-border bg-surface-solid" />
              ))}
            </div>
          ) : (
            <ChallengeLibraryBoard
              trackLabel="Simulation Arena"
              heading="Competitive & Math Simulation Problems"
              subtitle="From Rookie queue traces to Mindbend 10¹⁸ cycle-folding, sandpiles, and number-theory invariants."
              items={libraryItems}
              totalCount={total}
              actionLabel="Solve Problem"
              onSelectChallenge={(item) => {
                router.push(`/simulation-arena/${encodeURIComponent(item.id)}`);
              }}
            />
          )}

          <PaginationControls
            page={page}
            totalPages={totalPages}
            totalItems={total}
            pageSize={PAGE_SIZE}
            loading={loading}
            onPageChange={(next) => {
              setPage(next);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        </>
      )}

      {tab === "contests" && (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {contests.map((c) => {
              const registered = Boolean(c.entries && c.entries.length > 0);
              return (
                <div
                  key={c.id}
                  className="flex flex-col justify-between rounded-2xl border border-border bg-surface-solid p-5"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="rounded-md bg-accent-soft px-2 py-0.5 font-bold text-accent">
                        {c.status} · {c.tierFocus}
                      </span>
                      <span className="text-muted">
                        {c.durationMinutes} min · {c._count?.entries ?? 0} participants
                      </span>
                    </div>
                    <h2 className="mt-2.5 text-lg font-bold text-foreground">{c.title}</h2>
                    <p className="mt-1 text-xs text-muted">{c.description}</p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void getSimulationContest(c.slug).then(setSelectedContest)}
                      className="rounded-xl border border-border bg-surface-muted px-3.5 py-2 text-xs font-semibold text-foreground"
                    >
                      View Problems &amp; Standings
                    </button>
                    <button
                      type="button"
                      disabled={registered}
                      onClick={() =>
                        void registerSimulationContest(c.slug)
                          .then(() => Promise.all([listSimulationContests(), getSimulationContest(c.slug)]))
                          .then(([cl, cd]) => {
                            setContests(cl);
                            setSelectedContest(cd);
                          })
                          .catch((err) =>
                            setError(err instanceof Error ? err.message : "Sign in to register."),
                          )
                      }
                      className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground disabled:opacity-50"
                    >
                      {registered ? "Registered ✓" : "Register Now"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {selectedContest && (
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-border bg-surface-solid p-5">
                <h3 className="text-sm font-bold text-foreground">
                  Contest Problems — {selectedContest.title}
                </h3>
                <div className="mt-3 space-y-2">
                  {selectedContest.problems.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => router.push(`/simulation-arena/${p.code}`)}
                      className="flex w-full items-center justify-between rounded-xl border border-border bg-background p-3 text-left text-xs hover:border-accent"
                    >
                      <div>
                        <span className="font-bold text-accent">{p.code}</span> ·{" "}
                        <span className="font-semibold text-foreground">{p.title}</span>
                      </div>
                      <span className="text-muted">{p.difficulty}</span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-border bg-surface-solid p-5">
                <h3 className="text-sm font-bold text-foreground">
                  Contest Live Standings
                </h3>
                {selectedContest.standings.length === 0 ? (
                  <p className="mt-3 text-xs text-muted">No participants yet. Register and solve to appear on the board.</p>
                ) : (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-border text-muted">
                          <th className="py-2">Rank</th>
                          <th className="py-2">User</th>
                          <th className="py-2">Solved</th>
                          <th className="py-2">Score</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedContest.standings.map((s) => (
                          <tr key={s.userId} className="border-b border-border/50">
                            <td className="py-2 font-bold">#{s.rank}</td>
                            <td className="py-2 font-semibold text-foreground">{s.displayName}</td>
                            <td className="py-2">{s.solvedCount}</td>
                            <td className="py-2 font-bold text-accent">{s.score}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {tab === "leaderboard" && (
        <section className="rounded-2xl border border-border bg-surface-solid p-5">
          <div>
            <h2 className="text-base font-bold text-foreground">
              Public Simulation Arena Rankings
            </h2>
            <p className="text-xs text-muted">
              Every participant&apos;s rank, total score, and tier-wise solved count visible across all users.
            </p>
          </div>

          {leaderboard.length === 0 ? (
            <div className="mt-4 rounded-xl border border-border bg-surface-muted p-6 text-center text-xs text-muted">
              No solves recorded yet. Solve any Simulation Arena problem to claim Rank #1!
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted">
                    <th className="py-2.5 pr-3">Rank</th>
                    <th className="py-2.5 pr-3">Coder</th>
                    <th className="py-2.5 pr-3">Total Score</th>
                    <th className="py-2.5 pr-3">Total Solved</th>
                    <th className="py-2.5 pr-3">Rookie</th>
                    <th className="py-2.5 pr-3">Core</th>
                    <th className="py-2.5 pr-3">Elite</th>
                    <th className="py-2.5 pr-3">Apex</th>
                    <th className="py-2.5 pr-3">Quantum</th>
                    <th className="py-2.5">Mindbend</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((row) => (
                    <tr key={row.userId} className="border-b border-border/50">
                      <td className="py-2.5 pr-3 font-bold text-accent">#{row.rank}</td>
                      <td className="py-2.5 pr-3 font-semibold text-foreground">{row.displayName}</td>
                      <td className="py-2.5 pr-3 font-bold">{row.totalScore}</td>
                      <td className="py-2.5 pr-3 font-semibold">{row.solvedCount}</td>
                      <td className="py-2.5 pr-3 text-muted">{row.rookieSolved}</td>
                      <td className="py-2.5 pr-3 text-muted">{row.coreSolved}</td>
                      <td className="py-2.5 pr-3 text-muted">{row.eliteSolved}</td>
                      <td className="py-2.5 pr-3 text-muted">{row.apexSolved}</td>
                      <td className="py-2.5 pr-3 text-muted">{row.quantumSolved}</td>
                      <td className="py-2.5 font-semibold text-foreground">{row.mindbendSolved}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
