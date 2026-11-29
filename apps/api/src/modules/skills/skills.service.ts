import { Injectable, NotFoundException } from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import {
  buildRadarData,
  calculateTopicMastery,
  getMasteryTier,
  SKILL_GRAPH_ALGORITHM_VERSION,
  TOPIC_PREREQUISITE_EDGES,
  type CalculatedTopicMastery,
  type TopicRawMetrics,
} from "./skill-graph.utils.js";

const PUBLIC_PROBLEM_FILTER = {
  status: "PUBLISHED" as const,
  visibility: "PUBLIC" as const,
  publishedVersionId: { not: null },
};

@Injectable()
export class SkillsService {
  private readonly prisma = getPrismaClient();

  async getUserSkillGraph(userId: string) {
    // 1. Fetch all topics with their linked problems
    const topics = await this.prisma.topic.findMany({
      select: {
        id: true,
        slug: true,
        name: true,
        problemVersionLinks: {
          select: {
            problemVersionId: true,
            problemVersion: {
              select: {
                problemId: true,
                difficulty: true,
                problem: {
                  select: {
                    status: true,
                    visibility: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { name: "asc" },
    });

    // 2. Fetch all user submissions with problem metadata
    const userSubmissions = await this.prisma.problemSubmission.findMany({
      where: {
        userId,
        problem: { is: PUBLIC_PROBLEM_FILTER },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        problemId: true,
        problemVersionId: true,
        verdict: true,
        createdAt: true,
        problemVersion: {
          select: {
            difficulty: true,
          },
        },
      },
    });

    // 3. Fetch user solve sessions
    const solveSessions = await this.prisma.problemSolveSession.findMany({
      where: {
        userId,
        completedAt: { not: null },
        solveTimeSeconds: { not: null },
      },
      select: {
        problemId: true,
        solveTimeSeconds: true,
      },
    });

    const solveTimeByProblemId = new Map<string, number>();
    for (const session of solveSessions) {
      if (session.solveTimeSeconds) {
        solveTimeByProblemId.set(session.problemId, session.solveTimeSeconds);
      }
    }

    // Map problemVersionId -> Set of topic IDs
    const topicsByProblemVersionId = new Map<string, Set<string>>();
    // Map problemId -> Set of topic IDs
    const topicsByProblemId = new Map<string, Set<string>>();

    for (const topic of topics) {
      for (const link of topic.problemVersionLinks) {
        if (!topicsByProblemVersionId.has(link.problemVersionId)) {
          topicsByProblemVersionId.set(link.problemVersionId, new Set());
        }
        topicsByProblemVersionId.get(link.problemVersionId)!.add(topic.id);

        const pId = link.problemVersion?.problemId;
        if (pId) {
          if (!topicsByProblemId.has(pId)) {
            topicsByProblemId.set(pId, new Set());
          }
          topicsByProblemId.get(pId)!.add(topic.id);
        }
      }
    }

    // 4. Group metrics by topic
    const rawMetricsByTopicId = new Map<string, TopicRawMetrics>();

    for (const topic of topics) {
      rawMetricsByTopicId.set(topic.id, {
        topicId: topic.id,
        topicSlug: topic.slug,
        topicName: topic.name,
        solvedCount: 0,
        attemptCount: 0,
        errorCount: 0,
        hintCount: 0,
        avgSolveTimeSeconds: null,
        lastActivityAt: null,
        difficultyCounts: {},
        verdictCounts: {},
      });
    }

    const solvedProblemsByTopicId = new Map<string, Set<string>>();
    const attemptedProblemsByTopicId = new Map<string, Set<string>>();
    const solveTimesByTopicId = new Map<string, number[]>();

    for (const sub of userSubmissions) {
      const topicIds =
        topicsByProblemVersionId.get(sub.problemVersionId) ??
        topicsByProblemId.get(sub.problemId) ??
        new Set<string>();

      for (const topicId of topicIds) {
        const metrics = rawMetricsByTopicId.get(topicId);
        if (!metrics) continue;

        metrics.attemptCount += 1;
        if (!attemptedProblemsByTopicId.has(topicId)) {
          attemptedProblemsByTopicId.set(topicId, new Set());
        }
        attemptedProblemsByTopicId.get(topicId)!.add(sub.problemId);

        // Update last activity
        if (!metrics.lastActivityAt || new Date(sub.createdAt) > new Date(metrics.lastActivityAt)) {
          metrics.lastActivityAt = sub.createdAt;
        }

        // Tally verdicts
        const verdictKey = sub.verdict;
        metrics.verdictCounts[verdictKey] = (metrics.verdictCounts[verdictKey] ?? 0) + 1;

        if (sub.verdict === "ACCEPTED") {
          if (!solvedProblemsByTopicId.has(topicId)) {
            solvedProblemsByTopicId.set(topicId, new Set());
          }
          const alreadySolved = solvedProblemsByTopicId.get(topicId)!.has(sub.problemId);
          if (!alreadySolved) {
            solvedProblemsByTopicId.get(topicId)!.add(sub.problemId);
            metrics.solvedCount += 1;

            const diff = sub.problemVersion?.difficulty ?? "CORE";
            metrics.difficultyCounts[diff] = (metrics.difficultyCounts[diff] ?? 0) + 1;

            const st = solveTimeByProblemId.get(sub.problemId);
            if (st) {
              if (!solveTimesByTopicId.has(topicId)) {
                solveTimesByTopicId.set(topicId, []);
              }
              solveTimesByTopicId.get(topicId)!.push(st);
            }
          }
        } else {
          metrics.errorCount += 1;
        }
      }
    }

    // Compute average solve times
    for (const [topicId, times] of solveTimesByTopicId.entries()) {
      const metrics = rawMetricsByTopicId.get(topicId);
      if (metrics && times.length > 0) {
        metrics.avgSolveTimeSeconds = times.reduce((a, b) => a + b, 0) / times.length;
      }
    }

    // 5. Calculate mastery for each topic
    const calculatedMasteries: CalculatedTopicMastery[] = [];
    const now = new Date();

    for (const topic of topics) {
      const raw = rawMetricsByTopicId.get(topic.id)!;
      const calculated = calculateTopicMastery(raw, now);
      calculatedMasteries.push(calculated);
    }

    // Sort by mastery score desc
    calculatedMasteries.sort((a, b) => b.masteryScore - a.masteryScore);

    // 6. Calculate overall score
    const activeMasteries = calculatedMasteries.filter((m) => m.attemptCount > 0);
    let overallScore = 0;
    if (activeMasteries.length > 0) {
      const total = activeMasteries.reduce((sum, item) => sum + item.masteryScore, 0);
      overallScore = Number((total / activeMasteries.length).toFixed(1));
    }
    const overallLevel = getMasteryTier(overallScore);

    // 7. Graph nodes & edges
    const nodes = calculatedMasteries.map((m) => ({
      id: m.topicSlug,
      name: m.topicName,
      masteryScore: m.masteryScore,
      masteryLevel: m.masteryLevel,
      solvedCount: m.solvedCount,
      attemptCount: m.attemptCount,
      accuracyPercent: m.accuracyPercent,
    }));

    const activeSlugs = new Set(calculatedMasteries.map((m) => m.topicSlug.toLowerCase()));
    const edges = TOPIC_PREREQUISITE_EDGES.filter(
      (e) => activeSlugs.has(e.source.toLowerCase()) && activeSlugs.has(e.target.toLowerCase()),
    );

    // 8. Radar dimensions
    const radarData = buildRadarData(calculatedMasteries);

    // 9. Strongest vs Weakest
    const solvedOnly = calculatedMasteries.filter((m) => m.solvedCount > 0);
    const strongestTopics = solvedOnly.slice(0, 3).map((m) => ({
      slug: m.topicSlug,
      name: m.topicName,
      masteryScore: m.masteryScore,
      masteryLevel: m.masteryLevel,
    }));

    // Weakest: attempted with low score or high error rate
    const candidatesForPractice = calculatedMasteries.filter((m) => m.attemptCount > 0 && m.masteryScore < 70);
    candidatesForPractice.sort((a, b) => a.masteryScore - b.masteryScore);
    const weakestTopics = candidatesForPractice.slice(0, 3).map((m) => ({
      slug: m.topicSlug,
      name: m.topicName,
      masteryScore: m.masteryScore,
      masteryLevel: m.masteryLevel,
      errorCount: m.errorCount,
    }));

    // 10. Persist/update user topic masteries in database asynchronously
    this.persistMasterySnapshot(userId, overallScore, calculatedMasteries, nodes, edges, radarData).catch(() => {});

    return {
      version: SKILL_GRAPH_ALGORITHM_VERSION,
      overallMastery: {
        score: overallScore,
        level: overallLevel,
        evaluatedTopicsCount: calculatedMasteries.length,
        activeTopicsCount: activeMasteries.length,
      },
      strongestTopics,
      weakestTopics,
      radarData,
      graph: {
        nodes,
        edges,
      },
      topicMasteries: calculatedMasteries,
    };
  }

  async refreshUserSkillGraph(userId: string) {
    return this.getUserSkillGraph(userId);
  }

  async getTopicDetail(userId: string, topicSlug: string) {
    const topic = await this.prisma.topic.findUnique({
      where: { slug: topicSlug },
      include: {
        problemVersionLinks: {
          include: {
            problemVersion: {
              include: {
                problem: true,
              },
            },
          },
        },
      },
    });

    if (!topic) {
      throw new NotFoundException(`Topic “${topicSlug}” was not found.`);
    }

    const fullGraph = await this.getUserSkillGraph(userId);
    const topicMastery = fullGraph.topicMasteries.find((m) => m.topicSlug.toLowerCase() === topicSlug.toLowerCase());

    return {
      topic: {
        id: topic.id,
        slug: topic.slug,
        name: topic.name,
        description: topic.description,
      },
      mastery: topicMastery ?? null,
      relatedEdges: TOPIC_PREREQUISITE_EDGES.filter(
        (e) => e.source.toLowerCase() === topicSlug.toLowerCase() || e.target.toLowerCase() === topicSlug.toLowerCase(),
      ),
    };
  }

  private async persistMasterySnapshot(
    userId: string,
    overallScore: number,
    calculatedMasteries: CalculatedTopicMastery[],
    nodes: unknown[],
    edges: unknown[],
    radarData: unknown[],
  ) {
    try {
      // Upsert individual topic masteries
      for (const m of calculatedMasteries) {
        await this.prisma.userTopicMastery.upsert({
          where: {
            userId_topicId: {
              userId,
              topicId: m.topicId,
            },
          },
          update: {
            topicSlug: m.topicSlug,
            topicName: m.topicName,
            masteryScore: m.masteryScore,
            masteryLevel: m.masteryLevel,
            solvedCount: m.solvedCount,
            attemptCount: m.attemptCount,
            errorCount: m.errorCount,
            hintCount: m.hintCount,
            retryCount: Math.max(0, m.attemptCount - m.solvedCount),
            avgSolveTimeSeconds: m.avgSolveTimeSeconds,
            lastActivityAt: m.lastActivityAt ? new Date(m.lastActivityAt) : null,
            decayFactor: m.recencyFactor,
            metricsJson: JSON.stringify({
              difficulty: m.difficultyBreakdown,
              errors: m.errorBreakdown,
            }),
          },
          create: {
            userId,
            topicId: m.topicId,
            topicSlug: m.topicSlug,
            topicName: m.topicName,
            masteryScore: m.masteryScore,
            masteryLevel: m.masteryLevel,
            solvedCount: m.solvedCount,
            attemptCount: m.attemptCount,
            errorCount: m.errorCount,
            hintCount: m.hintCount,
            retryCount: Math.max(0, m.attemptCount - m.solvedCount),
            avgSolveTimeSeconds: m.avgSolveTimeSeconds,
            lastActivityAt: m.lastActivityAt ? new Date(m.lastActivityAt) : null,
            decayFactor: m.recencyFactor,
            metricsJson: JSON.stringify({
              difficulty: m.difficultyBreakdown,
              errors: m.errorBreakdown,
            }),
          },
        });
      }

      // Record snapshot
      await this.prisma.userSkillGraphSnapshot.create({
        data: {
          userId,
          overallScore,
          nodesCount: nodes.length,
          edgesCount: edges.length,
          radarDataJson: JSON.stringify(radarData),
          graphDataJson: JSON.stringify({ nodes, edges }),
        },
      });
    } catch {
      // Fire-and-forget background cache
    }
  }
}
