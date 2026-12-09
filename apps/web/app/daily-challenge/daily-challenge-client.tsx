"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ProblemStatementRenderer } from "../problems/[slug]/problem-statement-renderer";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface StreakData {
  current: number;
  longest: number;
  lastCompletedDate: string | null;
}

interface TodayData {
  date: string;
  challenge: {
    slug: string;
    title: string;
    difficulty: string;
    statement: string;
    topicSlug: string | null;
    topicName: string | null;
    topics: Array<{ slug: string; name: string }>;
  };
  completed: boolean;
  completedAt: string | null;
  streak: StreakData;
}

interface HistoryEntry {
  date: string;
  completed: boolean;
  completedAt: string | null;
  problem: {
    slug: string;
    title: string;
    difficulty: string;
    topicSlug: string | null;
    topicName: string | null;
  };
}

interface HistoryData {
  data: HistoryEntry[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  streak: StreakData;
}

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  message?: string | string[];
}

function errorMessage(payload: ApiEnvelope<unknown> | null, fallback: string) {
  const message = payload?.message;
  if (Array.isArray(message)) return message.join("; ");
  return typeof message === "string" ? message : fallback;
}

async function requestApi<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "GET",
    credentials: "include",
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("Please log in to view the Daily Challenge.");
    }
    throw new Error(errorMessage(payload, `Request failed (${response.status}).`));
  }
  if (!payload?.data) {
    throw new Error("The API returned an invalid Daily Challenge response.");
  }
  return payload.data;
}

