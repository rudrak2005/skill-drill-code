export const ROADMAP_ENGINE_VERSION = "day48-roadmap-v1";

export interface RoadmapTargetInput {
  targetRole?: string;
  targetCompanyTier?: "tier-1" | "tier-2" | "tier-3" | string;
  targetDailyMinutes?: number;
  targetCompletionDate?: string | Date | null;
}

export interface RoadmapStage {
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

export interface DailyRoadmapTask {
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

export interface DailyPlan {
  date: string;
  targetDailyMinutes: number;
  completedMinutes: number;
  tasks: DailyRoadmapTask[];
}

export interface ReadinessBreakdown {
  coreDsaScore: number;
  advancedParadigmsScore: number;
  breadthScore: number;
  consistencyScore: number;
  overallReadinessScore: number;
  tierTarget: string;
  readinessLabel: string;
}

export const CURRICULUM_STAGE_DEFINITIONS: Array<{
  stageIndex: number;
  title: string;
  subtitle: string;
  targetTopics: string[];
  minMasteryRequired: number;
  estimatedHours: number;
  keyMilestones: string[];
}> = [
  {
    stageIndex: 0,
    title: "Stage 1: Core DSA & Linear Structures",
    subtitle: "Arrays, Two Pointers, Strings, Hash Tables, and Linked Lists",
    targetTopics: ["arrays", "strings", "hash-tables", "two-pointers", "linked-lists"],
    minMasteryRequired: 35,
    estimatedHours: 25,
    keyMilestones: [
      "Master array sliding window & 2-pointer patterns",
      "O(1) lookup frequency maps with hash tables",
      "Pointer manipulation and cycle detection in linked lists",
    ],
  },
  {
    stageIndex: 1,
    title: "Stage 2: Stacks, Trees & Recursion",
    subtitle: "Binary Trees, BSTs, Monotonic Stacks, and Backtracking",
    targetTopics: ["stacks", "queues", "trees", "binary-search-trees", "recursion", "backtracking"],
    minMasteryRequired: 50,
    estimatedHours: 35,
    keyMilestones: [
      "Tree traversals (DFS/BFS) & height balancing",
      "Monotonic stack for next greater element",
      "Combinatorial search with backtracking prune logic",
    ],
  },
  {
    stageIndex: 2,
    title: "Stage 3: Advanced Paradigms & Graphs",
    subtitle: "Dynamic Programming, Graph Traversal, Shortest Paths, and Greedy",
    targetTopics: ["graphs", "dynamic-programming", "greedy", "heaps", "priority-queues"],
    minMasteryRequired: 65,
    estimatedHours: 45,
    keyMilestones: [
      "1D/2D Dynamic Programming state transitions",
      "Graph cycle detection, Topological sort, Dijkstra",
      "Greedy interval scheduling & Heap top-K extraction",
    ],
  },
  {
    stageIndex: 3,
    title: "Stage 4: Company & Interview Simulation",
    subtitle: "Timed Contest Drills, Hard Optimizations, and Mock Pressure",
    targetTopics: ["trie", "segment-trees", "union-find", "advanced-graphs"],
    minMasteryRequired: 80,
    estimatedHours: 30,
    keyMilestones: [
      "Sub-30 minute solve time on Medium/Hard LeetCode equivalents",
      "Edge-case robustness under time constraints",
      "Optimal space/time trade-off articulation",
    ],
  },
];

export function calculateReadinessIndex(
  topicMasteries: Array<{ topicSlug: string; masteryScore: number }>,
  tier: string = "tier-1",
  solvedCount: number = 0,
): ReadinessBreakdown {
  const masteryMap = new Map<string, number>();
  for (const tm of topicMasteries) {
    masteryMap.set(tm.topicSlug.toLowerCase(), tm.masteryScore);
  }

  const getAvg = (slugs: string[]): number => {
    let sum = 0;
    let count = 0;
    for (const slug of slugs) {
      count++;
      sum += masteryMap.get(slug.toLowerCase()) ?? 0;
    }
    return count > 0 ? sum / count : 0;
  };

  const coreDsaScore = Math.round(
    getAvg(["arrays", "strings", "hash-tables", "two-pointers", "linked-lists", "stacks", "queues"]),
  );
  const advancedParadigmsScore = Math.round(
    getAvg(["trees", "binary-search-trees", "graphs", "dynamic-programming", "greedy"]),
  );

  const coveredTopicsCount = Array.from(masteryMap.values()).filter((m) => m > 20).length;
  const breadthScore = Math.min(100, Math.round((coveredTopicsCount / Math.max(1, topicMasteries.length || 10)) * 100));

  const solvedFactor = Math.min(100, Math.round((solvedCount / 50) * 100));
  const consistencyScore = Math.round(solvedFactor);

  // Tier multiplier weights
  let weightedAvg = 0;
  if (tier === "tier-1") {
    // FAANG: Heavily weights advanced paradigms and breadth
    weightedAvg = coreDsaScore * 0.3 + advancedParadigmsScore * 0.45 + breadthScore * 0.15 + consistencyScore * 0.1;
  } else if (tier === "tier-2") {
    // Unicorns / Growth tech
    weightedAvg = coreDsaScore * 0.4 + advancedParadigmsScore * 0.35 + breadthScore * 0.15 + consistencyScore * 0.1;
  } else {
    // Tier 3 / Enterprise
    weightedAvg = coreDsaScore * 0.5 + advancedParadigmsScore * 0.25 + breadthScore * 0.15 + consistencyScore * 0.1;
  }

  const overallReadinessScore = Math.min(100, Math.max(0, Math.round(weightedAvg)));

  let readinessLabel = "Novice / Getting Started";
  if (overallReadinessScore >= 85) readinessLabel = "Interview Ready (Tier 1 Target)";
  else if (overallReadinessScore >= 70) readinessLabel = "High Readiness (Competitive)";
  else if (overallReadinessScore >= 50) readinessLabel = "Intermediate (Solid Foundation)";
  else if (overallReadinessScore >= 30) readinessLabel = "Developing Core Concepts";

  return {
    coreDsaScore,
    advancedParadigmsScore,
    breadthScore,
    consistencyScore,
    overallReadinessScore,
    tierTarget: tier,
    readinessLabel,
  };
}

export function evaluateCurriculumStages(
  topicMasteries: Array<{ topicSlug: string; masteryScore: number }>,
): { stages: RoadmapStage[]; currentStageIndex: number } {
  const masteryMap = new Map<string, number>();
  for (const tm of topicMasteries) {
    masteryMap.set(tm.topicSlug.toLowerCase(), tm.masteryScore);
  }

  let determinedCurrentStage = 0;
  let allPreviousPassed = true;

  const stages: RoadmapStage[] = CURRICULUM_STAGE_DEFINITIONS.map((def, idx) => {
    let sumMastery = 0;
    let matchedCount = 0;
    for (const slug of def.targetTopics) {
      if (masteryMap.has(slug)) {
        sumMastery += masteryMap.get(slug)!;
        matchedCount++;
      }
    }
    const avgMastery = matchedCount > 0 ? sumMastery / matchedCount : 0;
    const progressPercentage = Math.min(100, Math.round((avgMastery / def.minMasteryRequired) * 100));

    let status: "COMPLETED" | "IN_PROGRESS" | "LOCKED" = "LOCKED";
    if (avgMastery >= def.minMasteryRequired) {
      status = "COMPLETED";
    } else if (allPreviousPassed) {
      status = "IN_PROGRESS";
      determinedCurrentStage = idx;
      allPreviousPassed = false;
    } else {
      status = "LOCKED";
    }

    return {
      stageIndex: def.stageIndex,
      title: def.title,
      subtitle: def.subtitle,
      targetTopics: def.targetTopics,
      minMasteryRequired: def.minMasteryRequired,
      estimatedHours: def.estimatedHours,
      status,
      progressPercentage,
      keyMilestones: def.keyMilestones,
    };
  });

  // If all stages are completed, set current to the last stage
  if (allPreviousPassed) {
    determinedCurrentStage = stages.length - 1;
  }

  return { stages, currentStageIndex: determinedCurrentStage };
}

export function buildDailyPlan(
  targetDailyMinutes: number,
  recommendations: Array<{
    problem: { id: string; title: string; slug: string; difficulty: string };
    strategy: string;
    targetTopic?: string | null;
    reason: string;
  }>,
  dateStr: string = new Date().toISOString().slice(0, 10),
  existingTasks?: DailyRoadmapTask[],
): DailyPlan {
  // If tasks already exist for today and were partially checked off, preserve their completed status
  const existingMap = new Map<string, boolean>();
  if (existingTasks && existingTasks.length > 0) {
    for (const t of existingTasks) {
      existingMap.set(t.id, t.completed);
    }
  }

  const tasks: DailyRoadmapTask[] = [];

  // Find recommendations matching specific strategies
  const weakRec = recommendations.find((r) => r.strategy === "WEAK_TOPIC_RECOVERY");
  const reviewRec = recommendations.find((r) => r.strategy === "SPACED_REVIEW");
  const stepUpRec = recommendations.find((r) => r.strategy === "DIFFICULTY_STEP_UP");
  const fallbackRec = recommendations[0];

  // Task 1: Focus Problem (from weak topic recovery or step-up)
  const primaryProblem = weakRec || stepUpRec || fallbackRec;
  if (primaryProblem) {
    const taskId = `task-focus-${primaryProblem.problem.id}`;
    tasks.push({
      id: taskId,
      title: `Solve Focus Challenge: ${primaryProblem.problem.title}`,
      description: primaryProblem.reason || "Strengthen knowledge in this recommended focus area.",
      category: (primaryProblem.strategy as any) || "WEAK_TOPIC_RECOVERY",
      estimatedMinutes: Math.min(25, Math.round(targetDailyMinutes * 0.4)),
      completed: existingMap.get(taskId) ?? false,
      problemId: primaryProblem.problem.id,
      problemSlug: primaryProblem.problem.slug,
      problemTitle: primaryProblem.problem.title,
      difficulty: primaryProblem.problem.difficulty,
      targetTopic: primaryProblem.targetTopic || undefined,
      actionUrl: `/problems/${primaryProblem.problem.slug}`,
    });
  } else {
    const taskId = "task-focus-dsa";
    tasks.push({
      id: taskId,
      title: "Solve Recommended DSA Practice Problem",
      description: "Pick an active problem from your curriculum stage.",
      category: "WEAK_TOPIC_RECOVERY",
      estimatedMinutes: Math.min(25, Math.round(targetDailyMinutes * 0.4)),
      completed: existingMap.get(taskId) ?? false,
      actionUrl: "/problems",
    });
  }

  // Task 2: Spaced Repetition or Concept Reinforcement
  const secondaryProblem = reviewRec || (recommendations[1] && recommendations[1] !== primaryProblem ? recommendations[1] : null);
  if (secondaryProblem) {
    const taskId = `task-spaced-${secondaryProblem.problem.id}`;
    tasks.push({
      id: taskId,
      title: `Spaced Review: ${secondaryProblem.problem.title}`,
      description: secondaryProblem.reason || "Solidify recall and test memory retention.",
      category: "SPACED_REVIEW",
      estimatedMinutes: Math.min(20, Math.round(targetDailyMinutes * 0.35)),
      completed: existingMap.get(taskId) ?? false,
      problemId: secondaryProblem.problem.id,
      problemSlug: secondaryProblem.problem.slug,
      problemTitle: secondaryProblem.problem.title,
      difficulty: secondaryProblem.problem.difficulty,
      targetTopic: secondaryProblem.targetTopic || undefined,
      actionUrl: `/problems/${secondaryProblem.problem.slug}`,
    });
  } else {
    const taskId = "task-review-core";
    tasks.push({
      id: taskId,
      title: "Quick 15-Minute Flash Review",
      description: "Review time & space complexity constraints of two recent topics.",
      category: "SPACED_REVIEW",
      estimatedMinutes: Math.min(15, Math.round(targetDailyMinutes * 0.3)),
      completed: existingMap.get(taskId) ?? false,
      actionUrl: "/skill-graph",
    });
  }

  // Task 3: Concept / Skill Graph inspection
  const taskId3 = "task-skill-graph-audit";
  tasks.push({
    id: taskId3,
    title: "Skill Graph & Concept Mastery Audit",
    description: "Check your current topic mastery levels and unlock new prerequisite milestones.",
    category: "CONCEPT_CHECK",
    estimatedMinutes: Math.max(10, Math.round(targetDailyMinutes * 0.25)),
    completed: existingMap.get(taskId3) ?? false,
    actionUrl: "/skill-graph",
  });

  const completedMinutes = tasks.filter((t) => t.completed).reduce((acc, t) => acc + t.estimatedMinutes, 0);

  return {
    date: dateStr,
    targetDailyMinutes,
    completedMinutes,
    tasks,
  };
}
