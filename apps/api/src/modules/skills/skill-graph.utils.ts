export const SKILL_GRAPH_ALGORITHM_VERSION = "day46-skill-graph-v1";

export type ProductNativeDifficulty = "Rookie" | "Core" | "Elite" | "Apex" | "Quantum" | "Mindbend";

export const DIFFICULTY_WEIGHTS: Record<string, number> = {
  ROOKIE: 1.0,
  CORE: 1.5,
  ELITE: 2.2,
  APEX: 3.2,
  QUANTUM: 4.5,
  MINDBEND: 6.0,
  // Product-native names
  Rookie: 1.0,
  Core: 1.5,
  Elite: 2.2,
  Apex: 3.2,
  Quantum: 4.5,
  Mindbend: 6.0,
};

export const DIFFICULTY_BASELINE_TIME_SECONDS: Record<string, number> = {
  ROOKIE: 300,
  CORE: 600,
  ELITE: 1200,
  APEX: 1800,
  QUANTUM: 2700,
  MINDBEND: 3600,
  Rookie: 300,
  Core: 600,
  Elite: 1200,
  Apex: 1800,
  Quantum: 2700,
  Mindbend: 3600,
};

export type MasteryTier = "Novice" | "Competent" | "Proficient" | "Master" | "Grandmaster";

export function getMasteryTier(score: number): MasteryTier {
  if (score >= 88) return "Grandmaster";
  if (score >= 70) return "Master";
  if (score >= 45) return "Proficient";
  if (score >= 20) return "Competent";
  return "Novice";
}

/**
 * Recency decay factor (1.0 = today, decays smoothly to 0.5 over 90+ days)
 */
