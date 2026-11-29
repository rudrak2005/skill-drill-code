import { Injectable, Inject, NotFoundException } from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import { SkillsService } from "../skills/skills.service.js";
import { RecommendationsService } from "../recommendations/recommendations.service.js";
import {
  buildDailyPlan,
  calculateReadinessIndex,
  evaluateCurriculumStages,
  ROADMAP_ENGINE_VERSION,
  type DailyPlan,
  type DailyRoadmapTask,
  type ReadinessBreakdown,
  type RoadmapStage,
  type RoadmapTargetInput,
} from "./roadmap.utils.js";

@Injectable()
export class RoadmapService {
  private readonly prisma = getPrismaClient();

  constructor(
    @Inject(SkillsService)
    private readonly skillsService: SkillsService,
    @Inject(RecommendationsService)
    private readonly recommendationsService: RecommendationsService,
  ) {}

  async getUserRoadmap(userId: string) {
    // 1. Fetch existing roadmap or default targets
    let roadmapRecord = await this.prisma.userRoadmap.findUnique({
      where: { userId },
    });

    const targetRole = roadmapRecord?.targetRole ?? "Full Stack / SDE";
    const targetCompanyTier = roadmapRecord?.targetCompanyTier ?? "tier-1";
    const targetDailyMinutes = roadmapRecord?.targetDailyMinutes ?? 45;
    const targetCompletionDate = roadmapRecord?.targetCompletionDate ?? null;

    // 2. Fetch User Skill Graph (Day 46) for real-time mastery scores
    const skillGraph = await this.skillsService.getUserSkillGraph(userId);
    const topicMasteries = (skillGraph.topicMasteries || []).map((t) => ({
      topicSlug: t.topicSlug,
      masteryScore: t.masteryScore,
    }));

    // 3. Count solved problems for user
    const solvedSubmissionsCount = await this.prisma.problemSubmission.count({
      where: {
        userId,
        verdict: "ACCEPTED",
      },
    });

    // 4. Calculate Interview Readiness Score
    const readiness: ReadinessBreakdown = calculateReadinessIndex(
      topicMasteries,
      targetCompanyTier,
      solvedSubmissionsCount,
    );

    // 5. Evaluate Multi-Stage Curriculum Progress
    const { stages, currentStageIndex } = evaluateCurriculumStages(topicMasteries);

    // 6. Fetch Next-Best Recommendations (Day 47) for Daily Plan
    const recommendationsData = await this.recommendationsService.getUserRecommendations(userId, { limit: 5 });

    // 7. Build or Preserve Daily Plan
    const todayStr = new Date().toISOString().slice(0, 10);
    const existingDaily = roadmapRecord?.dailyPlanJson as unknown as DailyPlan | null;
    const preserveTasks = existingDaily?.date === todayStr ? existingDaily.tasks : undefined;

    const dailyPlan = buildDailyPlan(
      targetDailyMinutes,
      (recommendationsData.recommendations || []).map((r) => ({
        problem: {
          id: r.problemId,
          title: r.problemTitle,
          slug: r.problemSlug,
          difficulty: r.difficulty,
        },
        strategy: r.strategy,
        targetTopic: r.targetTopicSlug || r.targetTopicName || null,
        reason: r.reason,
      })),
      todayStr,
      preserveTasks,
    );

    // 8. Upsert in DB
    const updatedRoadmap = await this.prisma.userRoadmap.upsert({
      where: { userId },
      create: {
        userId,
        targetRole,
        targetCompanyTier,
        targetDailyMinutes,
        targetCompletionDate,
        readinessScore: readiness.overallReadinessScore,
        currentStageIndex,
        stagesJson: stages as any,
        dailyPlanJson: dailyPlan as any,
        lastGeneratedAt: new Date(),
      },
      update: {
        readinessScore: readiness.overallReadinessScore,
        currentStageIndex,
        stagesJson: stages as any,
        dailyPlanJson: dailyPlan as any,
        lastGeneratedAt: new Date(),
      },
    });

    return {
      version: ROADMAP_ENGINE_VERSION,
      targetRole: updatedRoadmap.targetRole,
      targetCompanyTier: updatedRoadmap.targetCompanyTier,
      targetDailyMinutes: updatedRoadmap.targetDailyMinutes,
      targetCompletionDate: updatedRoadmap.targetCompletionDate,
      readiness,
      currentStageIndex,
      currentStage: stages[currentStageIndex] || stages[0],
      stages,
      dailyPlan,
      lastGeneratedAt: updatedRoadmap.lastGeneratedAt,
    };
  }

  async updateTarget(userId: string, input: RoadmapTargetInput) {
    // Upsert target options
    await this.prisma.userRoadmap.upsert({
      where: { userId },
      create: {
        userId,
        targetRole: input.targetRole || "Full Stack / SDE",
        targetCompanyTier: input.targetCompanyTier || "tier-1",
        targetDailyMinutes: input.targetDailyMinutes || 45,
        targetCompletionDate: input.targetCompletionDate ? new Date(input.targetCompletionDate) : null,
        stagesJson: [],
        dailyPlanJson: {},
      },
      update: {
        ...(input.targetRole ? { targetRole: input.targetRole } : {}),
        ...(input.targetCompanyTier ? { targetCompanyTier: input.targetCompanyTier } : {}),
        ...(input.targetDailyMinutes ? { targetDailyMinutes: input.targetDailyMinutes } : {}),
        ...(input.targetCompletionDate !== undefined
          ? { targetCompletionDate: input.targetCompletionDate ? new Date(input.targetCompletionDate) : null }
          : {}),
      },
    });

    // Re-generate and return full fresh roadmap
    return this.getUserRoadmap(userId);
  }

  async toggleDailyTask(userId: string, taskId: string) {
    const roadmap = await this.prisma.userRoadmap.findUnique({
      where: { userId },
    });

    if (!roadmap) {
      throw new NotFoundException("Roadmap not found for user.");
    }

    const dailyPlan = roadmap.dailyPlanJson as unknown as DailyPlan;
    if (!dailyPlan || !Array.isArray(dailyPlan.tasks)) {
      throw new NotFoundException("No active daily tasks found.");
    }

    let found = false;
    for (const task of dailyPlan.tasks) {
      if (task.id === taskId) {
        task.completed = !task.completed;
        found = true;
        break;
      }
    }

    if (!found) {
      throw new NotFoundException(`Task with ID ${taskId} not found in daily plan.`);
    }

    // Recalculate completed minutes
    dailyPlan.completedMinutes = dailyPlan.tasks
      .filter((t) => t.completed)
      .reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);

    await this.prisma.userRoadmap.update({
      where: { userId },
      data: {
        dailyPlanJson: dailyPlan as any,
      },
    });

    return {
      success: true,
      dailyPlan,
    };
  }
}
