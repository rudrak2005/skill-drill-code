"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface ProgressData {
  totals: {
    submissions: number;
    acceptedSubmissions: number;
    solvedProblems: number;
    acceptanceRatePercent: number;
  };
  solvedProblems: Array<{
    slug: string;
    title: string;
    difficulty: string;
  }>;
  solvedProblemSlugs: string[];
  analytics: {
    attemptedProblems: number;
    solvedProblems: number;
    accuracyPercent: number;
    retryAttempts: number;
    averageSolveTimeSeconds: number | null;
    trackedSolveCount: number;
    topicStatistics: Array<{
      topicSlug: string;
      topicName: string;
      attemptedProblems: number;
      solvedProblems: number;
      submissions: number;
      acceptedSubmissions: number;
      accuracyPercent: number;
      retryAttempts: number;
      averageSolveTimeSeconds: number | null;
      trackedSolveCount: number;
    }>;
    difficultyStatistics: Array<{
      difficulty: string;
      attemptedProblems: number;
      solvedProblems: number;
      submissions: number;
      acceptedSubmissions: number;
      accuracyPercent: number;
      retryAttempts: number;
      averageSolveTimeSeconds: number | null;
      trackedSolveCount: number;
    }>;
  };
  recentSubmissions: Array<{
    submissionId: string;
    problemSlug: string;
    problemTitle: string;
    difficulty: string | null;
    language: string;
    verdict: string;
    passedTestCases: number;
    totalTestCases: number;
    executionTimeMs: number | null;
    memoryKb: number | null;
    submittedAt: string;
  }>;
}

interface GamificationData {
  summary: {
    totalXp: number;
    rating: number;
    level: number;
    xpIntoLevel: number;
    xpToNextLevel: number;
    rewardedProblems: number;
  };
  xpHistory: Array<{
    id: string;
    amount: number;
    reason: string;
    createdAt: string;
    problemSlug: string;
    problemTitle: string;
  }>;
  ratingHistory: Array<{
    id: string;
    ratingBefore: number;
    ratingAfter: number;
    delta: number;
    reason: string;
    createdAt: string;
    problemSlug: string;
    problemTitle: string;
  }>;
}

interface GamificationEnvelope {
  data?: GamificationData;
  message?: string | string[];
}
interface ApiEnvelope {
  success?: boolean;
  data?: ProgressData;
  message?: string | string[];
}