function dateLabel(value: string) {
  const normalized = value.slice(0, 10);
  const date = new Date(`${normalized}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return normalized;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

function difficultyLabel(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

export function DailyChallengeClient() {
  const [today, setToday] = useState<TodayData | null>(null);
  const [history, setHistory] = useState<HistoryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");
      setHistoryError("");

      try {
        const todayData = await requestApi<TodayData>("/daily-challenge/today");
        if (!cancelled) setToday(todayData);
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "Could not load the Daily Challenge.");
        }
      }

      try {
        const historyData = await requestApi<HistoryData>("/daily-challenge/history?limit=14");
        if (!cancelled) setHistory(historyData);
      } catch (cause) {
        if (!cancelled) {
          setHistoryError(cause instanceof Error ? cause.message : "Could not load challenge history.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  if (loading && !today && !error) {
    return (
      <section className="mx-auto max-w-6xl space-y-5" aria-label="Loading Daily Challenge">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-surface-muted" />
        <div className="h-72 animate-pulse rounded-2xl border border-border bg-surface" />
        <div className="h-48 animate-pulse rounded-2xl border border-border bg-surface" />
      </section>
    );
  }

  if (error || !today) {
    const requiresLogin = error.toLowerCase().includes("log in");
    return (
      <section className="mx-auto max-w-4xl space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Daily practice</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Daily Challenge</h1>
        </div>
        <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/5 p-5">
          <p className="font-semibold">Unable to load today&apos;s challenge</p>
          <p className="mt-2 text-sm leading-6 text-muted">{error || "Challenge data is not available."}</p>
          {requiresLogin ? (
            <Link href="/login" className="mt-4 inline-flex rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white">
              Log in
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setReloadKey((value) => value + 1)}
              className="mt-4 inline-flex rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white"
            >
              Try again
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl space-y-7">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Daily practice</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Daily Challenge</h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            One focused problem a day. Build consistency across topics and difficulty levels.
          </p>
          <p className="mt-2 text-sm font-medium">Challenge date: {dateLabel(today.date)} (UTC)</p>
        </div>
        <Link href="/problems" className="inline-flex w-fit items-center justify-center rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-semibold transition hover:bg-surface-muted">
          Browse all problems <span aria-hidden="true" className="ml-2">→</span>
        </Link>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <p className="text-sm font-medium text-muted">Current streak</p>
          <p className="mt-2 text-3xl font-bold tabular-nums">{today.streak.current}</p>
          <p className="mt-1 text-xs text-muted">Consecutive completed challenge days</p>
        </article>
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <p className="text-sm font-medium text-muted">Longest streak</p>
          <p className="mt-2 text-3xl font-bold tabular-nums">{today.streak.longest}</p>
          <p className="mt-1 text-xs text-muted">Your personal best</p>
        </article>
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <p className="text-sm font-medium text-muted">Today&apos;s status</p>
          <p className={`mt-2 text-xl font-bold ${today.completed ? "text-emerald-600 dark:text-emerald-300" : "text-muted"}`}>
            {today.completed ? "Completed" : "Not completed yet"}
          </p>
          <p className="mt-1 text-xs text-muted">Only an Accepted submission counts.</p>
        </article>
      </div>

      <article className="overflow-hidden rounded-3xl border border-border bg-surface shadow-sm">
        <div className="border-b border-border bg-surface-muted/50 p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
              {difficultyLabel(today.challenge.difficulty)}
            </span>
            {today.challenge.topicName && (
              <span className="rounded-full border border-border px-3 py-1 text-xs font-medium text-muted">
                {today.challenge.topicName}
              </span>
            )}
            <span className={`ml-auto rounded-full px-3 py-1 text-xs font-semibold ${today.completed ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/10 text-amber-700 dark:text-amber-300"}`}>
              {today.completed ? "✓ Completed" : "In progress"}
            </span>
          </div>
          <h2 className="mt-4 text-2xl font-bold tracking-tight">{today.challenge.title}</h2>
          <div className="mt-3 text-muted">
            <ProblemStatementRenderer
              content={
                today.challenge.statement.length > 900
                  ? `${today.challenge.statement.slice(0, 900).trimEnd()}…`
                  : today.challenge.statement
              }
            />
          </div>
          {today.challenge.topics.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2" role="region" aria-label="Problem topics">
              {today.challenge.topics.map((topic) => (
                <span key={topic.slug} className="rounded-lg border border-border px-2.5 py-1 text-xs text-muted">
                  {topic.name}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <p className="max-w-xl text-sm leading-6 text-muted">
            Try to understand the constraints and plan the approach before writing code. The challenge stays the same for everyone for this date.
          </p>
          <Link href={`/problems/${encodeURIComponent(today.challenge.slug)}`} className="inline-flex shrink-0 items-center justify-center rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition hover:brightness-110">
            {today.completed ? "Review solution" : "Solve challenge"} <span aria-hidden="true" className="ml-2">→</span>
          </Link>
        </div>
      </article>

      <section className="space-y-4" aria-labelledby="challenge-history-heading">
        <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Consistency</p>
            <h2 id="challenge-history-heading" className="mt-1 text-xl font-bold">Challenge history</h2>
          </div>
          <p className="text-sm text-muted">Latest {history?.data.length ?? 0} allocated days</p>
        </header>

        {historyError ? (
          <p role="status" className="rounded-xl border border-border bg-surface p-4 text-sm text-muted">History is temporarily unavailable: {historyError}</p>
        ) : history && history.data.length > 0 ? (
          <div className="overflow-hidden rounded-2xl border border-border bg-surface">
            {history.data.map((entry) => (
              <div key={entry.date} className="flex flex-col gap-3 border-b border-border p-4 last:border-b-0 sm:flex-row sm:items-center">
                <div className="min-w-28">
                  <p className="text-sm font-semibold">{dateLabel(entry.date)}</p>
                  <p className="mt-1 text-xs text-muted">{entry.problem.topicName ?? difficultyLabel(entry.problem.difficulty)}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <Link href={`/problems/${encodeURIComponent(entry.problem.slug)}`} className="font-medium hover:text-accent">
                    {entry.problem.title}
                  </Link>
                  <p className="mt-1 text-xs text-muted">{difficultyLabel(entry.problem.difficulty)}</p>
                </div>
                <span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${entry.completed ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-surface-muted text-muted"}`}>
                  {entry.completed ? "✓ Completed" : "Not completed"}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-surface p-6 text-sm text-muted">
            Your allocated challenge history will appear here as daily challenges are created.
          </div>
        )}
      </section>

      <p className="text-xs leading-5 text-muted">
        Daily allocation and streak dates use UTC. Completion is recorded once per user and challenge date, based on an Accepted submission for that day&apos;s assigned problem.
      </p>
    </section>
  );
}
