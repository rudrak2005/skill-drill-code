export interface ProgressTotals {
  submissions: number;
  acceptedSubmissions: number;
  solvedProblems: number;
  acceptanceRatePercent: number;
}

export interface TopicStat {
  topicSlug: string;
  topicName: string;
  attemptedProblems: number;
  solvedProblems: number;
  submissions: number;
  acceptedSubmissions: number;
  accuracyPercent: number;
  retryAttempts: number;
  averageSolveTimeSeconds: number | null;
}

export interface RecentSubmissionItem {
  submissionId: string;
  problemSlug: string;
  problemTitle: string;
  difficulty: string | null;
  language: string;
  verdict: string;
  passedTestCases: number;
  totalTestCases: number;
  executionTimeMs: number | null;
  submittedAt: string;
}

export interface ProgressPayload {
  totals: ProgressTotals;
  analytics?: {
    accuracyPercent?: number;
    topicStatistics?: TopicStat[];
  };
  recentSubmissions?: RecentSubmissionItem[];
}

export interface DailyChallengePayload {
  date: string;
  challenge: {
    slug: string;
    title: string;
    difficulty: string;
    statement?: string;
    topicSlug?: string;
    topicName?: string;
    topics?: Array<{ slug: string; name: string }>;
    acceptanceRatePercent?: number | null;
    estimatedMinutes?: number | null;
  };
  completed: boolean;
  completedAt: string | null;
  streak:
    | number
    | {
        current: number;
        longest: number;
        lastCompletedDate: string | null;
      };
}

export interface RecommendationItem {
  strategy: string;
  priorityScore: number;
  reason: string;
  problemId: string;
  problemSlug: string;
  problemTitle: string;
  difficulty: string;
  targetTopicSlug?: string;
  targetTopicName?: string;
}

export interface GamificationPayload {
  summary?: {
    totalXp: number;
    rating: number;
    level: number;
    rewardedProblems: number;
  };
  xpHistory?: Array<{
    id: string;
    amount: number;
    reason: string;
    createdAt: string;
    problemSlug: string;
    problemTitle: string;
  }>;
  ratingHistory?: Array<{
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

export interface ContestItem {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
  startsAt: string;
  endsAt: string;
  state: "UPCOMING" | "LIVE" | "ENDED" | string;
  problemCount?: number;
  registrationCount?: number;
  registered?: boolean;
}

export interface PublicProblemItem {
  id: string;
  slug: string;
  title: string;
  difficulty: string;
  topics?: Array<{ slug: string; name: string }>;
}

export interface HeatmapDay {
  dateKey: string;
  label: string;
  count: number;
  acceptedCount: number;
}

export interface WeeklyDayPoint {
  dateKey: string;
  dayLabel: string;
  solvedCount: number;
  submissionCount: number;
}

export interface ActivityFeedItem {
  id: string;
  kind: "solved" | "submission" | "rating" | "achievement";
  title: string;
  context: string;
  timestamp: string;
  href?: string;
}

export interface AiCoachInsight {
  strongestTopic: { name: string; accuracy: number; solved: number } | null;
  weakestTopic: { name: string; accuracy: number; solved: number } | null;
  recommendation: RecommendationItem | null;
  suggestion: string;
}

export function toDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function build90DayHeatmap(
  submissions: RecentSubmissionItem[],
): {
  days: HeatmapDay[];
  activeDays: number;
  solvedThisWeek: number;
  prevWeekSolved: number;
} {
  const countsByDate = new Map<string, { total: number; acceptedSlugs: Set<string> }>();
  for (const sub of submissions) {
    const key = sub.submittedAt.slice(0, 10);
    const entry = countsByDate.get(key) ?? { total: 0, acceptedSlugs: new Set() };
    entry.total += 1;
    if (sub.verdict === "ACCEPTED") {
      entry.acceptedSlugs.add(sub.problemSlug);
    }
    countsByDate.set(key, entry);
  }

  const now = new Date();
  const days: HeatmapDay[] = [];
  let activeDays = 0;
  const solvedThisWeekSet = new Set<string>();
  const prevWeekSolvedSet = new Set<string>();

  for (let offset = 89; offset >= 0; offset--) {
    const d = new Date(now);
    d.setUTCDate(now.getUTCDate() - offset);
    const key = toDateKey(d);
    const entry = countsByDate.get(key);
    const count = entry?.total ?? 0;
    const acceptedCount = entry?.acceptedSlugs.size ?? 0;
    if (count > 0) activeDays += 1;

    if (offset < 7 && entry) {
      entry.acceptedSlugs.forEach((s) => solvedThisWeekSet.add(s));
    } else if (offset >= 7 && offset < 14 && entry) {
      entry.acceptedSlugs.forEach((s) => prevWeekSolvedSet.add(s));
    }

    days.push({
      dateKey: key,
      label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      count,
      acceptedCount,
    });
  }

  return {
    days,
    activeDays,
    solvedThisWeek: solvedThisWeekSet.size,
    prevWeekSolved: prevWeekSolvedSet.size,
  };
}

export function buildWeeklyPerformance(
  submissions: RecentSubmissionItem[],
): WeeklyDayPoint[] {
  const now = new Date();
  const points: WeeklyDayPoint[] = [];

  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now);
    d.setUTCDate(now.getUTCDate() - offset);
    const key = toDateKey(d);
    const daySubs = submissions.filter((s) => s.submittedAt.slice(0, 10) === key);
    const solvedSet = new Set(
      daySubs.filter((s) => s.verdict === "ACCEPTED").map((s) => s.problemSlug),
    );

    points.push({
      dateKey: key,
      dayLabel: d.toLocaleDateString("en-US", { weekday: "short" }),
      solvedCount: solvedSet.size,
      submissionCount: daySubs.length,
    });
  }

