"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

type Standing = {
  rank: number;
  displayName: string;
  score: number;
  totalPossible: number;
  solvedProblems: number;
  submissionCount: number;
  penaltySeconds: number;
  registeredAt: string;
  lastAcceptedAt: string | null;
};
type ContestSummary = { slug: string; title: string; startsAt: string; endsAt: string; state: "UPCOMING" | "LIVE" | "ENDED" };
type Snapshot = { id: string; snapshotAt: string; totalParticipants: number; standings: Standing[] };
type LeaderboardPayload = { contest: ContestSummary; standings: Standing[]; rules?: { penalty?: string } };
type HistoryPayload = { data?: Snapshot[] };

function unwrap<T>(payload: unknown): T {
  if (typeof payload === "object" && payload !== null && "data" in payload) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}
function messageOf(payload: unknown, fallback: string) {
  if (typeof payload !== "object" || payload === null || !("message" in payload)) return fallback;
  const message = (payload as { message?: unknown }).message;
  return Array.isArray(message) ? message.join("; ") : typeof message === "string" ? message : fallback;
}
function duration(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const remainder = safe % 60;
  return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${remainder.toString().padStart(2, "0")}`;
}
function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Time unavailable" : new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function LeaderboardClient({ slug }: { slug: string }) {
  const [leaderboard, setLeaderboard] = useState<LeaderboardPayload | null>(null);
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const [leaderboardResponse, historyResponse] = await Promise.all([
          fetch(`${API_BASE_URL}/contests/${encodeURIComponent(slug)}/leaderboard`, {
            signal: controller.signal,
            headers: { Accept: "application/json" },
            cache: "no-store",
          }),
          fetch(`${API_BASE_URL}/contests/${encodeURIComponent(slug)}/leaderboard/history`, {
            signal: controller.signal,
            headers: { Accept: "application/json" },
            cache: "no-store",
          }),
        ]);
        const leaderboardPayload: unknown = await leaderboardResponse.json().catch(() => null);
        if (!leaderboardResponse.ok) throw new Error(messageOf(leaderboardPayload, `Could not load leaderboard (${leaderboardResponse.status}).`));
        const current = unwrap<LeaderboardPayload>(leaderboardPayload);
        let snapshots: Snapshot[] = [];
        if (historyResponse.ok) {
          const historyPayload: unknown = await historyResponse.json().catch(() => null);
          const unwrapped = unwrap<HistoryPayload | Snapshot[]>(historyPayload);
          snapshots = Array.isArray(unwrapped) ? unwrapped : (unwrapped?.data ?? []);
        }
        if (!controller.signal.aborted) {
          setLeaderboard(current);
          setHistory(snapshots);
          setError("");
        }
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Unable to load leaderboard.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [slug]);

  if (loading) return <main className="mx-auto max-w-6xl p-8"><p role="status" className="text-sm text-muted">Loading leaderboard…</p></main>;
  if (error || !leaderboard) return <main className="mx-auto max-w-4xl space-y-4 p-8"><h1 className="text-2xl font-bold">Leaderboard unavailable</h1><p role="alert" className="text-sm text-muted">{error || "Contest results could not be loaded."}</p><Link href={`/contests/${encodeURIComponent(slug)}`} className="text-sm font-semibold text-accent hover:underline">Back to contest</Link></main>;

  const ended = leaderboard.contest.state === "ENDED";
  return (
    <main className="mx-auto max-w-6xl space-y-6 p-5 sm:p-8">
      <Link href={`/contests/${encodeURIComponent(slug)}`} className="text-sm font-medium text-muted hover:text-accent">← Back to contest</Link>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Contest standings</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">{ended ? "Final results" : "Leaderboard"}</h1>
          <p className="mt-2 text-sm text-muted">{leaderboard.contest.title}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface px-4 py-3 text-sm">
          <p className="text-muted">Contest status</p><p className="mt-1 font-semibold">{leaderboard.contest.state}</p>
        </div>
      </header>

      <section className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="border-b border-border px-5 py-4">
          <h2 className="font-semibold">{ended ? "Final standings" : "Live standings"}</h2>
          <p className="mt-1 text-xs text-muted">Rank is sorted by score, solved problems, penalty, last accepted time, registration time, then display name.</p>
        </div>
        {leaderboard.standings.length === 0 ? (
          <div className="px-5 py-12 text-center"><p className="font-medium">No registered participants yet</p><p className="mt-2 text-sm text-muted">Participants appear after joining this contest.</p><Link href={`/contests/${encodeURIComponent(slug)}`} className="mt-4 inline-flex text-sm font-semibold text-accent hover:underline">View contest →</Link></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="bg-surface-muted/50 text-xs text-muted"><tr><th className="px-4 py-3">Rank</th><th className="px-4 py-3">Participant</th><th className="px-4 py-3">Solved</th><th className="px-4 py-3">Score</th><th className="px-4 py-3">Penalty</th><th className="px-4 py-3">Attempts</th><th className="px-4 py-3">Last accepted</th></tr></thead>
              <tbody>{leaderboard.standings.map((row) => <tr key={`${row.rank}-${row.displayName}`} className="border-t border-border"><td className="px-4 py-4 font-semibold tabular-nums">{row.rank}</td><td className="px-4 py-4 font-medium">{row.displayName}</td><td className="px-4 py-4 tabular-nums">{row.solvedProblems}</td><td className="px-4 py-4 tabular-nums">{row.score} / {row.totalPossible}</td><td className="px-4 py-4 font-mono text-xs tabular-nums">{duration(row.penaltySeconds)}</td><td className="px-4 py-4 tabular-nums">{row.submissionCount}</td><td className="px-4 py-4 text-xs text-muted">{row.lastAcceptedAt ? dateLabel(row.lastAcceptedAt) : "—"}</td></tr>)}</tbody>
            </table>
          </div>
        )}
        <p className="border-t border-border px-5 py-3 text-xs leading-5 text-muted">Penalty adds elapsed seconds from contest start for each solved problem, plus 20 minutes for each earlier non-Accepted attempt on that problem. Failed attempts on unsolved problems do not add time penalty.</p>
      </section>

      <section className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="border-b border-border px-5 py-4"><h2 className="font-semibold">Snapshot history</h2><p className="mt-1 text-xs text-muted">Saved snapshots are refreshed at most once per five-minute time bucket when the leaderboard is requested.</p></div>
        {history.length === 0 ? <p className="px-5 py-8 text-sm text-muted">No leaderboard history has been captured yet. Open this page during or after the contest to record a snapshot.</p> : <div className="divide-y divide-border">{history.map((snapshot) => <details key={snapshot.id} className="px-5 py-4"><summary className="cursor-pointer text-sm font-medium">{dateLabel(snapshot.snapshotAt)} · {snapshot.totalParticipants} participants</summary><div className="mt-3 overflow-x-auto"><table className="w-full min-w-[480px] text-left text-xs"><thead className="text-muted"><tr><th className="py-2 pr-3">Rank</th><th className="py-2 pr-3">Participant</th><th className="py-2 pr-3">Solved</th><th className="py-2 pr-3">Score</th><th className="py-2 pr-3">Penalty</th></tr></thead><tbody>{(Array.isArray(snapshot.standings) ? snapshot.standings : []).map((row) => <tr key={`${snapshot.id}-${row.rank}`} className="border-t border-border"><td className="py-2 pr-3">{row.rank}</td><td className="py-2 pr-3">{row.displayName}</td><td className="py-2 pr-3">{row.solvedProblems}</td><td className="py-2 pr-3">{row.score}</td><td className="py-2 pr-3">{duration(row.penaltySeconds)}</td></tr>)}</tbody></table></div></details>)}</div>}
      </section>
    </main>
  );
}