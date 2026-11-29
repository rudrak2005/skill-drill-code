"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface RecommendationItem {
  strategy: "WEAK_TOPIC" | "SPACED_REVIEW" | "DIFFICULTY_STEP_UP" | "PREREQUISITE_REINFORCE";
  priorityScore: number;
  reason: string;
  problemId: string;
  problemSlug: string;
  problemTitle: string;
  difficulty: string;
  targetTopicSlug?: string;
  targetTopicName?: string;
}

interface RecommendationsResponse {
  version: string;
  totalGenerated: number;
  nextBestChallenge: RecommendationItem | null;
  recommendations: RecommendationItem[];
}

function getStrategyBadge(strategy: string) {
  switch (strategy) {
    case "WEAK_TOPIC":
      return {
        label: "Weak Topic Reinforcement",
        classes: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
        icon: "⚡",
      };
    case "SPACED_REVIEW":
      return {
        label: "Spaced Repetition Review",
        classes: "border-purple-500/30 bg-purple-500/10 text-purple-600 dark:text-purple-400",
        icon: "↻",
      };
    case "DIFFICULTY_STEP_UP":
      return {
        label: "Difficulty Step-Up",
        classes: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
        icon: "▲",
      };
    case "PREREQUISITE_REINFORCE":
      return {
        label: "Prerequisite Foundation",
        classes: "border-accent/30 bg-accent-soft text-accent",
        icon: "☊",
      };
    default:
      return {
        label: strategy.replace(/_/g, " "),
        classes: "border-border bg-surface-muted text-muted",
        icon: "•",
      };
  }
}