  return points;
}

export function buildAiCoachInsight(
  topicStats: TopicStat[],
  recommendations: RecommendationItem[],
): AiCoachInsight {
  const attempted = topicStats.filter((t) => t.attemptedProblems > 0 || t.submissions > 0);
  const sortedDesc = [...attempted].sort((a, b) => {
    if (b.accuracyPercent !== a.accuracyPercent) {
      return b.accuracyPercent - a.accuracyPercent;
    }
    return b.solvedProblems - a.solvedProblems;
  });

  const strongest = sortedDesc[0]
    ? {
        name: sortedDesc[0].topicName,
        accuracy: Math.round(sortedDesc[0].accuracyPercent),
        solved: sortedDesc[0].solvedProblems,
      }
    : null;

  const weakestRaw = sortedDesc.length > 1 ? sortedDesc[sortedDesc.length - 1] : null;
  const weakest = weakestRaw
    ? {
        name: weakestRaw.topicName,
        accuracy: Math.round(weakestRaw.accuracyPercent),
        solved: weakestRaw.solvedProblems,
      }
    : null;

  const topRec = recommendations[0] ?? null;

  let suggestion =
    "Submit a solution to today's challenge so the AI Coach can analyze your topic accuracy.";
  if (weakest) {
    suggestion = `Your ${weakest.name} accuracy is ${weakest.accuracy}%. Focus on ${topRec?.problemTitle ?? weakest.name} to strengthen this pattern.`;
  } else if (strongest && topRec) {
    suggestion = `Strong start in ${strongest.name} (${strongest.accuracy}% accuracy). Next step: try "${topRec.problemTitle}".`;
  } else if (topRec) {
    suggestion = topRec.reason;
  }

  return {
    strongestTopic: strongest,
    weakestTopic: weakest,
    recommendation: topRec,
    suggestion,
  };
}

export function buildRecentActivities(
  progress: ProgressPayload | null,
  gamification: GamificationPayload | null,
): ActivityFeedItem[] {
  const items: ActivityFeedItem[] = [];

  for (const sub of progress?.recentSubmissions?.slice(0, 8) ?? []) {
    const isAccepted = sub.verdict === "ACCEPTED";
    items.push({
      id: `sub-${sub.submissionId}`,
      kind: isAccepted ? "solved" : "submission",
      title: isAccepted ? `Solved ${sub.problemTitle}` : `${sub.verdict} on ${sub.problemTitle}`,
      context: `${sub.language} • ${sub.passedTestCases}/${sub.totalTestCases} tests`,
      timestamp: sub.submittedAt,
      href: `/problems/${sub.problemSlug}`,
    });
  }

  for (const r of gamification?.ratingHistory?.slice(0, 4) ?? []) {
    const sign = r.delta >= 0 ? "+" : "";
    items.push({
      id: `rating-${r.id}`,
      kind: "rating",
      title: `Rating ${sign}${r.delta} (${r.ratingAfter})`,
      context: r.problemTitle || r.reason,
      timestamp: r.createdAt,
      href: r.problemSlug ? `/problems/${r.problemSlug}` : undefined,
    });
  }

  for (const x of gamification?.xpHistory?.slice(0, 4) ?? []) {
    items.push({
      id: `xp-${x.id}`,
      kind: "achievement",
      title: `Earned +${x.amount} XP`,
      context: x.problemTitle || x.reason,
      timestamp: x.createdAt,
      href: x.problemSlug ? `/problems/${x.problemSlug}` : undefined,
    });
  }

  items.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
  );

  return items.slice(0, 5);
}

export function formatCountdown(startsAt: string): string {
  const diffMs = new Date(startsAt).getTime() - Date.now();
  if (Number.isNaN(diffMs) || diffMs <= 0) return "Starting soon";
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) return `In ${days}d ${hours}h`;
  if (hours > 0) return `In ${hours}h ${mins}m`;
  return `In ${mins}m`;
}
