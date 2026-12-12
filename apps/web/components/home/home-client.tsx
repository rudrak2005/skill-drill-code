"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getCurrentUser, type AuthUser } from "../../lib/auth-api";
import { Icon, type IconName } from "../ui/icons";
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

function formatDifficulty(difficulty: string): string {
  const lower = difficulty.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function difficultyBadgeClass(difficulty: string): string {
  const d = difficulty.toUpperCase();
  if (d === "ROOKIE" || d === "EASY") return "text-success border-border bg-surface-muted";
  if (d === "CORE" || d === "MEDIUM") return "text-warning border-border bg-surface-muted";
  return "text-danger border-border bg-surface-muted";
}

const PRACTICE_ARENAS: Array<{
  title: string;
  subtitle: string;
  href: string;
  icon: IconName;
}> = [
    {
      title: "DSA Bank",
      subtitle: "Tiered problems & judge",
      href: "/problems",
      icon: "code",
    },
    {
      title: "SQL & DBMS",
      subtitle: "Live query sandbox",
      href: "/sql-workspace",
      icon: "database",
    },
    {
      title: "System Design",
      subtitle: "Architecture canvas",
      href: "/system-design",
      icon: "network",
    },
    {
      title: "Mock Interview",
      subtitle: "Timed interview prep",
      href: "/interview",
      icon: "users",
    },
    {
      title: "Skill Graph",
      subtitle: "Topic mastery map",
      href: "/skill-graph",
      icon: "chart",
    },
    {
      title: "Visualizer",
      subtitle: "Algorithm trace",
      href: "/visualization",
      icon: "play",
    },
  ];

type CommunityFeedbackItem = {
  id: string;
  title: string;
  content: string;
  topicCategory: string;
  likesCount: number;
  commentsCount: number;
  authorName: string;
};

const PLATFORM_CAPABILITIES: Array<{
  title: string;
  description: string;
  category: string;
  href: string;
  icon: IconName;
}> = [
  {
    title: "100+ Curated DSA Problems",
    description:
      "Six progressive tiers from Rookie to Mindbend across 26 topic groups, with visual diagrams and verified sample tests.",
    category: "DSA Bank",
    href: "/problems",
    icon: "code",
  },
  {
    title: "Multi-Language Cloud Judge",
    description:
      "Run and submit in C++, Python, JavaScript, and Java with deterministic verdicts, runtime, and memory telemetry.",
    category: "Execution",
    href: "/problems",
    icon: "play",
  },
  {
    title: "AI Learning & Optimization Coach",
    description:
      "Structured pre-code planning, progressive hints, language translation, and Big-O complexity reviews.",
    category: "AI Coach",
    href: "/daily-challenge",
    icon: "bot",
  },
  {
    title: "SQL & DBMS Interactive Labs",
    description:
      "Write and verify relational queries, joins, indexing, normalization, and transaction scenarios directly in-browser.",
    category: "Databases",
    href: "/sql-workspace",
    icon: "database",
  },
  {
    title: "System Design Canvas",
    description:
      "Design distributed architectures, caches, load balancers, and queues on a distraction-free visual canvas.",
    category: "Architecture",
    href: "/system-design",
    icon: "network",
  },
  {
    title: "Live Contests & Streaks",
    description:
      "Compete in rated contests, keep your Daily Challenge streak alive, and track long-term consistency.",
    category: "Contests",
    href: "/contests",
    icon: "trophy",
  },
];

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
  const [communityFeedback, setCommunityFeedback] = useState<CommunityFeedbackItem[]>([]);
  const [totalPublishedProblems, setTotalPublishedProblems] = useState<number>(101);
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
        publicProblemsRes,
        highlightsRes,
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
        fetchJson<{ data?: PublicProblemItem[]; items?: PublicProblemItem[] } | PublicProblemItem[]>(
          "/problems?limit=5",
        ),
        fetchJson<{
          stats?: { totalProblems?: number };
          communityFeedback?: CommunityFeedbackItem[];
        }>("/contests/landing-highlights"),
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

      if (publicProblemsRes.status === "fulfilled" && publicProblemsRes.value) {
        const val = publicProblemsRes.value;
        const list = Array.isArray(val) ? val : val.data ?? val.items ?? [];
        setPublicProblems(list.slice(0, 5));
      }
      if (highlightsRes.status === "fulfilled" && highlightsRes.value) {
        if (typeof highlightsRes.value.stats?.totalProblems === "number") {
          setTotalPublishedProblems(highlightsRes.value.stats.totalProblems);
        }
        if (Array.isArray(highlightsRes.value.communityFeedback)) {
          setCommunityFeedback(highlightsRes.value.communityFeedback.slice(0, 3));
        }
      }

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

  const submissions = useMemo(
    () => progress?.recentSubmissions ?? [],
    [progress?.recentSubmissions],
  );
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
        label: "Problems solved",
        value: String(solvedCount),
        subtext:
          weekDelta !== 0
            ? `${weekDelta > 0 ? "+" : ""}${weekDelta} vs last week`
            : `${heatmap.solvedThisWeek} this week`,
        icon: "check",
      },
      {
        label: "Current streak",
        value: `${currentStreak}d`,
        subtext: daily?.completed ? "Today completed" : "Today pending",
        icon: "clock",
      },
      {
        label: "Accuracy",
        value: `${Math.round(accuracy)}%`,
        subtext: `${progress?.totals?.acceptedSubmissions ?? 0} accepted`,
        icon: "chart",
      },
      {
        label: "Contest rating",
        value: rating !== null ? String(rating) : "Unrated",
        subtext:
          latestRatingDelta !== null
            ? `${latestRatingDelta >= 0 ? "+" : ""}${latestRatingDelta} vs previous`
            : "No rated contests yet",
        icon: "trophy",
      },
      {
        label: "Total submissions",
        value: String(totalSubmissions),
        subtext: "Judged attempts",
        icon: "code",
      },
      {
        label: "Weekly goal",
        value: weeklyTarget
          ? `${heatmap.solvedThisWeek}/${weeklyTarget}`
          : `${heatmap.solvedThisWeek}`,
        subtext: weeklyTarget ? "Weekly target" : "Target not set",
        icon: "clock",
      },
    ];

  const acceptedSubmissions = progress?.totals?.acceptedSubmissions ?? 0;

  const formatReadableContext = (raw: string) =>
    raw
      .replace(/\bautomation\b/gi, (m) =>
        m[0] === "A" ? "Automaton" : "automaton",
      )
      .replace(/\bCPP20\b/g, "C++20")
      .replace(/\bCPP\b/g, "C++")
      .replace(/\bPYTHON\b/g, "Python")
      .replace(/\bJAVASCRIPT\b/g, "JavaScript")
      .replace(/\bJAVA\b/g, "Java")
      .replace(/\bWRONG_ANSWER\b/g, "Wrong Answer")
      .replace(/\bCOMPILATION_ERROR\b/g, "Compilation Error")
      .replace(/\bTIME_LIMIT_EXCEEDED\b/g, "Time Limit Exceeded")
      .replace(/\bRUNTIME_ERROR\b/g, "Runtime Error")
      .replace(/\bACCEPTED\b/g, "Accepted");

  const topicBars = (progress?.analytics?.topicStatistics ?? [])
    .slice()
    .sort((a, b) => b.accuracyPercent - a.accuracyPercent)
    .slice(0, 3);

  return (
    <div className="flex w-full flex-col gap-3 pb-6 lg:h-full lg:min-h-0 lg:justify-between lg:overflow-hidden lg:pb-0">
      {/* Greeting */}
      <div className="flex shrink-0 flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
          {greeting}, {user.displayName}
        </h1>
        <p className="text-xs text-muted">
          {formattedDate} ·{" "}
          {currentStreak > 0
            ? `${currentStreak}-day active streak · ${solvedCount} problems solved`
            : "Solve one problem today to start a streak."}
        </p>
      </div>

      {/* 1. STATS ROW (4 compact KPI cards) */}
      <section aria-label="Progress statistics" className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-4">
        <article className="flex flex-col gap-0.5 rounded-xl border border-border bg-surface px-3.5 py-2.5 shadow-xs">
          <span className="text-xs font-medium text-muted">Problems Solved</span>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-foreground tabular-nums">
              {solvedCount}
            </span>
            <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400 tabular-nums">
              {weekDelta !== 0
                ? `${weekDelta > 0 ? "+" : ""}${weekDelta} vs last week`
                : `+${heatmap.solvedThisWeek} this week`}
            </span>
          </div>
        </article>

        <article className="flex flex-col gap-0.5 rounded-xl border border-border bg-surface px-3.5 py-2.5 shadow-xs">
          <span className="text-xs font-medium text-muted">Acceptance Rate</span>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-foreground tabular-nums">
              {Math.round(accuracy)}%
            </span>
            <span className="font-mono text-xs text-muted tabular-nums">
              {acceptedSubmissions} / {totalSubmissions} accepted
            </span>
          </div>
        </article>

        <article className="flex flex-col gap-0.5 rounded-xl border border-border bg-surface px-3.5 py-2.5 shadow-xs">
          <span className="text-xs font-medium text-muted">Contest Rating</span>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-foreground tabular-nums">
              {rating !== null ? String(rating) : "Unrated"}
            </span>
            <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400 tabular-nums">
              {latestRatingDelta !== null
                ? `${latestRatingDelta >= 0 ? "+" : ""}${latestRatingDelta} vs previous`
                : "No rated contests yet"}
            </span>
          </div>
        </article>

        <article className="flex flex-col gap-0.5 rounded-xl border border-border bg-surface px-3.5 py-2.5 shadow-xs">
          <span className="text-xs font-medium text-muted">Streak &amp; Weekly Goal</span>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-foreground tabular-nums">
              {currentStreak}d
            </span>
            <span className="font-mono text-xs text-accent tabular-nums">
              {weeklyTarget
                ? `${heatmap.solvedThisWeek} / ${weeklyTarget} goal`
                : `${heatmap.solvedThisWeek} this week`}
            </span>
          </div>
        </article>
      </section>

      {/* 2. TODAY'S CHALLENGE WITH ONE PRIMARY CTA */}
      <section
        aria-label="Today's Challenge"
        className="flex shrink-0 flex-col justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-xs md:flex-row md:items-center"
      >
        {daily?.challenge ? (
          <>
            <div className="flex min-w-0 max-w-3xl flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-accent">
                  Today&apos;s Challenge
                </span>
                {daily.challenge.difficulty && (
                  <span
                    className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${difficultyBadgeClass(
                      daily.challenge.difficulty,
                    )}`}
                  >
                    {formatDifficulty(daily.challenge.difficulty)}
                  </span>
                )}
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
                )
                  .slice(0, 2)
                  .map((topic) => (
                    <span
                      key={topic.slug}
                      className="rounded-full bg-surface-muted px-2 py-0.5 text-xs font-medium text-muted"
                    >
                      {topic.name}
                    </span>
                  ))}
                {daily.completed && (
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    ✓ Completed
                  </span>
                )}
              </div>
              <h2 className="truncate text-base font-bold tracking-tight text-foreground sm:text-lg">
                {daily.challenge.title}
              </h2>
              <p className="line-clamp-1 text-[13px] text-muted">
                {formatReadableContext(
                  stripMarkdownExcerpt(daily.challenge.statement),
                )}
              </p>
            </div>

            <div className="shrink-0">
              <Link
                href={`/problems/${daily.challenge.slug}`}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground transition hover:opacity-90 md:w-auto"
              >
                <Icon name="play" size={14} />
                <span>{daily.completed ? "Review Solution" : "Solve Now"}</span>
              </Link>
            </div>
          </>
        ) : (
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-accent">
                Today&apos;s Challenge
              </span>
              <p className="mt-0.5 text-xs text-muted">
                Explore the DSA problem bank to pick your next challenge.
              </p>
            </div>
            <Link
              href="/problems"
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground"
            >
              <Icon name="play" size={14} />
              <span>Browse Problems</span>
            </Link>
          </div>
        )}
      </section>

      {/* 3. TWO COLUMNS: (Recommended + Recent Submissions) & (Coding Activity + Topic Mastery) */}
      <section className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-12">
        {/* COLUMN 1: Recommended + Recent Submissions (6/12 cols) */}
        <div className="grid min-h-0 grid-rows-2 gap-3 lg:col-span-6">
          <article className="flex min-h-0 flex-col justify-between gap-2 rounded-xl border border-border bg-surface p-3.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-foreground">Recommended for You</h3>
                <p className="truncate text-xs text-muted">
                  {recommendations[0]?.targetTopicName
                    ? `Focus on ${recommendations[0].targetTopicName} to close your topic gap.`
                    : aiInsight.weakestTopic
                      ? `Focus on ${aiInsight.weakestTopic.name} to close your weakest topic gap.`
                      : aiInsight.suggestion}
                </p>
              </div>
              <Link
                href="/problems"
                className="shrink-0 text-xs font-semibold text-accent hover:underline"
              >
                Browse {totalPublishedProblems || 606} →
              </Link>
            </div>

            <div className="flex flex-1 flex-col justify-center gap-1.5 overflow-hidden">
              {recommendations.length === 0 ? (
                <p className="rounded-lg border border-border bg-surface-muted/50 p-2.5 text-xs text-muted">
                  Solve a problem to unlock personalized recommendations.
                </p>
              ) : (
                recommendations.slice(0, 3).map((rec) => (
                  <Link
                    key={rec.problemId}
                    href={`/problems/${rec.problemSlug}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface-muted/50 px-3 py-1.5 transition hover:border-accent/50 hover:bg-surface-muted"
                  >
                    <div className="min-w-0 py-0.5">
                      <p className="truncate text-[13px] font-semibold leading-snug text-foreground">
                        {rec.problemTitle}
                      </p>
                      <p className="truncate text-xs leading-snug text-muted">{rec.reason}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold ${difficultyBadgeClass(
                        rec.difficulty,
                      )}`}
                    >
                      {formatDifficulty(rec.difficulty)}
                    </span>
                  </Link>
                ))
              )}
            </div>
          </article>

          <article className="flex min-h-0 flex-col justify-between gap-2 rounded-xl border border-border bg-surface p-3.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-foreground">Recent Submissions</h3>
              <Link
                href="/progress"
                className="text-xs font-semibold text-accent hover:underline"
              >
                Full History →
              </Link>
            </div>

            <div className="flex flex-1 flex-col justify-center gap-1.5 overflow-hidden">
              {recentActivities.length === 0 ? (
                <p className="rounded-lg border border-border bg-surface-muted/50 p-2.5 text-xs text-muted">
                  No recent submissions yet. Submit a solution to see your history here.
                </p>
              ) : (
                recentActivities.slice(0, 3).map((item) => {
                  const isAc = /accepted/i.test(item.title);
                  const isErr = /wrong|error|failed|exceeded/i.test(item.title);
                  const card = (
                    <div
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 transition ${
                        isAc
                          ? "border-emerald-500/30 bg-emerald-500/10"
                          : "border-border bg-surface-muted/50 hover:bg-surface-muted"
                      }`}
                    >
                      <div className="min-w-0 py-0.5">
                        <p
                          className={`truncate text-[13px] font-semibold leading-snug ${
                            isAc
                              ? "text-emerald-700 dark:text-emerald-300"
                              : isErr
                                ? "text-danger"
                                : "text-foreground"
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="truncate font-mono text-xs text-muted">
                          {formatReadableContext(item.context)}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs text-muted">
                        {new Date(item.timestamp).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </div>
                  );

                  return item.href ? (
                    <Link key={item.id} href={item.href}>
                      {card}
                    </Link>
                  ) : (
                    <div key={item.id}>{card}</div>
                  );
                })
              )}
            </div>
          </article>
        </div>

        {/* COLUMN 2: Coding Activity + Topic Mastery (6/12 cols) */}
        <div className="grid min-h-0 grid-rows-[auto_1fr] gap-3 lg:col-span-6">
          <article className="flex flex-col gap-2.5 rounded-xl border border-border bg-surface p-3.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-foreground">Coding Activity</h3>
              <span className="font-mono text-xs text-muted tabular-nums">
                Last 90 days · {heatmap.activeDays} active{" "}
                {heatmap.activeDays === 1 ? "day" : "days"}
              </span>
            </div>

            {/* 90-Day Heatmap */}
            <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-surface-muted/50 p-2.5">
              <div className="grid grid-cols-15 gap-1 sm:grid-cols-18">
                {heatmap.days.slice(-90).map((day) => {
                  const intensityClass =
                    day.count === 0
                      ? "bg-surface-muted border border-border/60"
                      : day.count === 1
                        ? "bg-accent/40 border border-accent/40"
                        : day.count <= 3
                          ? "bg-accent/70 border border-accent/70"
                          : "bg-accent border border-accent";
                  return (
                    <span
                      key={day.dateKey}
                      title={`${day.label}: ${day.count} submission${day.count === 1 ? "" : "s"} (${day.acceptedCount} solved)`}
                      className={`h-2.5 rounded-sm ${intensityClass}`}
                    />
                  );
                })}
              </div>
              <div className="flex items-center justify-end gap-1 font-mono text-xs text-muted">
                <span>Less</span>
                <span className="size-2.5 rounded-sm border border-border/60 bg-surface-muted" />
                <span className="size-2.5 rounded-sm bg-accent/40" />
                <span className="size-2.5 rounded-sm bg-accent" />
                <span>More</span>
              </div>
            </div>

            {/* Weekly Performance Bars */}
            {(() => {
              const maxDayVal = Math.max(
                1,
                ...weeklyPoints.map((p) => Math.max(p.solvedCount, p.submissionCount)),
              );
              return (
                <div className="grid h-20 grid-cols-7 items-end gap-2 rounded-lg border border-border bg-surface-muted/50 px-3 pb-1.5 pt-2">
                  {weeklyPoints.map((pt) => {
                    const val = pt.solvedCount > 0 ? pt.solvedCount : pt.submissionCount;
                    const barHeightPx =
                      val === 0 ? 6 : Math.max(12, Math.round((val / maxDayVal) * 36));
                    return (
                      <div key={pt.dateKey} className="flex flex-col items-center gap-0.5">
                        <span
                          className={`font-mono text-xs tabular-nums ${
                            val > 0 ? "font-semibold text-accent" : "text-muted"
                          }`}
                        >
                          {val}
                        </span>
                        <div
                          className={`w-2.5 rounded-sm ${
                            val > 0 ? "bg-accent" : "bg-border"
                          }`}
                          style={{ height: `${barHeightPx}px` }}
                        />
                        <span
                          className={`font-mono text-xs ${
                            val > 0 ? "font-semibold text-foreground" : "text-muted"
                          }`}
                        >
                          {pt.dayLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </article>

          <article className="flex min-h-0 flex-col justify-between gap-2 rounded-xl border border-border bg-surface p-3.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-foreground">Topic Mastery</h3>
              <Link
                href="/skill-graph"
                className="text-xs font-semibold text-accent hover:underline"
              >
                Skill Graph →
              </Link>
            </div>

            {topicBars.length === 0 ? (
              <p className="text-xs text-muted">
                Solve problems across topics to see your mastery breakdown.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {topicBars.map((topic, idx) => {
                  const pct = Math.max(0, Math.min(100, Math.round(topic.accuracyPercent)));
                  return (
                    <div key={topic.topicSlug ?? topic.topicName} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-foreground">
                          {topic.topicName}
                          {idx === 0 ? " (Strongest)" : ""}
                        </span>
                        <span className="font-mono text-muted tabular-nums">{pct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className={`h-full rounded-full ${
                            pct >= 75
                              ? "bg-emerald-500"
                              : pct >= 35
                                ? "bg-accent"
                                : "bg-amber-500"
                          }`}
                          style={{ width: `${Math.max(3, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </article>
        </div>
      </section>

      {/* 4. MERGED COMMUNITY & CONTESTS (One compact card each) */}
      <section className="grid shrink-0 grid-cols-1 gap-3 md:grid-cols-2">
        <article className="flex flex-col gap-1 rounded-xl border border-border bg-surface px-4 py-2.5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-foreground">
              Community Highlights
            </h3>
            <Link
              href="/community"
              className="text-xs font-semibold text-accent hover:underline"
            >
              Open Community →
            </Link>
          </div>
          {communityFeedback[0] ? (
            <p className="line-clamp-1 text-xs text-muted">
              &ldquo;{communityFeedback[0].content}&rdquo; —{" "}
              <span className="font-medium text-foreground">
                {communityFeedback[0].authorName}
              </span>{" "}
              ({communityFeedback[0].likesCount} likes)
            </p>
          ) : (
            <p className="line-clamp-1 text-xs text-muted">
              Share approaches, visual traces, and problem notes with other learners.
            </p>
          )}
        </article>

        <article className="flex flex-col gap-1 rounded-xl border border-border bg-surface px-4 py-2.5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-foreground">
              Upcoming Contests
            </h3>
            <Link
              href="/contests"
              className="text-xs font-semibold text-accent hover:underline"
            >
              View Past Rounds →
            </Link>
          </div>
          {upcomingContests[0] ? (
            <p className="line-clamp-1 text-xs text-muted">
              <Link
                href={`/contests/${upcomingContests[0].slug}`}
                className="font-semibold text-foreground hover:text-accent"
              >
                {upcomingContests[0].title}
              </Link>{" "}
              ·{" "}
              <span className="font-medium text-accent">
                {upcomingContests[0].state === "LIVE"
                  ? "Live now"
                  : formatCountdown(upcomingContests[0].startsAt)}
              </span>
            </p>
          ) : (
            <p className="line-clamp-1 text-xs text-muted">
              No upcoming contests scheduled right now. Review past rated rounds in the Contests arena.
            </p>
          )}
        </article>
      </section>
    </div>
  );
}
