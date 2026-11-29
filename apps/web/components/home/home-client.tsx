"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getCurrentUser, type AuthUser } from "../../lib/auth-api";
import { Icon, type IconName } from "../ui/icons";
import { CodingHeatmap } from "./coding-heatmap";
import { GuestLanding } from "./guest-landing";
import {
  build90DayHeatmap,
  buildAiCoachInsight,
  buildRecentActivities,
  buildWeeklyPerformance,
  formatCountdown,
  type ContestItem,
  type DailyChallengePayload,
  type GamificationPayload,
  type ProgressPayload,
  type PublicProblemItem,
  type RecommendationItem,
} from "./home-types";
import { WeeklyPerformanceChart } from "./weekly-performance-chart";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  (process.env.NODE_ENV === "development"
    ? "http://localhost:4000/api/v1"
    : "")
).replace(/\/+$/, "");

async function fetchJson<T>(path: string): Promise<T | null> {
  if (!API_BASE) return null;
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    cache: "no-store",
  });
  if (!res.ok) return null;
  const raw = await res.json().catch(() => null);
  return (raw?.data ?? raw) as T | null;
}

function getGreeting(hour: number): string {
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "AA";
}

function stripMarkdownExcerpt(text?: string, maxLen = 180): string {
  if (!text) return "Solve today's curated problem to keep your momentum going.";
  const plain = text
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[#*_>-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= maxLen) return plain;
  return `${plain.slice(0, maxLen).trim()}...`;
}

function difficultyBadgeClass(difficulty: string): string {
  const d = difficulty.toUpperCase();
  if (d === "ROOKIE" || d === "EASY") return "text-success border-success/30 bg-success/10";
  if (d === "CORE" || d === "MEDIUM") return "text-warning border-warning/30 bg-warning/10";
  return "text-danger border-danger/30 bg-danger/10";
}

function HomeSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 pb-20 sm:px-6">
      <div className="h-20 animate-pulse rounded-xl border border-border bg-surface" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 animate-pulse rounded-xl border border-border bg-surface"
          />
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="h-72 animate-pulse rounded-xl border border-border bg-surface lg:col-span-7" />
        <div className="h-72 animate-pulse rounded-xl border border-border bg-surface lg:col-span-5" />
      </div>
      <div className="h-44 animate-pulse rounded-xl border border-border bg-surface" />
    </div>
  );
}

