"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1").replace(/\/+$/, "");

type Contest = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string;
  state: "UPCOMING" | "LIVE" | "ENDED";
  problemCount: number;
  participantCount: number;
};

type Envelope = { data?: { data?: Contest[] } | Contest[]; message?: string | string[] };

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Time not available" : new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function messageOf(payload: unknown, fallback: string) {
  if (typeof payload !== "object" || payload === null || !("message" in payload)) return fallback;
  const message = (payload as { message?: unknown }).message;
  return Array.isArray(message) ? message.join("; ") : typeof message === "string" ? message : fallback;
}

export function ContestsClient() {
  const [contests, setContests] = useState<Contest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`${API_BASE_URL}/contests`, { signal: controller.signal, headers: { Accept: "application/json" }, cache: "no-store" });
        const payload: unknown = await response.json().catch(() => null);
        if (!response.ok) throw new Error(messageOf(payload, `Could not load contests (${response.status}).`));
        const envelope = payload as Envelope | null;
        const data: unknown = envelope?.data;
        const records = Array.isArray(data)
          ? data as Contest[]
          : typeof data === "object" && data !== null && "data" in data && Array.isArray(data.data)
            ? data.data as Contest[]
            : [];
        if (!controller.signal.aborted) { setContests(records); setError(""); }
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Unable to load contests.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Competitive practice</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Contests</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Join a scheduled contest, solve its assigned problems, and track your score during the contest window.</p>
        </div>
        <Link href="/admin/contests" className="inline-flex w-fit rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-surface-muted">Create contest (admins)</Link>
      </header>
      {loading ? <div role="status" className="rounded-2xl border border-border bg-surface p-8 text-sm text-muted">Loading contests…</div> : error ? <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/5 p-5"><p className="font-semibold">Could not load contests</p><p className="mt-2 text-sm">{error}</p></div> : contests.length === 0 ? <div className="rounded-2xl border border-border bg-surface px-5 py-14 text-center"><h2 className="text-lg font-semibold">No published contests yet</h2><p className="mt-2 text-sm text-muted">An administrator can create a contest using the admin form.</p></div> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {contests.map((contest) => <article key={contest.id} className="flex flex-col rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3"><span className="rounded-full border border-border px-2.5 py-1 text-xs font-semibold">{contest.state === "LIVE" ? "Live now" : contest.state === "UPCOMING" ? "Upcoming" : "Ended"}</span><span className="text-xs text-muted">{contest.problemCount} problems</span></div>
          <h2 className="mt-4 text-xl font-semibold">{contest.title}</h2>
          <p className="mt-2 line-clamp-3 min-h-12 text-sm leading-6 text-muted">{contest.description || "Solve curated problems within the scheduled window."}</p>
          <dl className="mt-5 space-y-2 text-xs text-muted"><div><dt className="inline font-semibold text-foreground">Starts: </dt><dd className="inline">{formatDate(contest.startsAt)}</dd></div><div><dt className="inline font-semibold text-foreground">Ends: </dt><dd className="inline">{formatDate(contest.endsAt)}</dd></div><div><dt className="inline font-semibold text-foreground">Participants: </dt><dd className="inline">{contest.participantCount}</dd></div></dl>
          <Link href={`/contests/${encodeURIComponent(contest.slug)}`} className="mt-6 inline-flex w-fit rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:brightness-110">View contest →</Link><Link href={`/contests/${encodeURIComponent(contest.slug)}/leaderboard`} className="mt-3 inline-flex w-fit text-sm font-semibold text-accent hover:underline">Leaderboard &amp; results →</Link>
        </article>)}
      </div>}
    </main>
  );
}
