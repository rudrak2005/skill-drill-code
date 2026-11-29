"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface RoadmapStage {
  stageIndex: number;
  title: string;
  subtitle: string;
  targetTopics: string[];
  minMasteryRequired: number;
  estimatedHours: number;
  status: "COMPLETED" | "IN_PROGRESS" | "LOCKED";
  progressPercentage: number;
  keyMilestones: string[];
}

interface DailyRoadmapTask {
  id: string;
  title: string;
  description: string;
  category: "WEAK_TOPIC_RECOVERY" | "SPACED_REVIEW" | "DIFFICULTY_STEP_UP" | "CONCEPT_CHECK";
  estimatedMinutes: number;
  completed: boolean;
  problemId?: string;
  problemSlug?: string;
  problemTitle?: string;
  difficulty?: string;
  targetTopic?: string;
  actionUrl?: string;
}

interface DailyPlan {
  date: string;
  targetDailyMinutes: number;
  completedMinutes: number;
  tasks: DailyRoadmapTask[];
}

interface ReadinessBreakdown {
  coreDsaScore: number;
  advancedParadigmsScore: number;
  breadthScore: number;
  consistencyScore: number;
  overallReadinessScore: number;
  tierTarget: string;
  readinessLabel: string;
}

interface RoadmapResponse {
  version: string;
  targetRole: string;
  targetCompanyTier: string;
  targetDailyMinutes: number;
  targetCompletionDate: string | null;
  readiness: ReadinessBreakdown;
  currentStageIndex: number;
  currentStage: RoadmapStage;
  stages: RoadmapStage[];
  dailyPlan: DailyPlan;
  lastGeneratedAt: string;
}

