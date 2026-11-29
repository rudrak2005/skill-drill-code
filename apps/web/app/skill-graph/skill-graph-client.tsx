"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface CalculatedTopicMastery {
  topicId: string;
  topicSlug: string;
  topicName: string;
  masteryScore: number;
  masteryLevel: string;
  solvedCount: number;
  attemptCount: number;
  errorCount: number;
  hintCount: number;
  retryRatio: number;
  accuracyPercent: number;
  recencyFactor: number;
  avgSolveTimeSeconds: number | null;
  lastActivityAt: string | null;
  difficultyBreakdown: Record<string, number>;
  errorBreakdown: Record<string, number>;
}

interface RadarDimension {
  dimension: string;
  score: number;
  topicSlugs: string[];
}

interface SkillGraphResponse {
  version: string;
  overallMastery: {
    score: number;
    level: string;
    evaluatedTopicsCount: number;
    activeTopicsCount: number;
  };
  strongestTopics: Array<{
    slug: string;
    name: string;
    masteryScore: number;
    masteryLevel: string;
  }>;
  weakestTopics: Array<{
    slug: string;
    name: string;
    masteryScore: number;
    masteryLevel: string;
    errorCount: number;
  }>;
  radarData: RadarDimension[];
  graph: {
    nodes: Array<{
      id: string;
      name: string;
      masteryScore: number;
      masteryLevel: string;
      solvedCount: number;
      attemptCount: number;
      accuracyPercent: number;
    }>;
    edges: Array<{
      source: string;
      target: string;
      relationship: string;
    }>;
  };
  topicMasteries: CalculatedTopicMastery[];
}

function getTierBadgeClass(tier: string) {
  switch (tier.toLowerCase()) {
    case "grandmaster":
      return "border-purple-500/30 bg-purple-500/10 text-purple-600 dark:text-purple-400";
    case "master":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400";
    case "proficient":
      return "border-accent/30 bg-accent-soft text-accent";
    case "competent":
      return "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400";
    default:
      return "border-border bg-surface-muted text-muted";
  }
}

