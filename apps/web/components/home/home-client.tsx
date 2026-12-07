"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getCurrentUser, type AuthUser } from "../../lib/auth-api";
import { Icon, type IconName } from "../ui/icons";
import { LazySection } from "../ui/lazy-section";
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

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 pb-20 sm:px-6">
      {/* Section 1: Workspace Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface px-5 py-4">
        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-lg border border-border bg-surface-muted text-sm font-medium text-foreground"
          >
            {getInitials(user.displayName)}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                {greeting}, {user.displayName}
              </h1>
              <span className="font-mono text-xs text-muted">· {formattedDate}</span>
            </div>
            <p className="mt-0.5 font-mono text-xs text-muted tabular-nums">
              {currentStreak > 0
                ? `${currentStreak}-day active streak · ${solvedCount} problems solved`
                : "Solve one problem today to start a streak"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/roadmap"
            className="hidden items-center gap-1.5 rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-background sm:inline-flex"
          >
            <Icon name="briefcase" size={14} />
            <span>Roadmap</span>
          </Link>
          <Link
            href="/problems"
            aria-label="Search problems"
            className="flex items-center gap-2 rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs font-medium text-muted transition-colors hover:text-foreground"
          >
            <Icon name="search" size={14} />
            <span className="hidden sm:inline">Search</span>
          </Link>
          <Link
            href="/notifications"
            aria-label={`Notifications (${unreadNotifications} unread)`}
            className="relative grid size-9 place-items-center rounded-lg border border-border bg-surface-muted text-foreground transition-colors hover:bg-background"
          >
            <Icon name="bell" size={16} />
            {unreadNotifications > 0 && (
              <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-accent px-1 font-mono text-xs font-medium text-accent-foreground tabular-nums">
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
              className="flex flex-col justify-between rounded-xl border border-border bg-surface p-4"
            >
              <div className="flex items-center justify-between text-muted">
                <span className="text-xs font-medium">{card.label}</span>
                <Icon name={card.icon} size={14} />
              </div>
              <p className="mt-2 font-mono text-xl font-semibold tracking-tight text-foreground tabular-nums">
                {card.value}
              </p>
              <p className="mt-0.5 truncate text-xs text-muted tabular-nums">
                {card.subtext}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 2b: Practice Arenas (Project Modules Quick Launch) */}
      <section aria-label="Practice arenas">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {PRACTICE_ARENAS.map((arena) => (
            <Link
              key={arena.href}
              href={arena.href}
              className="group flex items-center gap-3 rounded-xl border border-border bg-surface px-3.5 py-3 transition-colors hover:bg-surface-muted/60"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-surface-muted text-muted transition-colors group-hover:text-foreground">
                <Icon name={arena.icon} size={15} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground">
                  {arena.title}
                </p>
                <p className="truncate text-xs text-muted">
                  {arena.subtitle}
                </p>
              </div>
            </Link>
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
                <span className="text-xs font-medium text-foreground">
                  Today&apos;s challenge
                </span>
                {daily?.completed && (
                  <span className="rounded border border-border bg-surface-muted px-2 py-0.5 text-xs font-medium text-success">
                    Completed
                  </span>
                )}
              </div>
              {daily?.challenge?.difficulty && (
                <span
                  className={`rounded border px-2 py-0.5 text-xs font-medium ${difficultyBadgeClass(
                    daily.challenge.difficulty,
                  )}`}
                >
                  {formatDifficulty(daily.challenge.difficulty)}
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
                      className="rounded border border-border bg-surface-muted px-2 py-0.5 text-xs text-muted"
                    >
                      {topic.name}
                    </span>
                  ))}
                  {typeof daily.challenge.estimatedMinutes === "number" && (
                    <span className="font-mono text-xs text-muted tabular-nums">
                      · {daily.challenge.estimatedMinutes} min
                    </span>
                  )}
                  {typeof daily.challenge.acceptanceRatePercent === "number" && (
                    <span className="font-mono text-xs text-muted tabular-nums">
                      · {Math.round(daily.challenge.acceptanceRatePercent)}% acceptance
                    </span>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-4">
                  <Link
                    href={`/problems/${daily.challenge.slug}`}
                    className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-foreground transition-colors hover:opacity-90"
                  >
                    <Icon name="play" size={14} />
                    <span>{daily.completed ? "Review solution" : "Solve now"}</span>
                  </Link>
                  <Link
                    href="/problems"
                    className="text-xs font-medium text-muted transition-colors hover:text-foreground"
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
            <p className="text-xs font-medium text-muted">
              Recommended for you
            </p>
            {recommendations.length === 0 ? (
              <p className="mt-2 text-xs text-muted">
                Solve a problem to see personalized recommendations.
              </p>
            ) : (
              <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                {recommendations.slice(0, 2).map((rec) => (
                  <Link
                    key={rec.problemId}
                    href={`/problems/${rec.problemSlug}`}
                    className="flex flex-col justify-between rounded-lg border border-border bg-surface-muted p-3 transition-colors hover:bg-background"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="line-clamp-1 text-xs font-medium text-foreground">
                        {rec.problemTitle}
                      </span>
                      <span
                        className={`shrink-0 rounded border px-2 py-0.5 text-xs font-medium ${difficultyBadgeClass(
                          rec.difficulty,
                        )}`}
                      >
                        {formatDifficulty(rec.difficulty)}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-muted">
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
          className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-surface p-5 lg:col-span-5"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 place-items-center rounded-lg border border-border bg-surface-muted text-muted">
                  <Icon name="bot" size={16} />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Coach insights
                  </h2>
                  <p className="text-xs text-muted">
                    Submission and topic telemetry
                  </p>
                </div>
              </div>
              <Link
                href="/skill-graph"
                className="text-xs font-medium text-foreground transition-colors hover:text-accent"
              >
                Skill graph →
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-border bg-surface-muted p-3">
                <p className="text-xs text-muted">Strongest topic</p>
                <p className="mt-1 truncate text-sm font-medium text-success">
                  {aiInsight.strongestTopic
                    ? aiInsight.strongestTopic.name
                    : "No attempts yet"}
                </p>
                <p className="mt-0.5 font-mono text-xs text-muted tabular-nums">
                  {aiInsight.strongestTopic
                    ? `${aiInsight.strongestTopic.accuracy}% accuracy (${aiInsight.strongestTopic.solved} solved)`
                    : "Solve 1 problem to measure"}
                </p>
              </div>

              <div className="rounded-lg border border-border bg-surface-muted p-3">
                <p className="text-xs text-muted">Weakest topic</p>
                <p className="mt-1 truncate text-sm font-medium text-warning">
                  {aiInsight.weakestTopic
                    ? aiInsight.weakestTopic.name
                    : "Needs more data"}
                </p>
                <p className="mt-0.5 font-mono text-xs text-muted tabular-nums">
                  {aiInsight.weakestTopic
                    ? `${aiInsight.weakestTopic.accuracy}% accuracy (${aiInsight.weakestTopic.solved} solved)`
                    : "Attempt 2+ topics"}
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-surface-muted/60 p-3.5">
              <p className="text-xs font-medium text-foreground">
                Next focus
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {aiInsight.suggestion}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
            <span className="truncate text-muted">
              Next pick:{" "}
              <span className="font-medium text-foreground">
                {aiInsight.recommendation?.problemTitle ?? "Daily Challenge"}
              </span>
            </span>
            <Link
              href={
                aiInsight.recommendation
                  ? `/problems/${aiInsight.recommendation.problemSlug}`
                  : "/recommendations"
              }
              className="shrink-0 font-medium text-foreground transition-colors hover:text-accent"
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

      {/* Section 9: Community User Feedback & Public Practice Preview */}
      <LazySection fallbackHeight="h-72">
      <div className="grid gap-5 lg:grid-cols-12">
        <section
          aria-label="Community user feedback"
          className="rounded-xl border border-border bg-surface p-5 shadow-[0_2px_0_#D8D1C3] lg:col-span-6"
        >
          <div className="flex items-center justify-between border-b border-dashed border-border pb-3">
            <div>
              <h2 className="font-mono text-sm font-semibold text-foreground">
                Fig. 05 · Community User Feedback
              </h2>
              <p className="text-xs text-muted">
                Real notes and approaches shared by coders
              </p>
            </div>
            <Link
              href="/community"
              className="font-mono text-xs font-medium text-[#2563EB] hover:underline"
            >
              Open Community →
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {communityFeedback.length === 0 ? (
              <div className="rounded-lg border border-border bg-surface-muted p-4 text-xs text-muted">
                No community posts yet.{" "}
                <Link href="/community" className="font-medium text-accent hover:underline">
                  Share the first feedback
                </Link>
              </div>
            ) : (
              communityFeedback.map((post) => (
                <Link
                  key={post.id}
                  href="/community"
                  className="block rounded-lg border border-border bg-surface-muted/70 p-4 transition-colors hover:border-foreground/40"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-foreground">
                      {post.authorName}
                    </span>
                    <span className="rounded border border-border bg-surface px-2 py-0.5 font-mono text-xs text-muted">
                      {post.topicCategory}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-foreground">
                    {post.title}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    {post.content}
                  </p>
                  <div className="mt-2.5 flex items-center gap-4 font-mono text-xs text-muted tabular-nums">
                    <span>{post.likesCount} likes</span>
                    <span>{post.commentsCount} comments</span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>

        <section
          aria-label="Public practice preview"
          className="rounded-xl border border-border bg-surface p-5 shadow-[0_2px_0_#D8D1C3] lg:col-span-6"
        >
          <div className="flex items-center justify-between border-b border-dashed border-border pb-3">
            <div>
              <h2 className="font-mono text-sm font-semibold text-foreground">
                Fig. 06 · Public Practice Preview
              </h2>
              <p className="text-xs text-muted tabular-nums">
                {totalPublishedProblems} published DSA problems ready to solve
              </p>
            </div>
            <Link
              href="/problems"
              className="font-mono text-xs font-medium text-[#2563EB] hover:underline"
            >
              Browse All →
            </Link>
          </div>
          <div className="mt-4 space-y-2.5">
            {publicProblems.length === 0 ? (
              <p className="text-sm text-muted">
                Explore curated DSA and competitive programming problems in the Problems workspace.
              </p>
            ) : (
              publicProblems.map((prob) => (
                <Link
                  key={prob.id}
                  href={`/problems/${prob.slug}`}
                  className="flex items-center justify-between rounded-lg border border-border bg-surface-muted/70 px-4 py-3 transition-colors hover:border-foreground/40"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {prob.title}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {prob.topics?.map((t) => t.name).slice(0, 2).join(" · ") ||
                        "Algorithms"}
                    </p>
                  </div>
                  <span
                    className={`rounded border px-2.5 py-0.5 font-mono text-xs font-medium ${difficultyBadgeClass(
                      prob.difficulty,
                    )}`}
                  >
                    {formatDifficulty(prob.difficulty)}
                  </span>
                </Link>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Section 10: Platform Capabilities */}
      <section aria-label="Platform capabilities" className="space-y-4 pt-2">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-medium text-accent">
            Platform Capabilities
          </p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Built for disciplined technical preparation
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PLATFORM_CAPABILITIES.map((feat) => (
            <Link
              key={feat.title}
              href={feat.href}
              className="group flex flex-col justify-between rounded-xl border border-border bg-surface p-5 shadow-[0_2px_0_#D8D1C3] transition-colors hover:border-foreground/40"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-muted text-accent">
                    <Icon name={feat.icon} size={16} />
                  </span>
                  <span className="rounded border border-border bg-surface-muted px-2 py-0.5 font-mono text-xs font-medium text-muted">
                    {feat.category}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-semibold text-foreground">
                  {feat.title}
                </h3>
                <p className="mt-2 text-xs leading-6 text-muted sm:text-sm">
                  {feat.description}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 font-mono text-xs font-medium text-accent">
                Explore <span aria-hidden="true">→</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
      </LazySection>
    </div>
  );
}
