"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1").replace(/\/+$/, "");

type ContestProblem = { slug: string; title: string; difficulty: string; points: number; sortOrder: number };
type Contest = { id: string; slug: string; title: string; description: string | null; startsAt: string; endsAt: string; state: "UPCOMING" | "LIVE" | "ENDED"; participantCount: number; problems: ContestProblem[] };
type MyState = { registered: boolean; score: number; totalPossible: number; solvedProblems: number; submissionCount: number; problemScores: Array<{ problemSlug: string; awardedPoints: number; attempts: number; solved: boolean }> };

type Envelope = { data?: { contest?: Contest } | Contest | MyState; message?: string | string[] };
function unwrap<T>(payload: unknown): T {
  if (typeof payload === "object" && payload !== null && "data" in payload) return (payload as { data: T }).data;
  return payload as T;
}
function messageOf(payload: unknown, fallback: string) {
  if (typeof payload !== "object" || payload === null || !("message" in payload)) return fallback;
  const message = (payload as { message?: unknown }).message;
  return Array.isArray(message) ? message.join("; ") : typeof message === "string" ? message : fallback;
}
function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Time not available" : new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function ContestDetailClient({ slug }: { slug: string }) {
  const [contest, setContest] = useState<Contest | null>(null);
  const [myState, setMyState] = useState<MyState | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`${API_BASE_URL}/contests/${encodeURIComponent(slug)}`, { signal: controller.signal, headers: { Accept: "application/json" }, cache: "no-store" });
        const payload: unknown = await response.json().catch(() => null);
        if (!response.ok) throw new Error(messageOf(payload, `Contest unavailable (${response.status}).`));
        const result = unwrap<{ contest: Contest } | Contest>(payload);
        const current: Contest = "contest" in result ? result.contest : result;
        if (!controller.signal.aborted) setContest(current);
        const stateResponse = await fetch(`${API_BASE_URL}/contests/${encodeURIComponent(slug)}/me`, { signal: controller.signal, credentials: "include", headers: { Accept: "application/json" }, cache: "no-store" });
        const statePayload: unknown = await stateResponse.json().catch(() => null);
        if (stateResponse.ok && !controller.signal.aborted) setMyState(unwrap<MyState>(statePayload));
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Unable to load contest.");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    return () => controller.abort();
  }, [slug]);

  async function joinContest() {
    setJoining(true); setError(""); setNotice("");
    try {
      const response = await fetch(`${API_BASE_URL}/contests/${encodeURIComponent(slug)}/join`, { method: "POST", credentials: "include", headers: { Accept: "application/json" } });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(messageOf(payload, `Could not join contest (${response.status}).`));
      const stateResponse = await fetch(`${API_BASE_URL}/contests/${encodeURIComponent(slug)}/me`, { credentials: "include", headers: { Accept: "application/json" }, cache: "no-store" });
      const statePayload: unknown = await stateResponse.json().catch(() => null);
      if (stateResponse.ok) setMyState(unwrap<MyState>(statePayload));
      setNotice("You're registered. Open a problem during the contest window to submit.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to join contest."); }
    finally { setJoining(false); }
  }

  if (loading) return <main className="mx-auto max-w-5xl p-8"><p role="status" className="text-sm text-muted">Loading contest…</p></main>;
  if (error && !contest) return <main className="mx-auto max-w-4xl space-y-4 p-8"><h1 className="text-2xl font-bold">Contest unavailable</h1><p role="alert" className="text-sm text-muted">{error}</p><Link href="/contests" className="text-sm font-semibold text-accent">← All contests</Link></main>;
  if (!contest) return null;

  const scoreBySlug = new Map<string, { problemSlug: string; awardedPoints: number; attempts: number; solved: boolean }>((myState?.problemScores ?? []).map((item) => [item.problemSlug, item] as const));
  return <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
    <Link href="/contests" className="text-sm font-medium text-muted hover:text-accent">← All contests</Link>
    <header className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
      <div className="flex flex-wrap items-center gap-2"><span className="rounded-full border border-border px-3 py-1 text-xs font-semibold">{contest.state === "LIVE" ? "Live now" : contest.state === "UPCOMING" ? "Upcoming" : "Ended"}</span>{myState?.registered && <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">Registered</span>}</div>
      <h1 className="mt-4 text-3xl font-bold tracking-tight">{contest.title}</h1>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted">{contest.description || "Solve the assigned problems within the contest window."}</p>
      <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2"><p><span className="font-semibold">Starts: </span>{formatDate(contest.startsAt)}</p><p><span className="font-semibold">Ends: </span>{formatDate(contest.endsAt)}</p><p><span className="font-semibold">Participants: </span>{contest.participantCount}</p></div>
      {myState?.registered ? <div className="mt-5 flex flex-wrap gap-4 rounded-xl bg-surface-muted p-4 text-sm"><span>Score: <strong>{myState.score}/{myState.totalPossible}</strong></span><span>Solved: <strong>{myState.solvedProblems}/{contest.problems.length}</strong></span><span>Submissions: <strong>{myState.submissionCount}</strong></span></div> : <button type="button" onClick={() => void joinContest()} disabled={joining || contest.state === "ENDED"} className="mt-5 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{joining ? "Joining…" : contest.state === "ENDED" ? "Contest ended" : "Join contest"}</button>}
      {notice && <p role="status" className="mt-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</p>}{error && contest && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
      {myState && !myState.registered && <p className="mt-3 text-xs text-muted">Login is required to register and submit contest solutions.</p>}
    </header>
    <section className="overflow-hidden rounded-2xl border border-border bg-surface">
      <div className="border-b border-border px-5 py-4"><h2 className="font-semibold">Contest problems</h2><p className="mt-1 text-xs text-muted">Points are awarded once per problem after an Accepted submission.</p></div>
      {contest.problems.length === 0 ? <p className="p-6 text-sm text-muted">No active public problems are available for this contest.</p> : <div className="divide-y divide-border">{contest.problems.map((problem, index) => { const score = scoreBySlug.get(problem.slug); return <div key={problem.slug} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"><div className="flex min-w-0 items-start gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-muted text-sm font-semibold">{index + 1}</span><div className="min-w-0"><h3 className="font-semibold">{problem.title}</h3><p className="mt-1 text-xs text-muted">{problem.difficulty} · {problem.points} points</p>{score && <p className="mt-1 text-xs text-muted">{score.solved ? `Solved · ${score.awardedPoints} points` : `Attempts: ${score.attempts}`}</p>}</div></div>{myState?.registered && contest.state === "LIVE" ? <Link href={`/problems/${encodeURIComponent(problem.slug)}?contest=${encodeURIComponent(contest.slug)}`} className="inline-flex w-fit rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white hover:brightness-110">Open & submit →</Link> : <Link href={`/problems/${encodeURIComponent(problem.slug)}`} className="inline-flex w-fit rounded-xl border border-border px-4 py-2 text-sm font-semibold hover:bg-surface-muted">View problem</Link>}</div>; })}</div>}
    </section>
  </main>;
}