function displayDifficulty(value?: string): string {
  if (!value) return "";
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function displayCategory(cat: string): string {
  switch (cat) {
    case "WEAK_TOPIC_RECOVERY":
    case "WEAK_TOPIC":
      return "Focus topic";
    case "SPACED_REVIEW":
      return "Spaced review";
    case "DIFFICULTY_STEP_UP":
      return "Step up";
    case "CONCEPT_CHECK":
    default:
      return "Concept";
  }
}

function displayTier(tier: string): string {
  switch (tier) {
    case "tier-1":
      return "Tier 1: FAANG & top tech";
    case "tier-2":
      return "Tier 2: High-growth tech";
    case "tier-3":
    default:
      return "Tier 3: Enterprise & startups";
  }
}

export function RoadmapClient() {
  const [data, setData] = useState<RoadmapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Settings modal
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [editRole, setEditRole] = useState("Full Stack / SDE");
  const [editTier, setEditTier] = useState("tier-1");
  const [editMinutes, setEditMinutes] = useState(45);
  const [savingTarget, setSavingTarget] = useState(false);

  const loadRoadmap = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const endpoint = isRefresh ? `${API_BASE_URL}/roadmap/refresh` : `${API_BASE_URL}/roadmap`;
      const method = isRefresh ? "POST" : "GET";
      const res = await fetch(endpoint, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
      });

      if (!res.ok) {
        if (res.status === 401) {
          throw new Error("Please log in to view your personalized roadmap.");
        }
        throw new Error(`Failed to load roadmap (${res.status})`);
      }

      const raw = await res.json();
      const payload = (raw?.data ?? raw) as RoadmapResponse;
      if (!payload || typeof payload !== "object") {
        throw new Error("Invalid roadmap response format received from server.");
      }

      setData(payload);
      setEditRole(payload.targetRole || "Full Stack / SDE");
      setEditTier(payload.targetCompanyTier || "tier-1");
      setEditMinutes(payload.targetDailyMinutes || 45);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load roadmap.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadRoadmap();
  }, [loadRoadmap]);

  const toggleTask = async (taskId: string) => {
    if (!data) return;

    const currentTasks = data.dailyPlan?.tasks ?? [];
    const updatedTasks = currentTasks.map((t) =>
      t.id === taskId ? { ...t, completed: !t.completed } : t
    );
    const newCompletedMins = updatedTasks
      .filter((t) => t.completed)
      .reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);

    setData({
      ...data,
      dailyPlan: {
        ...data.dailyPlan,
        completedMinutes: newCompletedMins,
        tasks: updatedTasks,
      },
    });

    try {
      const res = await fetch(`${API_BASE_URL}/roadmap/tasks/${encodeURIComponent(taskId)}/toggle`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });

      if (!res.ok) {
        void loadRoadmap();
      }
    } catch {
      void loadRoadmap();
    }
  };

  const handleSaveTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTarget(true);

    try {
      const res = await fetch(`${API_BASE_URL}/roadmap/target`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetRole: editRole,
          targetCompanyTier: editTier,
          targetDailyMinutes: editMinutes,
        }),
      });

      if (!res.ok) {
        throw new Error(`Failed to update target (${res.status})`);
      }

      const raw = await res.json();
      const payload = (raw?.data ?? raw) as RoadmapResponse;
      setData(payload);
      setShowSettingsModal(false);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSavingTarget(false);
    }
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl space-y-6">
        <div className="h-8 w-60 animate-pulse rounded-lg bg-surface-muted" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-border bg-surface" />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface" />
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="mx-auto max-w-6xl space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Personalized Roadmap
        </h1>
        <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/5 p-6">
          <p className="font-semibold text-foreground">Unable to load roadmap</p>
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
              onClick={() => void loadRoadmap(false)}
              className="mt-4 inline-flex rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold hover:bg-surface-muted"
            >
              Try again
            </button>
          )}
        </div>
      </main>
    );
  }

  const dailyPlan = data.dailyPlan ?? {
    date: new Date().toISOString().slice(0, 10),
    targetDailyMinutes: data.targetDailyMinutes || 45,
    completedMinutes: 0,
    tasks: [],
  };
  const readiness = data.readiness ?? {
    overallReadinessScore: 0,
    coreDsaScore: 0,
    advancedParadigmsScore: 0,
    breadthScore: 0,
    consistencyScore: 0,
    tierTarget: data.targetCompanyTier || "tier-1",
    readinessLabel: "Getting Started",
  };
  const stages = Array.isArray(data.stages) ? data.stages : [];
  const dailyProgressPercent = Math.min(
    100,
    Math.round(((dailyPlan.completedMinutes || 0) / Math.max(1, dailyPlan.targetDailyMinutes || 45)) * 100)
  );

  return (
    <main className="mx-auto max-w-6xl space-y-8">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex rounded-full border border-border bg-surface-muted px-2.5 py-1 text-xs font-semibold text-muted">
              {displayTier(data.targetCompanyTier)}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Personalized Roadmap
          </h1>
          <p className="mt-1 text-sm text-muted">
            Target role: <span className="font-semibold text-foreground">{data.targetRole}</span> · Daily commitment:{" "}
            <span className="font-semibold text-foreground">{data.targetDailyMinutes} min / day</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowSettingsModal(true)}
            className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            Edit targets
          </button>
          <button
            onClick={() => void loadRoadmap(true)}
            disabled={refreshing}
            className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            {refreshing ? "Updating…" : "Refresh"}
          </button>
        </div>
      </header>

      {/* Top Readiness & Progress Metrics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Readiness Index */}
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-muted">
            <span className="font-medium">Interview readiness</span>
            <span className="font-semibold text-foreground">{readiness.overallReadinessScore}%</span>
          </div>
          <p className="mt-3 text-3xl font-bold tabular-nums text-foreground">
            {readiness.overallReadinessScore}%
          </p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-accent transition-all duration-500"
              style={{ width: `${readiness.overallReadinessScore}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted leading-relaxed">{readiness.readinessLabel}</p>
        </article>

        {/* Core DSA Mastery */}
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-muted">
            <span className="font-medium">Core DSA mastery</span>
            <span className="font-semibold text-foreground">{readiness.coreDsaScore}%</span>
          </div>
          <p className="mt-3 text-3xl font-bold tabular-nums text-foreground">
            {readiness.coreDsaScore}%
          </p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-accent transition-all duration-500"
              style={{ width: `${readiness.coreDsaScore}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted leading-relaxed">Linear structures & search</p>
        </article>

        {/* Advanced Paradigms */}
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-muted">
            <span className="font-medium">Advanced paradigms</span>
            <span className="font-semibold text-foreground">{readiness.advancedParadigmsScore}%</span>
          </div>
          <p className="mt-3 text-3xl font-bold tabular-nums text-foreground">
            {readiness.advancedParadigmsScore}%
          </p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-accent transition-all duration-500"
              style={{ width: `${readiness.advancedParadigmsScore}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted leading-relaxed">Trees, graphs, dynamic programming</p>
        </article>

        {/* Daily Plan Meter */}
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-muted">
            <span className="font-medium">Daily commitment</span>
            <span className="font-semibold text-foreground">{dailyProgressPercent}%</span>
          </div>
          <p className="mt-3 text-3xl font-bold tabular-nums text-foreground">
            {dailyPlan.completedMinutes} <span className="text-base font-normal text-muted">/ {dailyPlan.targetDailyMinutes}m</span>
          </p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-accent transition-all duration-500"
              style={{ width: `${dailyProgressPercent}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted leading-relaxed">
            {(dailyPlan.tasks || []).filter((t) => t.completed).length} of {(dailyPlan.tasks || []).length} tasks completed
          </p>
        </article>
      </section>

      {/* Interactive Daily Plan */}
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-foreground">Today&apos;s action plan</h2>
              <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-xs text-muted">
                {dailyPlan.date}
              </span>
            </div>
            <p className="mt-1 text-sm text-muted">
              Interactive challenges recommended for your current curriculum stage.
            </p>
          </div>
          <Link
            href="/recommendations"
            className="text-xs font-medium text-accent hover:underline"
          >
            View recommendations →
          </Link>
        </div>

        <div className="mt-4 space-y-2.5">
          {(dailyPlan.tasks || []).map((task) => (
            <div
              key={task.id}
              className={`flex flex-col gap-3 rounded-xl border p-4 transition sm:flex-row sm:items-center sm:justify-between ${
                task.completed
                  ? "border-emerald-500/30 bg-emerald-500/5 opacity-80"
                  : "border-border bg-surface hover:border-accent/40"
              }`}
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={task.completed}
                  onChange={() => void toggleTask(task.id)}
                  aria-label={task.title}
                  className="mt-1 size-4 cursor-pointer rounded border-border text-accent focus:ring-accent"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-sm font-semibold ${
                        task.completed ? "line-through text-muted" : "text-foreground"
                      }`}
                    >
                      {task.title}
                    </span>
                    <span className="inline-flex rounded-full border border-border bg-surface-muted px-2 py-0.5 text-xs font-medium text-muted">
                      {displayCategory(task.category)}
                    </span>
                    {task.difficulty && (
                      <span className="inline-flex rounded-full border border-border bg-surface-muted px-2 py-0.5 text-xs font-medium text-muted">
                        {displayDifficulty(task.difficulty)}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted leading-relaxed">{task.description}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 self-end sm:self-center">
                <span className="text-xs text-muted">~{task.estimatedMinutes} min</span>
                {task.actionUrl && (
                  <Link
                    href={task.actionUrl}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium transition hover:bg-surface-muted"
                  >
                    Solve →
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Multi-Stage Curriculum Track Plan */}
      <section className="space-y-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-foreground">Curriculum stages</h2>
            <span className="inline-flex rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-muted">
              Stage {data.currentStageIndex + 1} active
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            Stages automatically advance as your Skill Graph mastery meets prerequisite thresholds.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {stages.map((stage) => {
            const isCompleted = stage.status === "COMPLETED";
            const isInProgress = stage.status === "IN_PROGRESS";

            return (
              <div
                key={stage.stageIndex}
                className={`rounded-2xl border p-5 transition ${
                  isInProgress
                    ? "border-accent bg-surface shadow-sm"
                    : isCompleted
                    ? "border-emerald-500/30 bg-emerald-500/5"
                    : "border-border bg-surface/60 opacity-60"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-medium text-muted">
                      Stage {stage.stageIndex + 1}
                    </span>
                    <h3 className="mt-0.5 text-base font-semibold text-foreground">{stage.title}</h3>
                    <p className="text-xs text-muted">{stage.subtitle}</p>
                  </div>
                  {isCompleted ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      ✓ Completed
                    </span>
                  ) : isInProgress ? (
                    <span className="inline-flex items-center rounded-full border border-accent/30 bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                      Active
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-muted">
                      Locked
                    </span>
                  )}
                </div>

                {/* Progress bar */}
                <div className="mt-4">
                  <div className="flex justify-between text-xs text-muted mb-1">
                    <span>Mastery progress</span>
                    <span className="font-semibold text-foreground">
                      {stage.progressPercentage}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isCompleted ? "bg-emerald-500" : isInProgress ? "bg-accent" : "bg-muted"
                      }`}
                      style={{ width: `${stage.progressPercentage}%` }}
                    />
                  </div>
                </div>

                {/* Key Milestones */}
                <div className="mt-4 space-y-1.5 border-t border-border pt-3">
                  <p className="text-xs font-semibold text-foreground">Milestones:</p>
                  <ul className="space-y-1 text-xs text-muted">
                    {stage.keyMilestones.map((m, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="text-accent">•</span>
                        <span>{m}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  {stage.targetTopics.map((topic) => (
                    <span
                      key={topic}
                      className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-xs text-muted"
                    >
                      {topic}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Target Settings Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-base font-bold text-foreground">Roadmap settings</h3>
              <button
                onClick={() => setShowSettingsModal(false)}
                className="text-muted hover:text-foreground text-sm font-semibold"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveTarget} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-muted">
                  Target role
                </label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-accent focus:ring-2 focus:ring-accent/15"
                >
                  <option value="Full Stack / SDE">Full Stack / SDE (General DSA + Systems)</option>
                  <option value="Backend Engineer">Backend Specialist (Deep Algorithms & Concurrency)</option>
                  <option value="Frontend Specialist">Frontend Engineer (DOM, Trees, Graph UI)</option>
                  <option value="Algorithms & Machine Learning">Algorithm Engineer (Math, DP, Graphs)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted">
                  Company tier
                </label>
                <select
                  value={editTier}
                  onChange={(e) => setEditTier(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-accent focus:ring-2 focus:ring-accent/15"
                >
                  <option value="tier-1">Tier 1: FAANG & top tech (Google, Meta, Uber, Amazon)</option>
                  <option value="tier-2">Tier 2: High-growth tech (Stripe, Airbnb, Coinbase)</option>
                  <option value="tier-3">Tier 3: Enterprise & startups</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted">
                  Daily commitment
                </label>
                <div className="mt-2 flex items-center gap-2">
                  {[30, 45, 60, 90].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setEditMinutes(mins)}
                      className={`flex-1 rounded-xl border py-2 text-xs font-semibold transition ${
                        editMinutes === mins
                          ? "border-accent bg-accent text-white"
                          : "border-border bg-surface text-muted hover:border-accent/40"
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-2.5 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(false)}
                  className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTarget}
                  className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
                >
                  {savingTarget ? "Saving…" : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
