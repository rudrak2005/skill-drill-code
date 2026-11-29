import { Injectable, Inject, NotFoundException } from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import { SkillsService } from "../skills/skills.service.js";
import {
  calculateDifficultyStepUpPriority,
  calculateSpacedReviewPriority,
  calculateWeakTopicPriority,
  NEXT_DIFFICULTY_MAP,
  RECOMMENDATION_ENGINE_VERSION,
  type RecommendationFilter,
  type RecommendationStrategy,
} from "./recommendations.utils.js";
import { TOPIC_PREREQUISITE_EDGES } from "../skills/skill-graph.utils.js";

const PUBLIC_PROBLEM_FILTER = {
  status: "PUBLISHED" as const,
  visibility: "PUBLIC" as const,
  publishedVersionId: { not: null },
};

@Injectable()
export class RecommendationsService {
  private readonly prisma = getPrismaClient();

  constructor(
    @Inject(SkillsService)
    private readonly skillsService: SkillsService,
  ) {}

  async getUserRecommendations(userId: string, filter?: RecommendationFilter) {
    // 1. Fetch user's skill graph for real-time mastery signals
    const skillGraph = await this.skillsService.getUserSkillGraph(userId);

    // 2. Fetch user's submission history
    const userSubmissions = await this.prisma.problemSubmission.findMany({
      where: {
        userId,
        problem: { is: PUBLIC_PROBLEM_FILTER },
      },
      orderBy: { createdAt: "desc" },
      select: {
        problemId: true,
        verdict: true,
        createdAt: true,
      },
    });

    const solvedProblemIds = new Set<string>();
    const solvedTimestamps = new Map<string, Date>();

    for (const sub of userSubmissions) {
      if (sub.verdict === "ACCEPTED") {
        solvedProblemIds.add(sub.problemId);
        if (!solvedTimestamps.has(sub.problemId)) {
          solvedTimestamps.set(sub.problemId, sub.createdAt);
        }
      }
    }

    // 3. Fetch all public problems with published version and topics
    const publicProblems = await this.prisma.problem.findMany({
      where: PUBLIC_PROBLEM_FILTER,
      select: {
        id: true,
        slug: true,
        publishedVersion: {
          select: {
            title: true,
            difficulty: true,
            topics: {
              select: {
                topic: {
                  select: {
                    id: true,
                    slug: true,
                    name: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const now = new Date();
    const candidates: Array<{
      strategy: RecommendationStrategy;
      priorityScore: number;
      reason: string;
      problemId: string;
      problemSlug: string;
      problemTitle: string;
      difficulty: string;
      targetTopicSlug?: string;
      targetTopicName?: string;
    }> = [];

    // Map problems by topic slug
    const problemsByTopicSlug = new Map<string, typeof publicProblems>();
    for (const p of publicProblems) {
      for (const t of p.publishedVersion?.topics ?? []) {
        const slug = t.topic.slug.toLowerCase();
        if (!problemsByTopicSlug.has(slug)) {
          problemsByTopicSlug.set(slug, []);
        }
        problemsByTopicSlug.get(slug)!.push(p);
      }
    }

    // --- STRATEGY A: Weak Topic Reinforcement ---
    const weakTopics = skillGraph.topicMasteries.filter(
      (m) => m.attemptCount > 0 && (m.masteryScore < 60 || m.errorCount > 0),
    );
    // Sort weakest first
    weakTopics.sort((a, b) => a.masteryScore - b.masteryScore);

    for (const topic of weakTopics.slice(0, 3)) {
      const topicProblems = problemsByTopicSlug.get(topic.topicSlug.toLowerCase()) ?? [];
      const unsolvedInTopic = topicProblems.filter((p) => !solvedProblemIds.has(p.id));

      for (const p of unsolvedInTopic.slice(0, 2)) {
        candidates.push({
          strategy: "WEAK_TOPIC",
          priorityScore: calculateWeakTopicPriority(topic.masteryScore, topic.errorCount),
          reason: `Reinforce ${topic.topicName} fundamentals (current mastery: ${topic.masteryScore}% with ${topic.errorCount} recorded errors).`,
          problemId: p.id,
          problemSlug: p.slug,
          problemTitle: p.publishedVersion?.title ?? p.slug,
          difficulty: p.publishedVersion?.difficulty ?? "CORE",
          targetTopicSlug: topic.topicSlug,
          targetTopicName: topic.topicName,
        });
      }
    }

    // --- STRATEGY B: Spaced Repetition Review ---
    for (const [probId, solvedAt] of solvedTimestamps.entries()) {
      const daysSinceSolved = Math.max(0, (now.getTime() - solvedAt.getTime()) / (1000 * 60 * 60 * 24));
      if (daysSinceSolved >= 7 && daysSinceSolved <= 45) {
        const prob = publicProblems.find((p) => p.id === probId);
        if (prob) {
          const daysInt = Math.round(daysSinceSolved);
          candidates.push({
            strategy: "SPACED_REVIEW",
            priorityScore: calculateSpacedReviewPriority(daysSinceSolved),
            reason: `Spaced review: You solved this ${daysInt} day${daysInt === 1 ? "" : "s"} ago. Re-solve it to retain key algorithmic intuition.`,
            problemId: prob.id,
            problemSlug: prob.slug,
            problemTitle: prob.publishedVersion?.title ?? prob.slug,
            difficulty: prob.publishedVersion?.difficulty ?? "CORE",
          });
        }
      }
    }

    // --- STRATEGY C: Difficulty Step-Up ---
    const masteredTopics = skillGraph.topicMasteries.filter((m) => m.masteryScore >= 60 && m.solvedCount > 0);
    for (const topic of masteredTopics.slice(0, 2)) {
      // Find what difficulty they've solved
      const diffBreakdown = topic.difficultyBreakdown;
      let highestDiff = "ROOKIE";
      if (diffBreakdown.APEX) highestDiff = "APEX";
      else if (diffBreakdown.ELITE) highestDiff = "ELITE";
      else if (diffBreakdown.CORE) highestDiff = "CORE";

      const nextTargetDiff = NEXT_DIFFICULTY_MAP[highestDiff] ?? "ELITE";
      const topicProblems = problemsByTopicSlug.get(topic.topicSlug.toLowerCase()) ?? [];
      const stepUpCandidate = topicProblems.find(
        (p) => !solvedProblemIds.has(p.id) && (p.publishedVersion?.difficulty === nextTargetDiff || p.publishedVersion?.difficulty === nextTargetDiff.toUpperCase()),
      );

      if (stepUpCandidate) {
        candidates.push({
          strategy: "DIFFICULTY_STEP_UP",
          priorityScore: calculateDifficultyStepUpPriority(topic.masteryScore),
          reason: `Difficulty Step-Up: You have mastered ${highestDiff} in ${topic.topicName}. Challenge yourself with ${nextTargetDiff}!`,
          problemId: stepUpCandidate.id,
          problemSlug: stepUpCandidate.slug,
          problemTitle: stepUpCandidate.publishedVersion?.title ?? stepUpCandidate.slug,
          difficulty: stepUpCandidate.publishedVersion?.difficulty ?? nextTargetDiff,
          targetTopicSlug: topic.topicSlug,
          targetTopicName: topic.topicName,
        });
      }
    }

    // --- STRATEGY D: Prerequisite Reinforcement ---
    for (const weak of weakTopics.slice(0, 2)) {
      const prereqs = TOPIC_PREREQUISITE_EDGES.filter((e) => e.target.toLowerCase() === weak.topicSlug.toLowerCase());
      for (const edge of prereqs) {
        const prereqProblems = problemsByTopicSlug.get(edge.source.toLowerCase()) ?? [];
        const unsolvedPrereq = prereqProblems.find((p) => !solvedProblemIds.has(p.id));
        if (unsolvedPrereq) {
          candidates.push({
            strategy: "PREREQUISITE_REINFORCE",
            priorityScore: 78,
            reason: `Prerequisite reinforcement: Master ${edge.source} to build intuition for ${weak.topicName}.`,
            problemId: unsolvedPrereq.id,
            problemSlug: unsolvedPrereq.slug,
            problemTitle: unsolvedPrereq.publishedVersion?.title ?? unsolvedPrereq.slug,
            difficulty: unsolvedPrereq.publishedVersion?.difficulty ?? "CORE",
            targetTopicSlug: edge.source,
          });
        }
      }
    }

    // Fallback: If user is new (0 solved/attempts), recommend foundational Core/Rookie problems
    if (candidates.length === 0 && publicProblems.length > 0) {
      for (const p of publicProblems.slice(0, 3)) {
        candidates.push({
          strategy: "WEAK_TOPIC",
          priorityScore: 85,
          reason: "Recommended starting problem to establish your initial DSA baseline.",
          problemId: p.id,
          problemSlug: p.slug,
          problemTitle: p.publishedVersion?.title ?? p.slug,
          difficulty: p.publishedVersion?.difficulty ?? "ROOKIE",
        });
      }
    }

    // 4. Check dismissed recommendations in DB
    const dismissedRecords = await this.prisma.userProblemRecommendation.findMany({
      where: { userId, dismissed: true },
      select: { problemId: true, strategy: true },
    });
    const dismissedKeys = new Set(dismissedRecords.map((d) => `${d.problemId}_${d.strategy}`));

    // Filter out dismissed items
    let filteredCandidates = candidates.filter((c) => !dismissedKeys.has(`${c.problemId}_${c.strategy}`));

    // Apply strategy filter if passed
    if (filter?.strategy) {
      filteredCandidates = filteredCandidates.filter((c) => c.strategy === filter.strategy);
    }

    // Sort by priorityScore desc
    filteredCandidates.sort((a, b) => b.priorityScore - a.priorityScore);

    const limit = filter?.limit ?? 10;
    const finalItems = filteredCandidates.slice(0, limit);

    // 5. Persist recommendations to DB asynchronously
    this.persistRecommendations(userId, finalItems).catch(() => {});

    return {
      version: RECOMMENDATION_ENGINE_VERSION,
      totalGenerated: filteredCandidates.length,
      nextBestChallenge: finalItems[0] ?? null,
      recommendations: finalItems,
    };
  }

  async dismissRecommendation(userId: string, problemId: string, strategy: RecommendationStrategy) {
    const existing = await this.prisma.userProblemRecommendation.findUnique({
      where: {
        userId_problemId_strategy: {
          userId,
          problemId,
          strategy,
        },
      },
    });

    if (existing) {
      return this.prisma.userProblemRecommendation.update({
        where: { id: existing.id },
        data: { dismissed: true },
      });
    }

    return this.prisma.userProblemRecommendation.create({
      data: {
        userId,
        problemId,
        strategy,
        priorityScore: 0,
        reason: "User dismissed recommendation",
        dismissed: true,
      },
    });
  }

  private async persistRecommendations(
    userId: string,
    items: Array<{
      strategy: RecommendationStrategy;
      priorityScore: number;
      reason: string;
      problemId: string;
      difficulty: string;
      targetTopicSlug?: string;
    }>,
  ) {
    try {
      for (const item of items) {
        await this.prisma.userProblemRecommendation.upsert({
          where: {
            userId_problemId_strategy: {
              userId,
              problemId: item.problemId,
              strategy: item.strategy,
            },
          },
          update: {
            priorityScore: item.priorityScore,
            reason: item.reason,
            targetTopic: item.targetTopicSlug ?? null,
            targetDifficulty: item.difficulty,
          },
          create: {
            userId,
            problemId: item.problemId,
            strategy: item.strategy,
            priorityScore: item.priorityScore,
            reason: item.reason,
            targetTopic: item.targetTopicSlug ?? null,
            targetDifficulty: item.difficulty,
          },
        });
      }
    } catch {
      // Fire-and-forget background persistence
    }
  }
}