function formatVerdict(verdict: string) {
  return verdict
    .split("_")
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(" ");
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Unknown date";

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatSolveDuration(seconds: number | null | undefined) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) {
    return "Not tracked yet";
  }
  const total = Math.max(0, Math.round(seconds));
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  const remainder = total % 60;
  if (minutes < 60) return remainder ? `${minutes}m ${remainder}s` : `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
}
function verdictClass(verdict: string) {
  if (verdict === "ACCEPTED") {
    return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
  }

  return "bg-red-500/10 text-red-700 dark:text-red-300";
}

export function ProgressClient() {
  const [progress, setProgress] = useState<ProgressData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [gamification, setGamification] = useState<GamificationData | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadProgress() {
      try {
        const response = await fetch(
          `${API_BASE_URL}/problems/progress/me`,
          {
            method: "GET",
            credentials: "include",
            headers: {
              Accept: "application/json",
            },
            cache: "no-store",
          },
        );

        const payload = (await response.json().catch(() => null)) as
          | ApiEnvelope
          | null;

        if (!response.ok) {
          if (response.status === 401) {
            throw new Error("Please log in to view your progress.");
          }

          const message = payload?.message;
          throw new Error(
            Array.isArray(message)
              ? message.join("; ")
              : typeof message === "string"
                ? message
                : `Could not load progress (${response.status}).`,
          );
        }

        if (!payload?.data) {
          throw new Error("The API returned an invalid progress response.");
        }

        if (!cancelled) {
          setProgress(payload.data);
          setError("");
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Something went wrong while loading progress.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadProgress();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadGamification() {
      try {
        const response = await fetch(`${API_BASE_URL}/gamification/me`, {
          method: "GET",
          credentials: "include",
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        const payload = (await response.json().catch(() => null)) as
          | GamificationEnvelope
          | null;

        if (!response.ok || !payload?.data) return;
        if (!cancelled) setGamification(payload.data);
      } catch {
        // Progress remains usable even if the gamification endpoint is unavailable.
      }
    }

    void loadGamification();

    return () => {
      cancelled = true;
    };
  }, []);
  if (loading) {
    return (
      <section className="mx-auto max-w-6xl space-y-5">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-surface-muted" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="h-32 animate-pulse rounded-2xl border border-border bg-surface"
            />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface" />
      </section>
    );
  }

  if (error || !progress) {
    return (
      <section className="mx-auto max-w-6xl space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Your Progress</h1>

        <div
          role="alert"
          className="rounded-2xl border border-red-500/30 bg-red-500/5 p-5"
        >
          <p className="font-semibold">Unable to load progress</p>
          <p className="mt-2 text-sm text-muted">{error}</p>

          {error.toLowerCase().includes("log in") && (
            <Link
              href="/login"
              className="mt-4 inline-flex rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white"
            >
              Log in
            </Link>
          )}
        </div>
      </section>
    );
  }

  const { totals, solvedProblems, recentSubmissions, analytics } = progress;

  const stats = [
    {
      label: "Problems solved",
      value: totals.solvedProblems,
      description: "Unique accepted problems",
      icon: "✓",
    },
    {
      label: "Total submissions",
      value: totals.submissions,
      description: "All recorded attempts",
      icon: "↗",
    },
    {
      label: "Accepted submissions",
      value: totals.acceptedSubmissions,
      description: "Attempts with Accepted verdict",
      icon: "◎",
    },
    {
      label: "Acceptance rate",
      value: `${totals.acceptanceRatePercent}%`,
      description: "Accepted attempts / all attempts",
      icon: "%",
    },
  ];

  return (
    <section className="mx-auto max-w-6xl space-y-8">
      <div className="flex justify-end gap-3">
        <Link href="/contests" className="inline-flex items-center justify-center rounded-xl border border-border px-4 py-2.5 text-sm font-semibold transition hover:bg-surface-muted">Contests</Link>
        <Link href="/daily-challenge" className="inline-flex items-center justify-center rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110">
          Daily Challenge â†’
        </Link>
      </div>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
            Learning analytics
          </p>

          <h1 className="mt-2 text-3xl font-bold tracking-tight">
            Your Progress
          </h1>

          <p className="mt-2 text-sm leading-6 text-muted">
            Track your coding attempts, solved problems, and recent activity.
          </p>
        </div>

        <Link
          href="/problems"
          className="inline-flex w-fit items-center justify-center rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
        >
          Practice problems →
        </Link>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <article
            key={stat.label}
            className="rounded-2xl border border-border bg-surface p-5 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium text-muted">{stat.label}</p>

              <span
                aria-hidden="true"
                className="grid size-9 place-items-center rounded-xl bg-accent-soft text-lg font-semibold text-accent"
              >
                {stat.icon}
              </span>
            </div>

            <p className="mt-4 text-3xl font-bold tabular-nums">
              {stat.value}
            </p>

            <p className="mt-2 text-xs leading-5 text-muted">
              {stat.description}
            </p>
          </article>
        ))}
      </div>

      <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Progress analytics</h2>
            <p className="mt-1 text-sm text-muted">Accuracy is solved unique public problems divided by attempted unique public problems.</p>
          </div>
          <p className="text-xs text-muted">Solve time tracked for {analytics.trackedSolveCount} unique problem{analytics.trackedSolveCount === 1 ? "" : "s"}</p>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-xl border border-border p-4">
            <p className="text-xs font-medium text-muted">Problem accuracy</p>
            <p className="mt-2 text-2xl font-bold tabular-nums">{analytics.accuracyPercent}%</p>
            <p className="mt-1 text-xs text-muted">{analytics.solvedProblems} solved / {analytics.attemptedProblems} attempted</p>
          </article>
          <article className="rounded-xl border border-border p-4">
            <p className="text-xs font-medium text-muted">Retry attempts</p>
            <p className="mt-2 text-2xl font-bold tabular-nums">{analytics.retryAttempts}</p>
            <p className="mt-1 text-xs text-muted">Attempts after each problem&apos;s first attempt</p>
          </article>
          <article className="rounded-xl border border-border p-4">
            <p className="text-xs font-medium text-muted">Average solve time</p>
            <p className="mt-2 text-2xl font-bold tabular-nums">{formatSolveDuration(analytics.averageSolveTimeSeconds)}</p>
            <p className="mt-1 text-xs text-muted">Tracked until an Accepted submission</p>
          </article>
          <article className="rounded-xl border border-border p-4">
            <p className="text-xs font-medium text-muted">Tracked solves</p>
            <p className="mt-2 text-2xl font-bold tabular-nums">{analytics.trackedSolveCount}</p>
            <p className="mt-1 text-xs text-muted">Older untracked solves are not estimated</p>
          </article>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <article className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <div>
            <h2 className="text-lg font-semibold">Topic performance</h2>
            <p className="mt-1 text-sm text-muted">Solved problems, unique attempts and retry volume grouped by topic.</p>
          </div>
          {analytics.topicStatistics.length === 0 ? (
            <p className="mt-6 rounded-xl bg-surface-muted p-4 text-sm text-muted">Topic insights will appear after you submit public problems that have topic tags.</p>
          ) : (
            <div className="mt-5 space-y-5">
              {analytics.topicStatistics.map((item) => (
                <div key={item.topicSlug} className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{item.topicName}</p>
                      <p className="mt-1 text-xs text-muted">{item.solvedProblems}/{item.attemptedProblems} solved Â· {item.submissions} submissions Â· {item.retryAttempts} retries</p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold tabular-nums">{item.accuracyPercent}%</span>
                  </div>
                  <div role="progressbar" aria-label={`${item.topicName} accuracy`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={item.accuracyPercent} className="h-2 overflow-hidden rounded-full bg-surface-muted">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${item.accuracyPercent}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <div>
            <h2 className="text-lg font-semibold">Difficulty performance</h2>
            <p className="mt-1 text-sm text-muted">Product difficulty levels from Rookie to Mindbend.</p>
          </div>
          {analytics.difficultyStatistics.length === 0 ? (
            <p className="mt-6 rounded-xl bg-surface-muted p-4 text-sm text-muted">Difficulty insights will appear after your first public submission.</p>
          ) : (
            <div className="mt-5 space-y-4">
              {analytics.difficultyStatistics.map((item) => (
                <div key={item.difficulty} className="rounded-xl border border-border p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">{item.difficulty}</p>
                      <p className="mt-1 text-xs text-muted">{item.solvedProblems}/{item.attemptedProblems} solved Â· {item.retryAttempts} retries</p>
                    </div>
                    <p className="text-sm font-semibold tabular-nums">{item.accuracyPercent}%</p>
                  </div>
                  <div role="progressbar" aria-label={`${item.difficulty} accuracy`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={item.accuracyPercent} className="mt-3 h-2 overflow-hidden rounded-full bg-surface-muted">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${item.accuracyPercent}%` }} />
                  </div>
                  <p className="mt-2 text-xs text-muted">Average tracked solve time: {formatSolveDuration(item.averageSolveTimeSeconds)} Â· {item.trackedSolveCount} tracked</p>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>
      {gamification && (
        <section
          aria-labelledby="gamification-title"
          className="space-y-5 rounded-2xl border border-border bg-surface p-5 sm:p-6"
        >
          <header>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              Rewards
            </p>
            <h2 id="gamification-title" className="mt-1 text-xl font-bold">
              XP & Rating
            </h2>
            <p className="mt-1 text-sm text-muted">
              XP is earned once for each unique public problem solved.
            </p>
          </header>

          <div className="grid gap-4 sm:grid-cols-3">
            <article className="rounded-xl border border-border p-4">
              <p className="text-sm text-muted">Total XP</p>
              <p className="mt-2 text-3xl font-bold tabular-nums">
                {gamification.summary.totalXp.toLocaleString("en-IN")}
              </p>
            </article>
            <article className="rounded-xl border border-border p-4">
              <p className="text-sm text-muted">Practice rating</p>
              <p className="mt-2 text-3xl font-bold tabular-nums">
                {gamification.summary.rating.toLocaleString("en-IN")}
              </p>
            </article>
            <article className="rounded-xl border border-border p-4">
              <p className="text-sm text-muted">Level {gamification.summary.level}</p>
              <p className="mt-2 text-sm font-semibold">
                {gamification.summary.xpIntoLevel} / 500 XP
              </p>
              <div
                className="mt-3 h-2 overflow-hidden rounded-full bg-surface-muted"
                role="progressbar"
                aria-label="XP level progress"
                aria-valuemin={0}
                aria-valuemax={500}
                aria-valuenow={gamification.summary.xpIntoLevel}
              >
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${(gamification.summary.xpIntoLevel / 500) * 100}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-muted">
                {gamification.summary.xpToNextLevel} XP to next level
              </p>
            </article>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <section>
              <h3 className="font-semibold">Recent XP awards</h3>
              {gamification.xpHistory.length === 0 ? (
                <p className="mt-3 text-sm text-muted">No XP awards yet. Solve a public problem to earn your first reward.</p>
              ) : (
                <ul className="mt-3 divide-y divide-border">
                  {gamification.xpHistory.slice(0, 5).map((event) => (
                    <li key={event.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <Link href={`/problems/${encodeURIComponent(event.problemSlug)}`} className="min-w-0 truncate font-medium hover:text-accent">
                        {event.problemTitle}
                      </Link>
                      <span className="shrink-0 font-semibold text-emerald-600">+{event.amount} XP</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h3 className="font-semibold">Rating history</h3>
              {gamification.ratingHistory.length === 0 ? (
                <p className="mt-3 text-sm text-muted">Your practice rating changes will appear here.</p>
              ) : (
                <ul className="mt-3 divide-y divide-border">
                  {gamification.ratingHistory.slice(0, 5).map((event) => (
                    <li key={event.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <div className="min-w-0">
                        <Link href={`/problems/${encodeURIComponent(event.problemSlug)}`} className="block truncate font-medium hover:text-accent">
                          {event.problemTitle}
                        </Link>
                        <p className="mt-1 text-xs text-muted">
                          {event.ratingBefore} â†’ {event.ratingAfter}
                        </p>
                      </div>
                      <span className="shrink-0 font-semibold text-emerald-600">+{event.delta}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </section>
      )}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="font-semibold">Recent submissions</h2>
            <p className="mt-1 text-xs text-muted">
              Your latest five attempts
            </p>
          </div>
        </div>

        {recentSubmissions.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="font-medium">No submissions yet</p>
            <p className="mt-2 text-sm text-muted">
              Solve your first problem to start tracking your progress.
            </p>
            <Link
              href="/problems"
              className="mt-4 inline-flex text-sm font-semibold text-accent hover:underline"
            >
              Explore problems →
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-surface-muted/50 text-xs text-muted">
                <tr>
                  <th className="px-5 py-3 font-medium">Problem</th>
                  <th className="px-5 py-3 font-medium">Language</th>
                  <th className="px-5 py-3 font-medium">Verdict</th>
                  <th className="px-5 py-3 font-medium">Tests</th>
                  <th className="px-5 py-3 font-medium">Submitted</th>
                </tr>
              </thead>

              <tbody>
                {recentSubmissions.map((submission) => (
                  <tr
                    key={submission.submissionId}
                    className="border-t border-border"
                  >
                    <td className="px-5 py-4">
                      <Link
                        href={`/problems/${encodeURIComponent(submission.problemSlug)}`}
                        className="font-semibold hover:text-accent"
                      >
                        {submission.problemTitle}
                      </Link>
                    </td>

                    <td className="px-5 py-4 text-muted">
                      {submission.language}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${verdictClass(submission.verdict)}`}
                      >
                        {formatVerdict(submission.verdict)}
                      </span>
                    </td>

                    <td className="px-5 py-4 tabular-nums">
                      {submission.passedTestCases}/
                      {submission.totalTestCases}
                    </td>

                    <td className="px-5 py-4 text-xs text-muted">
                      {formatDate(submission.submittedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="border-b border-border px-5 py-4">
          <h2 className="font-semibold">Solved problems</h2>
          <p className="mt-1 text-xs text-muted">
            Problems with an accepted submission
          </p>
        </div>

        {solvedProblems.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="font-medium">Your solved list is empty</p>
            <p className="mt-2 text-sm text-muted">
              An Accepted submission on a public problem will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {solvedProblems.map((problem) => (
              <Link
                key={problem.slug}
                href={`/problems/${encodeURIComponent(problem.slug)}`}
                className="flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-surface-muted/50"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-label="Solved"
                    title="Solved"
                    className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-500/10 font-semibold text-emerald-600 dark:text-emerald-300"
                  >
                    ✓
                  </span>

                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">
                      {problem.title}
                    </span>
                    <span className="mt-1 block text-xs text-muted">
                      {problem.slug}
                    </span>
                  </span>
                </div>

                <span className="shrink-0 rounded-full border border-border px-2.5 py-1 text-xs text-muted">
                  {problem.difficulty}
                </span>
              </Link>
            ))}
          </div>
        )}

        <div className="border-t border-border px-5 py-4">
          <Link
            href="/problems"
            className="text-sm font-semibold text-accent hover:underline"
          >
            View all problems →
          </Link>
        </div>
      </section>
    </section>
  );
}