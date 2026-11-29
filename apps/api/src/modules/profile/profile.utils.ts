export type DifficultyBucket = "Easy" | "Medium" | "Hard";

export function mapDifficultyToBucket(difficulty?: string | null): DifficultyBucket {
  const norm = (difficulty ?? "CORE").toUpperCase();
  if (norm === "ROOKIE" || norm === "EASY") return "Easy";
  if (norm === "CORE" || norm === "ELITE" || norm === "MEDIUM") return "Medium";
  return "Hard";
}

export function sanitizeHandle(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

export function buildDefaultHandle(displayName: string, seed: string): string {
  const firstWord = (displayName.trim().split(/\s+/)[0] ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const fullClean = displayName.toLowerCase().replace(/[^a-z0-9]/g, "");
  const namePrefix =
    (firstWord.length >= 3 ? firstWord : fullClean).slice(0, 6) || "coder";

  const seedDigits = seed.replace(/[^0-9]/g, "");
  let threeDigits = seedDigits.slice(0, 3);
  if (threeDigits.length < 3) {
    let hash = 0;
    for (let i = 0; i < seed.length; i += 1) {
      hash = (hash * 31 + seed.charCodeAt(i)) % 900;
    }
    threeDigits = String(100 + hash);
  }

  return `${namePrefix}${threeDigits}`;
}

export interface AchievementInput {
  solvedCount: number;
  currentStreak: number;
  maxStreak: number;
  activeDays: number;
  contestsParticipated: number;
  bestContestRank: number | null;
  highestRating: number;
  topicsAttempted: number;
  dpSolved: number;
  graphSolved: number;
  languagesCount: number;
  firstSolvedAt: string | null;
}

export interface EvaluatedAchievement {
  id: string;
  category: "Problem Solving" | "Consistency" | "Competition" | "Learning";
  name: string;
  description: string;
  icon: "check" | "sparkles" | "trophy" | "code" | "network" | "layers";
  unlocked: boolean;
  unlockedAt: string | null;
}

export function evaluateProfileAchievements(
  input: AchievementInput,
): EvaluatedAchievement[] {
  const nowIso = new Date().toISOString();
  const ts = (ok: boolean, date?: string | null) =>
    ok ? (date ?? nowIso) : null;

  return [
    // Problem Solving
    {
      id: "first-solve",
      category: "Problem Solving",
      name: "First Problem Solved",
      description: "Accepted your first coding problem on SkillDrillCode.",
      icon: "check",
      unlocked: input.solvedCount >= 1,
      unlockedAt: ts(input.solvedCount >= 1, input.firstSolvedAt),
    },
    {
      id: "fifty-solves",
      category: "Problem Solving",
      name: "50 Problems Solved",
      description: "Solved 50 unique algorithmic problems.",
      icon: "check",
      unlocked: input.solvedCount >= 50,
      unlockedAt: ts(input.solvedCount >= 50),
    },
    {
      id: "hundred-solves",
      category: "Problem Solving",
      name: "100 Problems Solved",
      description: "Reached the century milestone with 100 solved problems.",
      icon: "trophy",
      unlocked: input.solvedCount >= 100,
      unlockedAt: ts(input.solvedCount >= 100),
    },
    {
      id: "five-hundred-solves",
      category: "Problem Solving",
      name: "500 Problems Solved",
      description: "Mastered 500 unique DSA challenges.",
      icon: "trophy",
      unlocked: input.solvedCount >= 500,
      unlockedAt: ts(input.solvedCount >= 500),
    },
    {
      id: "thousand-solves",
      category: "Problem Solving",
      name: "1000 Problems Solved",
      description: "Grandmaster volume: 1000 problems accepted.",
      icon: "trophy",
      unlocked: input.solvedCount >= 1000,
      unlockedAt: ts(input.solvedCount >= 1000),
    },
    // Consistency
    {
      id: "streak-7",
      category: "Consistency",
      name: "7-Day Streak",
      description: "Maintained daily coding consistency for 7 consecutive days.",
      icon: "sparkles",
      unlocked: input.maxStreak >= 7 || input.currentStreak >= 7,
      unlockedAt: ts(input.maxStreak >= 7 || input.currentStreak >= 7),
    },
    {
      id: "streak-30",
      category: "Consistency",
      name: "30-Day Streak",
      description: "Completed a full 30-day problem solving streak.",
      icon: "sparkles",
      unlocked: input.maxStreak >= 30 || input.currentStreak >= 30,
      unlockedAt: ts(input.maxStreak >= 30 || input.currentStreak >= 30),
    },
    {
      id: "active-100",
      category: "Consistency",
      name: "100 Active Days",
      description: "Coded on at least 100 distinct days.",
      icon: "layers",
      unlocked: input.activeDays >= 100,
      unlockedAt: ts(input.activeDays >= 100),
    },
    {
      id: "consistency-master",
      category: "Consistency",
      name: "Consistency Master",
      description: "Achieved 150+ active coding days and a 14+ day streak.",
      icon: "sparkles",
      unlocked: input.activeDays >= 150 && input.maxStreak >= 14,
      unlockedAt: ts(input.activeDays >= 150 && input.maxStreak >= 14),
    },
    // Competition
    {
      id: "first-contest",
      category: "Competition",
      name: "First Contest",
      description: "Registered and participated in your first rated contest.",
      icon: "trophy",
      unlocked: input.contestsParticipated >= 1,
      unlockedAt: ts(input.contestsParticipated >= 1),
    },
    {
      id: "top-10-finish",
      category: "Competition",
      name: "Top 10 Finish",
      description: "Ranked in the Top 10 of an SkillDrillCode contest.",
      icon: "trophy",
      unlocked:
        input.bestContestRank !== null && input.bestContestRank <= 10,
      unlockedAt: ts(
        input.bestContestRank !== null && input.bestContestRank <= 10,
      ),
    },
    {
      id: "rating-1400",
      category: "Competition",
      name: "Rating Milestone (1400+)",
      description: "Reached a competitive rating of 1400 or higher.",
      icon: "trophy",
      unlocked: input.highestRating >= 1400,
      unlockedAt: ts(input.highestRating >= 1400),
    },
    {
      id: "contest-champion",
      category: "Competition",
      name: "Contest Champion",
      description: "Secured #1 overall rank in a rated contest.",
      icon: "trophy",
      unlocked: input.bestContestRank === 1,
      unlockedAt: ts(input.bestContestRank === 1),
    },
    // Learning
    {
      id: "dsa-explorer",
      category: "Learning",
      name: "DSA Explorer",
      description: "Practiced problems across 5 or more distinct DSA topics.",
      icon: "network",
      unlocked: input.topicsAttempted >= 5,
      unlockedAt: ts(input.topicsAttempted >= 5),
    },
    {
      id: "dp-specialist",
      category: "Learning",
      name: "Dynamic Programming Specialist",
      description: "Solved 10 or more Dynamic Programming problems.",
      icon: "layers",
      unlocked: input.dpSolved >= 10,
      unlockedAt: ts(input.dpSolved >= 10),
    },
    {
      id: "graph-master",
      category: "Learning",
      name: "Graph Master",
      description: "Solved 10 or more Graph Theory problems.",
      icon: "network",
      unlocked: input.graphSolved >= 10,
      unlockedAt: ts(input.graphSolved >= 10),
    },
    {
      id: "multi-lang",
      category: "Learning",
      name: "Multi-Language Programmer",
      description: "Submitted solutions in 3 or more programming languages.",
      icon: "code",
      unlocked: input.languagesCount >= 3,
      unlockedAt: ts(input.languagesCount >= 3),
    },
  ];
}
