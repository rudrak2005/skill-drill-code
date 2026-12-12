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
    <section className="mx-auto max-w-6xl space-y-6 pb-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Daily Challenge
          </h1>
          <p className="mt-1 text-sm text-muted">
            {dateLabel(today.date)} (UTC) · One focused problem a day to build consistency.
          </p>
        </div>
        <Link
          href="/problems"
          className="inline-flex w-fit items-center justify-center rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-surface-muted"
        >
          Browse All Problems <span aria-hidden="true" className="ml-1.5">→</span>
        </Link>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <p className="text-xs font-medium text-muted">Current Streak</p>
          <div className="mt-2 flex items-baseline gap-2">
            <p className="text-2xl font-bold tabular-nums text-foreground">
              {today.streak.current}d
            </p>
            <span className="text-xs text-muted">Consecutive days</span>
          </div>
        </article>
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <p className="text-xs font-medium text-muted">Longest Streak</p>
          <div className="mt-2 flex items-baseline gap-2">
            <p className="text-2xl font-bold tabular-nums text-foreground">
              {today.streak.longest}d
            </p>
            <span className="text-xs text-muted">Personal best</span>
          </div>
        </article>
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <p className="text-xs font-medium text-muted">Today&apos;s Status</p>
          <p
            className={`mt-2 text-lg font-bold ${today.completed ? "text-emerald-600 dark:text-emerald-400" : "text-foreground"}`}
          >
            {today.completed ? "Completed" : "Not Completed"}
          </p>
        </article>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(280px,1fr)]">
        <article className="flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-0.5 text-xs font-semibold text-red-700 dark:text-red-300">
                {difficultyLabel(today.challenge.difficulty)}
              </span>
              {today.challenge.topicName && (
                <span className="rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-muted">
                  {today.challenge.topicName}
                </span>
              )}
              <span
                className={`ml-auto rounded-full px-2.5 py-0.5 text-xs font-semibold ${today.completed ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/10 text-amber-700 dark:text-amber-300"}`}
              >
                {today.completed ? "✓ Completed" : "In Progress"}
              </span>
            </div>

            <h2 className="mt-4 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {today.challenge.title}
            </h2>

            <div className="mt-3 text-sm text-muted">
              <ProblemStatementRenderer
                content={
                  today.challenge.statement.length > 900
                    ? `${today.challenge.statement.slice(0, 900).trimEnd()}…`
                    : today.challenge.statement
                }
              />
            </div>

            {today.challenge.topics.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5" role="region" aria-label="Problem topics">
                {today.challenge.topics.map((topic) => (
                  <span
                    key={topic.slug}
                    className="rounded-lg border border-border bg-surface-muted px-2.5 py-0.5 text-xs text-muted"
                  >
                    {topic.name}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 border-t border-border bg-surface-muted/30 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="text-xs text-muted">
              Plan your approach and constraints before writing code.
            </p>
            <Link
              href={`/problems/${encodeURIComponent(today.challenge.slug)}`}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
            >
              <span aria-hidden="true">▶</span>
              {today.completed ? "Review Solution" : "Solve Challenge"}
            </Link>
          </div>
        </article>

        <section
          className="flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-sm"
          aria-labelledby="challenge-history-heading"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-4">
            <h2 id="challenge-history-heading" className="text-base font-semibold text-foreground">
              Recent History
            </h2>
            <span className="text-xs text-muted">
              Showing 7 of {history?.data.length ?? 0} days
            </span>
          </div>

          {historyError ? (
            <p role="status" className="p-5 text-sm text-muted">
              History is temporarily unavailable: {historyError}
            </p>
          ) : history && history.data.length > 0 ? (
            <div className="max-h-[410px] divide-y divide-border overflow-y-auto">
              {history.data.map((entry, idx) => (
                <div
                  key={entry.date}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-surface-muted/30"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/problems/${encodeURIComponent(entry.problem.slug)}`}
                      className="block truncate text-sm font-semibold text-foreground hover:text-accent"
                    >
                      {entry.problem.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted">
                      {dateLabel(entry.date)} · {difficultyLabel(entry.problem.difficulty)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      entry.completed
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : idx === 0 && entry.date.slice(0, 10) === today.date.slice(0, 10)
                          ? "bg-amber-500/10 text-amber-700 dark:text-amber-300"
                          : "bg-surface-muted text-muted"
                    }`}
                  >
                    {entry.completed
                      ? "✓ Completed"
                      : idx === 0 && entry.date.slice(0, 10) === today.date.slice(0, 10)
                        ? "Today"
                        : "Missed"}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 text-sm text-muted">
              Your allocated challenge history will appear here as daily challenges are created.
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
