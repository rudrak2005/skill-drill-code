export const RECOMMENDATION_ENGINE_VERSION = "day47-recommendations-v1";

export type RecommendationStrategy =
  | "WEAK_TOPIC"
  | "SPACED_REVIEW"
  | "DIFFICULTY_STEP_UP"
  | "PREREQUISITE_REINFORCE";

export const NEXT_DIFFICULTY_MAP: Record<string, string> = {
  ROOKIE: "CORE",
  CORE: "ELITE",
  ELITE: "APEX",
  APEX: "QUANTUM",
  QUANTUM: "MINDBEND",
  // Product-native names
  Rookie: "Core",
  Core: "Elite",
  Elite: "Apex",
  Apex: "Quantum",
  Quantum: "Mindbend",
};

export interface RecommendationCandidateInput {
  strategy: RecommendationStrategy;
  priorityScore: number;
  reason: string;
  problemId: string;
  problemSlug: string;
  problemTitle: string;
  difficulty: string;
  topicSlug?: string;
  topicName?: string;
}

/**
 * Calculates priority score for a weak topic candidate
 */
export function calculateWeakTopicPriority(masteryScore: number, errorCount: number): number {
  // Mastery < 50 gets priority up to 95. Each error adds urgency.
  const deficit = Math.max(0, 100 - masteryScore);
  const errorBonus = Math.min(20, errorCount * 2);
  return Number(Math.min(98, 40 + (deficit * 0.4) + errorBonus).toFixed(1));
}

/**
 * Calculates priority score for spaced review based on days since solved
 */
export function calculateSpacedReviewPriority(daysSinceSolved: number): number {
  // Spaced review peak urgency is around 14 - 21 days
  if (daysSinceSolved < 7) return 30; // too fresh
  if (daysSinceSolved <= 21) {
    // 7 days -> 60, 14-21 days -> 85
    return Number((60 + (daysSinceSolved - 7) * 2.5).toFixed(1));
  }
  // older than 21 days: slowly decays
  return Number(Math.max(45, 85 - (daysSinceSolved - 21) * 0.5).toFixed(1));
}

/**
 * Calculates difficulty step-up priority based on user's current mastery
 */
export function calculateDifficultyStepUpPriority(masteryScore: number): number {
  if (masteryScore < 60) return 40; // not ready for step-up
  // Mastery 65 - 85 is the sweet spot for step-up
  const readiness = Math.min(30, (masteryScore - 60) * 1.2);
  return Number((65 + readiness).toFixed(1));
}

export interface RecommendationFilter {
  strategy?: RecommendationStrategy;
  limit?: number;
}