export function calculateRecencyDecay(
  lastActivityAt: Date | string | null | undefined,
  now: Date = new Date(),
): number {
  if (!lastActivityAt) return 0.5;
  const activityDate = new Date(lastActivityAt);
  const diffDays = Math.max(0, (now.getTime() - activityDate.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays <= 7) return 1.0;
  if (diffDays <= 30) {
    // 7 days -> 1.0, 30 days -> 0.8
    const progress = (diffDays - 7) / (30 - 7);
    return Number((1.0 - progress * 0.2).toFixed(3));
  }
  if (diffDays <= 90) {
    // 30 days -> 0.8, 90 days -> 0.6
    const progress = (diffDays - 30) / (90 - 30);
    return Number((0.8 - progress * 0.2).toFixed(3));
  }
  // 90+ days
  const extraMonths = (diffDays - 90) / 30;
  return Number(Math.max(0.4, 0.6 - extraMonths * 0.05).toFixed(3));
}

export interface TopicRawMetrics {
  topicId: string;
  topicSlug: string;
  topicName: string;
  solvedCount: number;
  attemptCount: number;
  errorCount: number;
  hintCount: number;
  avgSolveTimeSeconds: number | null;
  lastActivityAt: Date | string | null;
  difficultyCounts: Record<string, number>;
  verdictCounts: Record<string, number>;
}

export interface CalculatedTopicMastery {
  topicId: string;
  topicSlug: string;
  topicName: string;
  masteryScore: number; // 0 to 100
  masteryLevel: MasteryTier;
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

/**
 * Calculates a topic's mastery score based on solved count, difficulty depth,
 * recency decay, error penalty, hint reliance, and retry efficiency.
 */
export function calculateTopicMastery(
  metrics: TopicRawMetrics,
  now: Date = new Date(),
): CalculatedTopicMastery {
  const solved = Math.max(0, metrics.solvedCount);
  const attempts = Math.max(solved, metrics.attemptCount);
  const errors = Math.max(0, metrics.errorCount);
  const hints = Math.max(0, metrics.hintCount);

  if (solved === 0) {
    return {
      topicId: metrics.topicId,
      topicSlug: metrics.topicSlug,
      topicName: metrics.topicName,
      masteryScore: 0,
      masteryLevel: "Novice",
      solvedCount: 0,
      attemptCount: attempts,
      errorCount: errors,
      hintCount: hints,
      retryRatio: attempts > 0 ? Number((attempts / 1).toFixed(2)) : 0,
      accuracyPercent: 0,
      recencyFactor: calculateRecencyDecay(metrics.lastActivityAt, now),
      avgSolveTimeSeconds: metrics.avgSolveTimeSeconds,
      lastActivityAt: metrics.lastActivityAt ? new Date(metrics.lastActivityAt).toISOString() : null,
      difficultyBreakdown: metrics.difficultyCounts ?? {},
      errorBreakdown: metrics.verdictCounts ?? {},
    };
  }

  // 1. Difficulty-weighted volume base
  // Base solved curve: log scale with saturation around 10-15 solid problems
  let weightedPoints = 0;
  for (const [diff, count] of Object.entries(metrics.difficultyCounts ?? {})) {
    const weight = DIFFICULTY_WEIGHTS[diff] ?? 1.0;
    weightedPoints += count * weight;
  }
  if (weightedPoints === 0) weightedPoints = solved;

  // Base score from weighted solved count: reaches ~75 at 15 weighted points
  const baseVolumeScore = Math.min(85, Math.log10(1 + weightedPoints) * 55);

  // 2. Accuracy factor (0 to 1)
  const accuracyPercent = Number(((solved / Math.max(1, attempts)) * 100).toFixed(1));
  const errorRatio = errors / Math.max(1, attempts);
  const accuracyMultiplier = Math.max(0.65, 1.0 - errorRatio * 0.45);

  // 3. Retry efficiency factor (attempts per solved problem)
  const retryRatio = Number((attempts / solved).toFixed(2));
  let retryMultiplier = 1.0;
  if (retryRatio > 1.2) {
    retryMultiplier = Math.max(0.7, 1.0 - (retryRatio - 1.2) * 0.12);
  }

  // 4. Hint dependency factor
  // 0 hints = 1.0 multiplier; each hint dampens score slightly
  const hintPenalty = Math.min(0.3, (hints / solved) * 0.08);
  const hintMultiplier = Math.max(0.7, 1.0 - hintPenalty);

  // 5. Time efficiency bonus / penalty
  let timeMultiplier = 1.0;
  if (metrics.avgSolveTimeSeconds && metrics.avgSolveTimeSeconds > 0) {
    // Determine average baseline for solved problems
    let totalBaseline = 0;
    let countedDiffs = 0;
    for (const [diff, count] of Object.entries(metrics.difficultyCounts ?? {})) {
      totalBaseline += (DIFFICULTY_BASELINE_TIME_SECONDS[diff] ?? 600) * count;
      countedDiffs += count;
    }
    const avgBaseline = countedDiffs > 0 ? totalBaseline / countedDiffs : 600;
    const ratio = metrics.avgSolveTimeSeconds / avgBaseline;
    if (ratio < 0.75) {
      // 25%+ faster than baseline: small bonus
      timeMultiplier = Math.min(1.1, 1.0 + (0.75 - ratio) * 0.2);
    } else if (ratio > 1.5) {
      // 50%+ slower than baseline
      timeMultiplier = Math.max(0.85, 1.0 - (ratio - 1.5) * 0.1);
    }
  }

  // 6. Recency retention decay
  const recencyFactor = calculateRecencyDecay(metrics.lastActivityAt, now);

  // Compute final combined score (0 - 100)
  const rawScore = baseVolumeScore * accuracyMultiplier * retryMultiplier * hintMultiplier * timeMultiplier * recencyFactor;
  const masteryScore = Number(Math.max(0, Math.min(100, Math.round(rawScore * 10) / 10)).toFixed(1));

  return {
    topicId: metrics.topicId,
    topicSlug: metrics.topicSlug,
    topicName: metrics.topicName,
    masteryScore,
    masteryLevel: getMasteryTier(masteryScore),
    solvedCount: solved,
    attemptCount: attempts,
    errorCount: errors,
    hintCount: hints,
    retryRatio,
    accuracyPercent,
    recencyFactor,
    avgSolveTimeSeconds: metrics.avgSolveTimeSeconds ? Math.round(metrics.avgSolveTimeSeconds) : null,
    lastActivityAt: metrics.lastActivityAt ? new Date(metrics.lastActivityAt).toISOString() : null,
    difficultyBreakdown: metrics.difficultyCounts ?? {},
    errorBreakdown: metrics.verdictCounts ?? {},
  };
}

export interface SkillGraphEdge {
  source: string;
  target: string;
  relationship: string;
}

export const TOPIC_PREREQUISITE_EDGES: SkillGraphEdge[] = [
  { source: "arrays", target: "two-pointers", relationship: "PREREQUISITE" },
  { source: "two-pointers", target: "sliding-window", relationship: "PREREQUISITE" },
  { source: "arrays", target: "sorting", relationship: "PREREQUISITE" },
  { source: "sorting", target: "binary-search", relationship: "PREREQUISITE" },
  { source: "arrays", target: "hash-tables", relationship: "PREREQUISITE" },
  { source: "stacks", target: "queues", relationship: "RELATED" },
  { source: "stacks", target: "depth-first-search", relationship: "ENHANCES" },
  { source: "queues", target: "breadth-first-search", relationship: "ENHANCES" },
  { source: "recursion", target: "trees", relationship: "PREREQUISITE" },
  { source: "trees", target: "binary-search-trees", relationship: "PREREQUISITE" },
  { source: "trees", target: "graphs", relationship: "EXTENDS" },
  { source: "recursion", target: "backtracking", relationship: "PREREQUISITE" },
  { source: "recursion", target: "dynamic-programming", relationship: "PREREQUISITE" },
  { source: "graphs", target: "topological-sort", relationship: "PREREQUISITE" },
  { source: "graphs", target: "shortest-path", relationship: "EXTENDS" },
  { source: "bit-manipulation", target: "math", relationship: "RELATED" },
];

export interface RadarDimension {
  dimension: string;
  score: number;
  topicSlugs: string[];
}

export const RADAR_AXIS_TOPIC_MAPPINGS: Record<string, string[]> = {
  "Data Structures": ["arrays", "linked-lists", "stacks", "queues", "hash-tables"],
  "Two Pointers & Intervals": ["two-pointers", "sliding-window", "intervals"],
  "Trees & Graphs": ["trees", "binary-search-trees", "graphs", "breadth-first-search", "depth-first-search"],
  "Dynamic Programming": ["dynamic-programming", "1d-dp", "2d-dp", "memoization"],
  "Searching & Sorting": ["binary-search", "sorting", "heaps"],
  "Advanced Algorithms": ["greedy", "bit-manipulation", "math", "backtracking"],
};

export function buildRadarData(topicMasteries: CalculatedTopicMastery[]): RadarDimension[] {
  const masteryMap = new Map<string, number>();
  for (const item of topicMasteries) {
    masteryMap.set(item.topicSlug.toLowerCase(), item.masteryScore);
  }

  return Object.entries(RADAR_AXIS_TOPIC_MAPPINGS).map(([dimension, slugs]) => {
    const scores = slugs.map((slug) => masteryMap.get(slug) ?? 0);
    const avgScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
    return {
      dimension,
      score: Number(avgScore.toFixed(1)),
      topicSlugs: slugs,
    };
  });
}