function formatSolveDuration(seconds: number | null): string {
  if (!seconds || seconds <= 0) return "N/A";
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

export function SkillGraphClient() {
  const [data, setData] = useState<SkillGraphResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterTier, setFilterTier] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const loadGraph = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const endpoint = isRefresh
        ? `${API_BASE_URL}/skills/graph/refresh`
        : `${API_BASE_URL}/skills/graph`;
      const response = await fetch(endpoint, {
        method: isRefresh ? "POST" : "GET",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error("Please log in to view your personalized Skill Graph.");
        }
        throw new Error(`Failed to load skill graph (${response.status})`);
      }

      const json = await response.json();
      setData(json.data ?? json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load Skill Graph.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadGraph(false);
  }, [loadGraph]);

  // Filtered topic cards
  const filteredTopics = useMemo(() => {
    if (!data?.topicMasteries) return [];
    return data.topicMasteries.filter((topic) => {
      const matchesSearch =
        topic.topicName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        topic.topicSlug.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;
      if (filterTier === "ALL") return true;
      if (filterTier === "ACTIVE") return topic.attemptCount > 0;
      return topic.masteryLevel.toUpperCase() === filterTier;
    });
  }, [data?.topicMasteries, filterTier, searchQuery]);

  // SVG Radar Points calculation
  const radarSvgPoints = useMemo(() => {
    if (!data?.radarData || data.radarData.length === 0) return "";
    const totalAxes = data.radarData.length;
    const center = 150;
    const radius = 95;

    return data.radarData
      .map((item, index) => {
        const angle = (Math.PI * 2 / totalAxes) * index - Math.PI / 2;
        const normalized = Math.max(0.08, Math.min(1.0, item.score / 100));
        const r = radius * normalized;
        const x = center + r * Math.cos(angle);
        const y = center + r * Math.sin(angle);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [data?.radarData]);

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-surface-muted" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="h-32 animate-pulse rounded-2xl border border-border bg-surface"
            />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-2xl border border-border bg-surface" />
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="mx-auto max-w-6xl space-y-4 px-4 py-8">
        <h1 className="text-3xl font-bold tracking-tight">DSA Skill Graph</h1>
        <div
          role="alert"
          className="rounded-2xl border border-red-500/30 bg-red-500/5 p-5"
        >
          <p className="font-semibold text-foreground">Unable to load skill graph</p>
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
              onClick={() => void loadGraph(false)}
              className="mt-4 inline-flex rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold hover:bg-surface-muted"
            >
              Try again
            </button>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
            Adaptive Placement Engine · Phase 4
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">
            DSA Skill Graph
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Topic mastery aggregated across solved volume, difficulty depth, recency retention, error patterns, and solve efficiency.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => void loadGraph(true)}
            disabled={refreshing}
            className="inline-flex items-center justify-center rounded-xl border border-border px-4 py-2.5 text-sm font-semibold transition hover:bg-surface-muted disabled:opacity-50"
          >
            {refreshing ? "Re-calculating…" : "Refresh graph"}
          </button>
          <Link
            href="/problems"
            className="inline-flex w-fit items-center justify-center rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Practice problems →
          </Link>
        </div>
      </header>

      {/* Top 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Overall Score */}
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium text-muted">Overall Mastery</p>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${getTierBadgeClass(data.overallMastery.level)}`}
            >
              {data.overallMastery.level}
            </span>
          </div>
          <p className="mt-4 text-3xl font-bold tabular-nums">
            {data.overallMastery.score}%
          </p>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full bg-accent transition-all duration-500"
              style={{ width: `${Math.min(100, data.overallMastery.score)}%` }}
            />
          </div>
          <p className="mt-2 text-xs leading-5 text-muted">
            {data.overallMastery.activeTopicsCount} of {data.overallMastery.evaluatedTopicsCount} curriculum topics active
          </p>
        </article>

        {/* Strongest Topics */}
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium text-muted">Strongest Topics</p>
            <span className="grid size-8 place-items-center rounded-xl bg-emerald-500/10 text-base font-semibold text-emerald-600 dark:text-emerald-400">
              ★
            </span>
          </div>
          <div className="mt-3 space-y-2">
            {data.strongestTopics.length === 0 ? (
              <p className="text-xs text-muted pt-2">Solve problems to unlock topic mastery</p>
            ) : (
              data.strongestTopics.map((item) => (
                <div key={item.slug} className="flex items-center justify-between text-xs">
                  <span className="font-semibold">{item.name}</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {item.masteryScore}%
                  </span>
                </div>
              ))
            )}
          </div>
        </article>

        {/* Recommended Focus */}
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium text-muted">Recommended Focus</p>
            <span className="grid size-8 place-items-center rounded-xl bg-amber-500/10 text-base font-semibold text-amber-600 dark:text-amber-400">
              !
            </span>
          </div>
          <div className="mt-3 space-y-2">
            {data.weakestTopics.length === 0 ? (
              <p className="text-xs text-muted pt-2">No weak topics flagged yet</p>
            ) : (
              data.weakestTopics.map((item) => (
                <div key={item.slug} className="flex items-center justify-between text-xs">
                  <span className="font-semibold">{item.name}</span>
                  <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                    {item.errorCount} error{item.errorCount === 1 ? "" : "s"}
                  </span>
                </div>
              ))
            )}
          </div>
        </article>

        {/* Graph Lineage */}
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium text-muted">Knowledge Lineage</p>
            <span className="grid size-8 place-items-center rounded-xl bg-accent-soft text-base font-semibold text-accent">
              ☊
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl border border-border bg-surface-muted/50 p-2.5">
              <p className="text-2xl font-bold tabular-nums">{data.graph.nodes.length}</p>
              <p className="text-[10px] uppercase font-medium text-muted">Topic Nodes</p>
            </div>
            <div className="rounded-xl border border-border bg-surface-muted/50 p-2.5">
              <p className="text-2xl font-bold tabular-nums">{data.graph.edges.length}</p>
              <p className="text-[10px] uppercase font-medium text-muted">Prerequisites</p>
            </div>
          </div>
        </article>
      </div>

      {/* Visual Radar & Lineage Section */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Radar Chart Card */}
        <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">Proficiency Radar</h2>
                <p className="mt-1 text-xs text-muted">6 Core algorithmic problem-solving dimensions</p>
              </div>
              <span className="rounded-full border border-border bg-surface-muted px-2.5 py-1 text-xs font-semibold text-muted">
                Spider Analysis
              </span>
            </div>

            <div className="relative mt-6 flex items-center justify-center">
              <svg width="300" height="300" viewBox="0 0 300 300" className="overflow-visible">
                {/* Concentric rings */}
                <circle cx="150" cy="150" r="95" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeDasharray="3 3" />
                <circle cx="150" cy="150" r="70" fill="none" stroke="currentColor" strokeOpacity="0.09" strokeDasharray="3 3" />
                <circle cx="150" cy="150" r="45" fill="none" stroke="currentColor" strokeOpacity="0.07" strokeDasharray="3 3" />
                <circle cx="150" cy="150" r="20" fill="none" stroke="currentColor" strokeOpacity="0.05" strokeDasharray="3 3" />

                {/* Spokes */}
                {data.radarData.map((_, i) => {
                  const angle = (Math.PI * 2 / data.radarData.length) * i - Math.PI / 2;
                  const x2 = 150 + 95 * Math.cos(angle);
                  const y2 = 150 + 95 * Math.sin(angle);
                  return (
                    <line
                      key={`spoke-${i}`}
                      x1="150"
                      y1="150"
                      x2={x2}
                      y2={y2}
                      stroke="currentColor"
                      strokeOpacity="0.12"
                    />
                  );
                })}

                {/* Radar Area Polygon */}
                {radarSvgPoints && (
                  <polygon
                    points={radarSvgPoints}
                    fill="var(--accent)"
                    fillOpacity="0.18"
                    stroke="var(--accent)"
                    strokeWidth="2.2"
                  />
                )}

                {/* Dimension Text Labels */}
                {data.radarData.map((d, i) => {
                  const angle = (Math.PI * 2 / data.radarData.length) * i - Math.PI / 2;
                  const xLabel = 150 + 120 * Math.cos(angle);
                  const yLabel = 150 + 120 * Math.sin(angle);
                  return (
                    <text
                      key={d.dimension}
                      x={xLabel}
                      y={yLabel}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className="fill-muted text-[10px] font-semibold"
                    >
                      {d.dimension}
                    </text>
                  );
                })}
              </svg>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-2 border-t border-border pt-4">
            {data.radarData.map((d) => (
              <span
                key={d.dimension}
                className="rounded-full border border-border bg-surface-muted px-2.5 py-1 text-[11px] font-medium"
              >
                {d.dimension}: <b className="text-accent">{d.score}%</b>
              </span>
            ))}
          </div>
        </section>

        {/* Prerequisite & Lineage Flow Card */}
        <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">Prerequisite Knowledge Flow</h2>
                <p className="mt-1 text-xs text-muted">Skill dependency relationships between DSA topics</p>
              </div>
              <span className="rounded-full border border-border bg-surface-muted px-2.5 py-1 text-xs font-semibold text-muted">
                Lineage Map
              </span>
            </div>

            <div className="mt-5 space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {data.graph.edges.map((edge, index) => {
                const sourceNode = data.graph.nodes.find((n) => n.id === edge.source);
                const targetNode = data.graph.nodes.find((n) => n.id === edge.target);
                return (
                  <div
                    key={`${edge.source}-${edge.target}-${index}`}
                    className="flex items-center justify-between rounded-xl border border-border bg-surface-muted/40 p-3 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">{sourceNode?.name ?? edge.source}</span>
                      <span className={`rounded-full border px-1.5 py-0.2 text-[10px] font-bold ${getTierBadgeClass(sourceNode?.masteryLevel ?? "Novice")}`}>
                        {sourceNode?.masteryScore ?? 0}%
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-muted">
                      <span className="text-[10px] uppercase font-mono">{edge.relationship}</span>
                      <span>→</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">{targetNode?.name ?? edge.target}</span>
                      <span className={`rounded-full border px-1.5 py-0.2 text-[10px] font-bold ${getTierBadgeClass(targetNode?.masteryLevel ?? "Novice")}`}>
                        {targetNode?.masteryScore ?? 0}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-border bg-surface-muted/50 p-3 text-xs text-muted">
            <span className="font-semibold text-foreground">Tip:</span> Mastering foundational prerequisite topics increases your accuracy and solve velocity on downstream algorithm families.
          </div>
        </section>
      </div>

      {/* Curriculum Topic Mastery Cards Grid */}
      <section className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Topic Mastery Breakdown</h2>
            <p className="mt-1 text-sm text-muted">Individual mastery scores with retention decay and retry efficiency</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Search topic…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs text-foreground outline-none focus:border-accent"
            />

            <div className="flex rounded-xl border border-border bg-surface-muted p-0.5 text-xs">
              {["ALL", "ACTIVE", "GRANDMASTER", "MASTER", "PROFICIENT", "NOVICE"].map((tier) => (
                <button
                  key={tier}
                  onClick={() => setFilterTier(tier)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    filterTier === tier ? "bg-accent text-white" : "text-muted hover:text-foreground"
                  }`}
                >
                  {tier}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredTopics.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface p-12 text-center text-sm text-muted">
            No topics match the selected search or proficiency filter.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTopics.map((topic) => (
              <article
                key={topic.topicSlug}
                className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-sm transition hover:border-border-strong"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-foreground text-base">{topic.topicName}</h3>
                      <p className="font-mono text-xs text-muted">{topic.topicSlug}</p>
                    </div>
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${getTierBadgeClass(topic.masteryLevel)}`}>
                      {topic.masteryLevel}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-4">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-muted">Mastery</span>
                      <span className="font-bold text-foreground">{topic.masteryScore}%</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className="h-full bg-accent transition-all duration-300"
                        style={{ width: `${Math.min(100, topic.masteryScore)}%` }}
                      />
                    </div>
                  </div>

                  {/* Stats tiles */}
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-xl border border-border bg-surface-muted/50 p-2">
                      <p className="font-bold text-foreground">{topic.solvedCount}</p>
                      <p className="text-[10px] text-muted">Solved</p>
                    </div>
                    <div className="rounded-xl border border-border bg-surface-muted/50 p-2">
                      <p className="font-bold text-foreground">{topic.accuracyPercent}%</p>
                      <p className="text-[10px] text-muted">Accuracy</p>
                    </div>
                    <div className="rounded-xl border border-border bg-surface-muted/50 p-2">
                      <p className="font-bold text-foreground">{topic.retryRatio}x</p>
                      <p className="text-[10px] text-muted">Retries</p>
                    </div>
                  </div>

                  {/* Difficulty pills */}
                  <div className="mt-3.5 flex flex-wrap gap-1.5 text-[10px]">
                    {Object.entries(topic.difficultyBreakdown).length === 0 ? (
                      <span className="text-muted text-[11px]">No solved problems yet</span>
                    ) : (
                      Object.entries(topic.difficultyBreakdown).map(([diff, count]) => (
                        <span
                          key={diff}
                          className="rounded-md border border-border bg-surface-muted px-2 py-0.5 font-semibold text-muted"
                        >
                          {diff}: {count}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-border pt-3 text-xs text-muted">
                  <span>Retention: <b className="text-foreground">{(topic.recencyFactor * 100).toFixed(0)}%</b></span>
                  <span>Avg solve: <b className="text-foreground">{formatSolveDuration(topic.avgSolveTimeSeconds)}</b></span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