export function RecommendationsClient() {
  const [data, setData] = useState<RecommendationsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeStrategy, setActiveStrategy] = useState<string>("ALL");

  const loadRecommendations = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const endpoint = isRefresh
        ? `${API_BASE_URL}/recommendations/refresh`
        : `${API_BASE_URL}/recommendations`;
      const response = await fetch(endpoint, {
        method: isRefresh ? "POST" : "GET",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error("Please log in to receive personalized problem recommendations.");
        }
        throw new Error(`Failed to load recommendations (${response.status})`);
      }

      const json = await response.json();
      setData(json.data ?? json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load recommendations.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadRecommendations(false);
  }, [loadRecommendations]);

  const handleDismiss = async (problemId: string, strategy: string) => {
    try {
      await fetch(`${API_BASE_URL}/recommendations/${problemId}/dismiss`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ strategy }),
      });

      // Optimistically remove from state
      setData((prev) => {
        if (!prev) return null;
        const updated = prev.recommendations.filter(
          (r) => !(r.problemId === problemId && r.strategy === strategy),
        );
        return {
          ...prev,
          totalGenerated: updated.length,
          nextBestChallenge: prev.nextBestChallenge?.problemId === problemId && prev.nextBestChallenge?.strategy === strategy
            ? updated[0] ?? null
            : prev.nextBestChallenge,
          recommendations: updated,
        };
      });
    } catch {
      // Ignore
    }
  };

  const filteredItems = useMemo(() => {
    if (!data?.recommendations) return [];
    if (activeStrategy === "ALL") return data.recommendations;
    return data.recommendations.filter((r) => r.strategy === activeStrategy);
  }, [data?.recommendations, activeStrategy]);

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-surface-muted" />
        <div className="h-44 animate-pulse rounded-2xl border border-border bg-surface" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div
              key={index}
              className="h-48 animate-pulse rounded-2xl border border-border bg-surface"
            />
          ))}
        </div>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="mx-auto max-w-6xl space-y-4 px-4 py-8">
        <h1 className="text-3xl font-bold tracking-tight">Adaptive Recommendations</h1>
        <div
          role="alert"
          className="rounded-2xl border border-red-500/30 bg-red-500/5 p-5"
        >
          <p className="font-semibold text-foreground">Unable to load recommendations</p>
          <p className="mt-2 text-sm text-muted">{error}</p>
          {error?.toLowerCase().includes("log in") ? (
            <Link
              href="/login"
              className="mt-4 inline-flex rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white"
            >
              Log in
            </Link>
          ) : (
            <button
              onClick={() => void loadRecommendations(false)}
              className="mt-4 inline-flex rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold hover:bg-surface-muted"
            >
              Try again
            </button>
          )}
        </div>
      </main>
    );
  }

  const { nextBestChallenge } = data;

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
            Adaptive Placement Engine · Phase 4
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">
            Personalized Recommendations
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Algorithmically tailored problem recommendations based on weak-topic detection, spaced review intervals, and difficulty step-up readiness.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/skill-graph"
            className="inline-flex items-center justify-center rounded-xl border border-border px-4 py-2.5 text-sm font-semibold transition hover:bg-surface-muted"
          >
            Skill Graph →
          </Link>
          <button
            onClick={() => void loadRecommendations(true)}
            disabled={refreshing}
            className="inline-flex items-center justify-center rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            {refreshing ? "Re-generating…" : "Refresh"}
          </button>
        </div>
      </header>

      {/* Featured: Next Best Challenge Banner */}
      {nextBestChallenge && (
        <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-accent/30 bg-accent-soft px-2.5 py-0.5 text-xs font-bold text-accent">
                  ★ Next Best Challenge
                </span>
                <span className="text-xs text-muted">Priority urgency: {nextBestChallenge.priorityScore}%</span>
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                {nextBestChallenge.problemTitle}
              </h2>
              <p className="text-sm text-muted max-w-3xl">
                {nextBestChallenge.reason}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="rounded-md border border-border bg-surface-muted px-2.5 py-1 text-xs font-semibold text-muted">
                  Difficulty: <b className="text-foreground">{nextBestChallenge.difficulty}</b>
                </span>
                {nextBestChallenge.targetTopicName && (
                  <span className="rounded-md border border-border bg-surface-muted px-2.5 py-1 text-xs font-semibold text-muted">
                    Topic: <b className="text-foreground">{nextBestChallenge.targetTopicName}</b>
                  </span>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <Link
                href={`/problems/${encodeURIComponent(nextBestChallenge.problemSlug)}`}
                className="inline-flex items-center justify-center rounded-xl bg-accent px-5 py-3 text-sm font-bold text-white transition hover:brightness-110 shadow-sm"
              >
                Solve challenge →
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Strategy Filter Tabs */}
      <section className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Recommendation Queue</h2>
            <p className="text-xs text-muted">Ranked by adaptive priority scoring</p>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-surface-muted p-1 text-xs">
            {[
              { id: "ALL", label: "All Strategies" },
              { id: "WEAK_TOPIC", label: "Weak Topics" },
              { id: "SPACED_REVIEW", label: "Spaced Review" },
              { id: "DIFFICULTY_STEP_UP", label: "Difficulty Step-Up" },
              { id: "PREREQUISITE_REINFORCE", label: "Prerequisites" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveStrategy(tab.id)}
                className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                  activeStrategy === tab.id
                    ? "bg-accent text-white shadow-sm"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface p-12 text-center text-sm text-muted">
            No recommendations currently in this category. Solve more problems or refresh to update recommendations.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((item) => {
              const badge = getStrategyBadge(item.strategy);
              return (
                <article
                  key={`${item.problemId}-${item.strategy}`}
                  className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-sm transition hover:border-border-strong"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.classes}`}>
                        <span>{badge.icon}</span>
                        <span>{badge.label}</span>
                      </span>
                      <span className="text-xs font-mono font-semibold text-muted">
                        {item.priorityScore}%
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-foreground">
                        {item.problemTitle}
                      </h3>
                      <p className="font-mono text-xs text-muted mt-0.5">{item.problemSlug}</p>
                    </div>

                    <p className="text-xs leading-5 text-muted">
                      {item.reason}
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                      <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 font-semibold text-muted">
                        {item.difficulty}
                      </span>
                      {item.targetTopicName && (
                        <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 font-semibold text-muted">
                          {item.targetTopicName}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-border pt-3">
                    <button
                      onClick={() => void handleDismiss(item.problemId, item.strategy)}
                      className="text-xs font-medium text-muted hover:text-foreground"
                    >
                      Dismiss
                    </button>
                    <Link
                      href={`/problems/${encodeURIComponent(item.problemSlug)}`}
                      className="inline-flex items-center justify-center rounded-xl bg-accent px-3.5 py-1.5 text-xs font-semibold text-white transition hover:brightness-110"
                    >
                      Solve problem →
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
