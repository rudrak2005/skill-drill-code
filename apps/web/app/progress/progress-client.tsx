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

function formatLanguage(language: string) {
  const normalized = language.trim().toUpperCase();
  if (normalized === "CPP" || normalized === "C++17" || normalized === "C++20") {
    return "C++";
  }
  if (normalized === "JAVASCRIPT") return "JavaScript";
  if (normalized === "TYPESCRIPT") return "TypeScript";
  if (normalized === "PYTHON" || normalized === "PYTHON3") return "Python";
  return language;
}

function formatDifficulty(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase();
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
  const latestXp = gamification?.xpHistory[0] ?? null;
  const latestRating = gamification?.ratingHistory[0] ?? null;

  const stats = [
    {
      label: "Problems Solved",
      value: totals.solvedProblems,
      inline: `${analytics.accuracyPercent}% accuracy`,
      icon: "✓",
    },
    {
      label: "Acceptance Rate",
      value: `${totals.acceptanceRatePercent}%`,
      inline: `${totals.acceptedSubmissions} / ${totals.submissions} attempts`,
      icon: "%",
    },
    {
      label: "Average Solve Time",
      value: formatSolveDuration(analytics.averageSolveTimeSeconds),
      inline: `${analytics.retryAttempts} retries`,
      icon: "◷",
    },
    {
      label: "Practice Rating",
      value: gamification
        ? gamification.summary.rating.toLocaleString("en-IN")
        : "—",
      inline: gamification
        ? `${latestRating ? `+${latestRating.delta} · ` : ""}${gamification.summary.totalXp.toLocaleString("en-IN")} XP`
        : `${totals.submissions} submissions`,
      icon: "↗",
    },
  ];

  return (
    <section className="mx-auto max-w-6xl space-y-6 pb-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Your Progress
          </h1>
          <p className="mt-1 text-sm text-muted">
            Track your coding accuracy, topic mastery, and recent submissions.
          </p>
        </div>

        <Link
          href="/problems"
          className="inline-flex w-fit items-center justify-center rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
        >
          Practice Problems →
        </Link>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <article
            key={stat.label}
            className="rounded-2xl border border-border bg-surface p-5 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted">{stat.label}</p>
              <span
                aria-hidden="true"
                className="text-xs font-semibold text-muted"
              >
                {stat.icon}
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap items-baseline gap-2">
              <p className="text-2xl font-bold tabular-nums text-foreground">
                {stat.value}
              </p>
              <span className="text-xs text-muted">{stat.inline}</span>
            </div>
          </article>
        ))}
      </div>

      <section className="grid gap-6 xl:grid-cols-2">
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Topic Performance
            </h2>
            <p className="mt-1 text-xs text-muted">
              Solved problems and retry volume grouped by topic.
            </p>
          </div>
          {analytics.topicStatistics.length === 0 ? (
            <p className="mt-5 rounded-xl bg-surface-muted p-4 text-sm text-muted">
              Topic insights will appear after you submit public problems that have topic tags.
            </p>
          ) : (
            <div className="mt-5 max-h-[340px] space-y-4 overflow-y-auto pr-1">
              {analytics.topicStatistics.map((item) => (
                <div key={item.topicSlug} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="truncate text-sm font-medium text-foreground">
                      {item.topicName}
                    </p>
                    <span className="shrink-0 text-xs font-semibold tabular-nums text-accent">
                      {item.accuracyPercent}%
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${item.topicName} accuracy`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={item.accuracyPercent}
                    className="h-2 overflow-hidden rounded-full bg-surface-muted"
                  >
                    <div
                      className="h-full rounded-full bg-accent transition-all duration-300"
                      style={{ width: `${item.accuracyPercent}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted">
                    {item.solvedProblems}/{item.attemptedProblems} solved ·{" "}
                    {item.submissions} submissions · {item.retryAttempts} retries
                  </p>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Difficulty Performance
            </h2>
            <p className="mt-1 text-xs text-muted">
              Solve distribution across Rookie to Mindbend levels.
            </p>
          </div>
          {analytics.difficultyStatistics.length === 0 ? (
            <p className="mt-5 rounded-xl bg-surface-muted p-4 text-sm text-muted">
              Difficulty insights will appear after your first public submission.
            </p>
          ) : (
            <div className="mt-5 max-h-[340px] space-y-4 overflow-y-auto pr-1">
              {analytics.difficultyStatistics.map((item) => (
                <div key={item.difficulty} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-foreground">
                      {formatDifficulty(item.difficulty)}
                    </p>
                    <span className="text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {item.accuracyPercent}%
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${item.difficulty} accuracy`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={item.accuracyPercent}
                    className="h-2 overflow-hidden rounded-full bg-surface-muted"
                  >
                    <div
                      className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-300"
                      style={{ width: `${item.accuracyPercent}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted">
                    {item.solvedProblems}/{item.attemptedProblems} solved · Avg
                    solve time: {formatSolveDuration(item.averageSolveTimeSeconds)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      {gamification && (
        <section
          aria-labelledby="gamification-title"
          className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2
                id="gamification-title"
                className="text-base font-semibold text-foreground"
              >
                Level {gamification.summary.level} Progress
              </h2>
              <p className="mt-1 text-xs text-muted">
                {gamification.summary.xpToNextLevel} XP needed to reach Level{" "}
                {gamification.summary.level + 1}.
              </p>
            </div>
            <span className="text-xs font-semibold tabular-nums text-accent">
              {gamification.summary.xpIntoLevel} / 500 XP
            </span>
          </div>

          <div
            className="mt-3 h-2 overflow-hidden rounded-full bg-surface-muted"
            role="progressbar"
            aria-label="XP level progress"
            aria-valuemin={0}
            aria-valuemax={500}
            aria-valuenow={gamification.summary.xpIntoLevel}
          >
            <div
              className="h-full rounded-full bg-accent transition-all duration-300"
              style={{
                width: `${Math.min(100, (gamification.summary.xpIntoLevel / 500) * 100)}%`,
              }}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <p>
              Latest reward:{" "}
              {latestXp ? (
                <Link
                  href={`/problems/${encodeURIComponent(latestXp.problemSlug)}`}
                  className="font-semibold text-foreground hover:text-accent"
                >
                  {latestXp.problemTitle}
                </Link>
              ) : (
                <span className="font-medium text-foreground">
                  Solve a public problem to earn XP
                </span>
              )}
            </p>
            <p className="tabular-nums">
              {latestXp ? (
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  +{latestXp.amount} XP
                </span>
              ) : null}
              {latestXp && latestRating ? " · " : ""}
              {latestRating
                ? `Rating ${latestRating.ratingBefore} → ${latestRating.ratingAfter}`
                : `Rating ${gamification.summary.rating.toLocaleString("en-IN")}`}
            </p>
          </div>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-base font-semibold text-foreground">
              Recent Submissions
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Your latest five attempts across all problems.
            </p>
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
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-surface-muted/50 text-xs text-muted">
                  <tr>
                    <th className="px-5 py-3 font-medium">Problem</th>
                    <th className="px-4 py-3 font-medium">Language</th>
                    <th className="px-4 py-3 font-medium">Verdict</th>
                    <th className="px-4 py-3 font-medium">Tests</th>
                    <th className="px-5 py-3 font-medium">Submitted</th>
                  </tr>
                </thead>

                <tbody>
                  {recentSubmissions.map((submission) => (
                    <tr
                      key={submission.submissionId}
                      className="border-t border-border transition hover:bg-surface-muted/30"
                    >
                      <td className="px-5 py-3.5">
                        <Link
                          href={`/problems/${encodeURIComponent(submission.problemSlug)}`}
                          className="font-semibold text-foreground hover:text-accent"
                        >
                          {submission.problemTitle}
                        </Link>
                      </td>

                      <td className="px-4 py-3.5 text-xs text-muted">
                        {formatLanguage(submission.language)}
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${verdictClass(submission.verdict)}`}
                        >
                          {formatVerdict(submission.verdict)}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-xs tabular-nums text-foreground">
                        {submission.passedTestCases}/
                        {submission.totalTestCases}
                      </td>

                      <td className="px-5 py-3.5 text-xs text-muted">
                        {formatDate(submission.submittedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <h2 className="text-base font-semibold text-foreground">
              Solved Problems
            </h2>
            <Link
              href="/problems"
              className="text-xs font-semibold text-accent hover:underline"
            >
              View All →
            </Link>
          </div>

          {solvedProblems.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="font-medium">Your solved list is empty</p>
              <p className="mt-2 text-sm text-muted">
                An Accepted submission on a public problem will appear here.
              </p>
            </div>
          ) : (
            <div className="max-h-[360px] divide-y divide-border space-y-2 overflow-y-auto p-3">
              {solvedProblems.map((problem) => (
                <Link
                  key={problem.slug}
                  href={`/problems/${encodeURIComponent(problem.slug)}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-muted/30 px-4 py-3 transition hover:border-accent/40 hover:bg-surface-muted/60"
                >
                  <div className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-foreground">
                      {problem.title}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted">
                      {problem.slug}
                    </span>
                  </div>

                  <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    {formatDifficulty(problem.difficulty)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </section>
  );
}