export function HomeClient() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [progress, setProgress] = useState<ProgressPayload | null>(null);
  const [daily, setDaily] = useState<DailyChallengePayload | null>(null);
  const [gamification, setGamification] = useState<GamificationPayload | null>(
    null,
  );
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>(
    [],
  );
  const [contests, setContests] = useState<ContestItem[]>([]);
  const [publicProblems, setPublicProblems] = useState<PublicProblemItem[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState<number | null>(null);

  const loadHome = useCallback(async () => {
    const CACHE_KEY = "algoarena_home_cache_v1";
    let usedCache = false;
    try {
      const cachedRaw = sessionStorage.getItem(CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached?.user) {
          setUser(cached.user);
          setProgress(cached.progress ?? null);
          setDaily(cached.daily ?? null);
          setGamification(cached.gamification ?? null);
          setRecommendations(cached.recommendations ?? []);
          setContests(cached.contests ?? []);
          setUnreadNotifications(Number(cached.unreadNotifications ?? 0));
          setDailyGoalMinutes(cached.dailyGoalMinutes ?? null);
          setLoading(false);
          usedCache = true;
        }
      }
    } catch {
      // Ignore storage errors
    }

    if (!usedCache) {
      setLoading(true);
    }
    setError(null);

    try {
      const [
        userRes,
        progressRes,
        dailyRes,
        gamificationRes,
        recRes,
        contestsRes,
        notifRes,
        onboardingRes,
      ] = await Promise.allSettled([
        getCurrentUser(),
        fetchJson<ProgressPayload>("/problems/progress/me"),
        fetchJson<DailyChallengePayload>("/daily-challenge/today"),
        fetchJson<GamificationPayload>("/gamification/me"),
        fetchJson<{ recommendations?: RecommendationItem[] }>(
          "/recommendations?limit=2",
        ),
        fetchJson<ContestItem[] | { data?: ContestItem[] }>("/contests"),
        fetchJson<{ unreadCount?: number }>("/platform-ux/notifications"),
        fetchJson<{ profile?: { dailyGoalMinutes?: number | null } }>(
          "/onboarding",
        ),
      ]);

      const currentUser =
        userRes.status === "fulfilled" ? userRes.value : null;
      setUser(currentUser);

      const contestList =
        contestsRes.status === "fulfilled" && contestsRes.value
          ? Array.isArray(contestsRes.value)
            ? contestsRes.value
            : contestsRes.value.data ?? []
          : [];
      setContests(contestList);

      if (!currentUser) {
        sessionStorage.removeItem(CACHE_KEY);
        const problemsVal = await fetchJson<
          { items?: PublicProblemItem[] } | PublicProblemItem[]
        >("/problems?limit=3");
        if (problemsVal) {
          const list = Array.isArray(problemsVal)
            ? problemsVal
            : problemsVal.items ?? [];
          setPublicProblems(list.slice(0, 3));
        }
        return;
      }

      const nextProgress =
        progressRes.status === "fulfilled" ? progressRes.value : null;
      const nextDaily =
        dailyRes.status === "fulfilled" ? dailyRes.value : null;
      const nextGamification =
        gamificationRes.status === "fulfilled" ? gamificationRes.value : null;
      const nextRecs =
        recRes.status === "fulfilled" && recRes.value?.recommendations
          ? recRes.value.recommendations.slice(0, 2)
          : [];
      const nextUnread =
        notifRes.status === "fulfilled" && notifRes.value
          ? Number(notifRes.value.unreadCount ?? 0)
          : 0;
      const nextGoalMinutes =
        onboardingRes.status === "fulfilled" && onboardingRes.value?.profile
          ? (onboardingRes.value.profile.dailyGoalMinutes ?? null)
          : null;

      setProgress(nextProgress);
      setDaily(nextDaily);
      setGamification(nextGamification);
      setRecommendations(nextRecs);
      setUnreadNotifications(nextUnread);
      setDailyGoalMinutes(nextGoalMinutes);

      try {
        sessionStorage.setItem(
          CACHE_KEY,
          JSON.stringify({
            user: currentUser,
            progress: nextProgress,
            daily: nextDaily,
            gamification: nextGamification,
            recommendations: nextRecs,
            contests: contestList,
            unreadNotifications: nextUnread,
            dailyGoalMinutes: nextGoalMinutes,
          }),
        );
      } catch {
        // Ignore quota errors
      }
    } catch (err) {
      if (!usedCache) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load your SkillDrillCode workspace.",
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHome();
  }, [loadHome]);

  const now = new Date();
  const greeting = getGreeting(now.getHours());
  const formattedDate = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const submissions = progress?.recentSubmissions ?? [];
  const heatmap = useMemo(() => build90DayHeatmap(submissions), [submissions]);
  const weeklyPoints = useMemo(
    () => buildWeeklyPerformance(submissions),
    [submissions],
  );
  const aiInsight = useMemo(
    () =>
      buildAiCoachInsight(
        progress?.analytics?.topicStatistics ?? [],
        recommendations,
      ),
    [progress?.analytics?.topicStatistics, recommendations],
  );
  const recentActivities = useMemo(
    () => buildRecentActivities(progress, gamification),
    [progress, gamification],
  );

  const upcomingContests = useMemo(
    () =>
      contests
        .filter((c) => c.state === "UPCOMING" || c.state === "LIVE")
        .slice(0, 3),
    [contests],
  );

  const weeklyTarget =
    dailyGoalMinutes && dailyGoalMinutes > 0
      ? Math.max(3, Math.round((dailyGoalMinutes * 7) / 30))
      : null;

  if (loading) {
    return <HomeSkeleton />;
  }

  if (error) {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-10">
        <div className="rounded-xl border border-border bg-surface p-6">
          <p className="text-sm font-semibold text-danger">
            Failed to load Home Page
          </p>
          <p className="mt-1 text-xs text-muted">{error}</p>
          <button
            type="button"
            onClick={() => void loadHome()}
            className="mt-4 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // ---------------- GUEST / UNAUTHENTICATED LANDING PAGE ----------------
  if (!user) {
    return (
      <GuestLanding
        publicProblems={publicProblems}
        upcomingContests={upcomingContests}
        showHeader={false}
      />
    );
  }

  // ---------------- LOGGED-IN USER HOME PAGE (ALL 8 SECTIONS) ----------------
  const solvedCount = progress?.totals?.solvedProblems ?? 0;
  const currentStreak =
    typeof daily?.streak === "number"
      ? daily.streak
      : Number(daily?.streak?.current ?? 0);
  const accuracy = progress?.totals?.acceptanceRatePercent ?? 0;
  const rating = gamification?.summary?.rating ?? null;
  const totalSubmissions = progress?.totals?.submissions ?? 0;
  const latestRatingDelta = gamification?.ratingHistory?.[0]?.delta ?? null;
  const weekDelta = heatmap.solvedThisWeek - heatmap.prevWeekSolved;

  const kpiCards: Array<{
    label: string;
    value: string;
    subtext: string;
    icon: IconName;
  }> = [
    {
      label: "Problems Solved",
      value: String(solvedCount),
      subtext:
        weekDelta !== 0
          ? `${weekDelta > 0 ? "+" : ""}${weekDelta} vs last week`
          : `${heatmap.solvedThisWeek} this week`,
      icon: "check",
    },
    {
      label: "Current Streak",
      value: `${currentStreak}d`,
      subtext: daily?.completed ? "Today completed" : "Solve today's challenge",
      icon: "sparkles",
    },
    {
      label: "Accuracy",
      value: `${Math.round(accuracy)}%`,
      subtext: `${progress?.totals?.acceptedSubmissions ?? 0} accepted`,
      icon: "chart",
    },
    {
      label: "Contest Rating",
      value: rating !== null ? String(rating) : "Unrated",
      subtext:
        latestRatingDelta !== null
          ? `${latestRatingDelta >= 0 ? "+" : ""}${latestRatingDelta} last change`
          : "Join a rated contest",
      icon: "trophy",
    },
    {
      label: "Total Submissions",
      value: String(totalSubmissions),
      subtext: "Judged attempts",
      icon: "code",
    },
    {
      label: "Weekly Goal",
      value: weeklyTarget
        ? `${heatmap.solvedThisWeek}/${weeklyTarget}`
        : `${heatmap.solvedThisWeek}`,
      subtext: weeklyTarget ? "Weekly target" : "Target not set",
      icon: "clock",
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 pb-20 sm:px-6">
      {/* Section 1: Welcome Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface px-5 py-4">
        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="grid size-11 shrink-0 place-items-center rounded-full border border-border bg-accent-soft text-sm font-bold text-accent"
          >
            {getInitials(user.displayName)}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                {greeting}, {user.displayName}
              </h1>
              <span className="text-xs text-muted">• {formattedDate}</span>
            </div>
            <p className="mt-0.5 text-xs text-muted">
              {currentStreak > 0
                ? `You're on a ${currentStreak}-day streak. Keep sharpening your problem-solving edge.`
                : "Consistency compounds—solve one problem today to start your streak."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/problems"
            aria-label="Search problems"
            className="flex items-center gap-2 rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs font-medium text-muted transition hover:border-accent hover:text-foreground"
          >
            <Icon name="search" size={14} />
            <span className="hidden sm:inline">Search Problems</span>
          </Link>
          <Link
            href="/notifications"
            aria-label={`Notifications (${unreadNotifications} unread)`}
            className="relative grid size-9 place-items-center rounded-lg border border-border bg-surface-muted text-foreground transition hover:border-accent"
          >
            <Icon name="bell" size={16} />
            {unreadNotifications > 0 && (
              <span className="absolute -right-1 -top-1 grid min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground">
                {unreadNotifications > 9 ? "9+" : unreadNotifications}
              </span>
            )}
          </Link>
        </div>
      </header>

      {/* Section 2: Coding Statistics (6 compact KPI cards) */}
      <section aria-label="Coding statistics">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {kpiCards.map((card) => (
            <div
              key={card.label}
              className="flex flex-col justify-between rounded-xl border border-border bg-surface p-3.5 transition hover:border-border-strong"
            >
              <div className="flex items-center justify-between text-muted">
                <span className="text-[11px] font-medium">{card.label}</span>
                <Icon name={card.icon} size={14} />
              </div>
              <p className="mt-2 text-xl font-bold tracking-tight text-foreground">
                {card.value}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-muted">
                {card.subtext}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 3 (Today's Challenge + 2 Recommendations) & Section 4 (AI Coach Insights) */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section
          aria-label="Today's Challenge"
          className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-surface p-5 lg:col-span-7"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-accent">
                  Today&apos;s Challenge
                </span>
                {daily?.completed && (
                  <span className="rounded-full border border-success/30 bg-success/10 px-2 py-0.5 text-[11px] font-semibold text-success">
                    Completed
                  </span>
                )}
              </div>
              {daily?.challenge?.difficulty && (
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase ${difficultyBadgeClass(
                    daily.challenge.difficulty,
                  )}`}
                >
                  {daily.challenge.difficulty}
                </span>
              )}
            </div>

            {daily?.challenge ? (
              <div className="mt-4">
                <h2 className="text-lg font-semibold text-foreground">
                  {daily.challenge.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  {stripMarkdownExcerpt(daily.challenge.statement)}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {(daily.challenge.topics && daily.challenge.topics.length > 0
                    ? daily.challenge.topics
                    : daily.challenge.topicName
                      ? [
                          {
                            slug: daily.challenge.topicSlug || "topic",
                            name: daily.challenge.topicName,
                          },
                        ]
                      : []
                  ).map((topic) => (
                    <span
                      key={topic.slug}
                      className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-[11px] text-muted"
                    >
                      {topic.name}
                    </span>
                  ))}
                  {typeof daily.challenge.estimatedMinutes === "number" && (
                    <span className="text-[11px] text-muted">
                      • Est. {daily.challenge.estimatedMinutes} min
                    </span>
                  )}
                  {typeof daily.challenge.acceptanceRatePercent === "number" && (
                    <span className="text-[11px] text-muted">
                      • {Math.round(daily.challenge.acceptanceRatePercent)}% acceptance
                    </span>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Link
                    href={`/problems/${daily.challenge.slug}`}
                    className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground transition hover:opacity-90"
                  >
                    <Icon name="play" size={14} />
                    <span>{daily.completed ? "Review Solution" : "Solve Now"}</span>
                  </Link>
                  <Link
                    href="/problems"
                    className="text-xs font-medium text-muted hover:text-foreground"
                  >
                    Explore all problems →
                  </Link>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted">
                Today&apos;s challenge is not available yet.{" "}
                <Link href="/problems" className="text-accent hover:underline">
                  Pick a problem to practice
                </Link>
                .
              </p>
            )}
          </div>

          <div className="border-t border-border pt-3.5">
            <p className="text-xs font-semibold text-muted">
              Recommended for You
            </p>
            {recommendations.length === 0 ? (
              <p className="mt-2 text-xs text-muted">
                Solve a problem to unlock personalized recommendations.
              </p>
            ) : (
              <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                {recommendations.slice(0, 2).map((rec) => (
                  <Link
                    key={rec.problemId}
                    href={`/problems/${rec.problemSlug}`}
                    className="flex flex-col justify-between rounded-lg border border-border bg-surface-muted p-3 transition hover:border-accent"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground line-clamp-1">
                        {rec.problemTitle}
                      </span>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${difficultyBadgeClass(
                          rec.difficulty,
                        )}`}
                      >
                        {rec.difficulty}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted line-clamp-2">
                      {rec.reason}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Section 4: AI Coach Insights */}
        <section
          aria-label="AI Coach Insights"
          className="flex flex-col justify-between gap-4 rounded-xl border border-accent/35 bg-surface p-5 lg:col-span-5"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-lg bg-accent-soft text-accent">
                  <Icon name="bot" size={15} />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    AI Coach Insights
                  </h2>
                  <p className="text-[11px] text-muted">
                    Derived from your submission &amp; topic telemetry
                  </p>
                </div>
              </div>
              <Link
                href="/skill-graph"
                className="text-xs font-medium text-accent hover:underline"
              >
                Skill Graph
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-lg border border-border bg-surface-muted p-3">
                <p className="text-[11px] text-muted">Strongest Topic</p>
                <p className="mt-1 text-sm font-semibold text-success truncate">
                  {aiInsight.strongestTopic
                    ? aiInsight.strongestTopic.name
                    : "No attempts yet"}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  {aiInsight.strongestTopic
                    ? `${aiInsight.strongestTopic.accuracy}% accuracy (${aiInsight.strongestTopic.solved} solved)`
                    : "Solve 1 problem to measure"}
                </p>
              </div>

              <div className="rounded-lg border border-border bg-surface-muted p-3">
                <p className="text-[11px] text-muted">Weakest Topic</p>
                <p className="mt-1 text-sm font-semibold text-warning truncate">
                  {aiInsight.weakestTopic
                    ? aiInsight.weakestTopic.name
                    : "Needs more data"}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  {aiInsight.weakestTopic
                    ? `${aiInsight.weakestTopic.accuracy}% accuracy (${aiInsight.weakestTopic.solved} solved)`
                    : "Attempt 2+ topics"}
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-accent-soft/50 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                Actionable Suggestion
              </p>
              <p className="mt-1 text-xs leading-relaxed text-foreground">
                {aiInsight.suggestion}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
            <span className="text-muted">
              Next pick:{" "}
              <strong className="text-foreground">
                {aiInsight.recommendation?.problemTitle ?? "Daily Challenge"}
              </strong>
            </span>
            <Link
              href={
                aiInsight.recommendation
                  ? `/problems/${aiInsight.recommendation.problemSlug}`
                  : "/recommendations"
              }
              className="font-semibold text-accent hover:underline"
            >
              Practice →
            </Link>
          </div>
        </section>
      </div>

      {/* Section 5: Coding Activity Heatmap (90 Days) */}
      <CodingHeatmap
        days={heatmap.days}
        activeDays={heatmap.activeDays}
        currentStreak={currentStreak}
        solvedThisWeek={heatmap.solvedThisWeek}
      />

      {/* Section 6: Weekly Performance Chart */}
      <WeeklyPerformanceChart
        points={weeklyPoints}
        solvedThisWeek={heatmap.solvedThisWeek}
        weeklyTarget={weeklyTarget}
      />

      {/* Section 7 (Upcoming Contests) & Section 8 (Recent Activity) */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section
          aria-label="Upcoming contests"
          className="rounded-xl border border-border bg-surface p-5 lg:col-span-6"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-sm font-semibold text-foreground">
              Upcoming Contests
            </h2>
            <Link
              href="/contests"
              className="text-xs font-medium text-accent hover:underline"
            >
              View All
            </Link>
          </div>

          <div className="mt-4 space-y-2.5">
            {upcomingContests.length === 0 ? (
              <p className="text-sm text-muted">
                No upcoming contests scheduled right now. Check past contests in the Contests arena.
              </p>
            ) : (
              upcomingContests.map((contest) => (
                <div
                  key={contest.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface-muted p-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {contest.title}
                      </p>
                      <span className="rounded border border-border bg-surface px-1.5 py-0.5 text-[10px] font-medium text-muted">
                        SkillDrillCode
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {new Date(contest.startsAt).toLocaleString()} •{" "}
                      <span className="font-medium text-accent">
                        {contest.state === "LIVE"
                          ? "Live now"
                          : formatCountdown(contest.startsAt)}
                      </span>
                      {typeof contest.registered === "boolean" && (
                        <span>
                          {" "}
                          • {contest.registered ? "Registered" : "Not registered"}
                        </span>
                      )}
                    </p>
                  </div>
                  <Link
                    href={`/contests/${contest.slug}`}
                    className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-accent"
                  >
                    View Contest
                  </Link>
                </div>
              ))
            )}
          </div>
        </section>

        <section
          aria-label="Recent activity"
          className="rounded-xl border border-border bg-surface p-5 lg:col-span-6"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-sm font-semibold text-foreground">
              Recent Activity
            </h2>
            <Link
              href="/progress"
              className="text-xs font-medium text-accent hover:underline"
            >
              Full History
            </Link>
          </div>

          <div className="mt-4 space-y-2.5">
            {recentActivities.length === 0 ? (
              <p className="text-sm text-muted">
                No recent coding activity yet. Submit a solution to see your timeline here.
              </p>
            ) : (
              recentActivities.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-muted px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    {item.href ? (
                      <Link
                        href={item.href}
                        className="block truncate text-xs font-semibold text-foreground hover:text-accent"
                      >
                        {item.title}
                      </Link>
                    ) : (
                      <p className="truncate text-xs font-semibold text-foreground">
                        {item.title}
                      </p>
                    )}
                    <p className="mt-0.5 truncate text-[11px] text-muted">
                      {item.context}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted">
                    {new Date(item.timestamp).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
