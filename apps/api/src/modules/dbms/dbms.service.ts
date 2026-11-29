import { Injectable, NotFoundException } from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import {
  DBMS_LEARNING_VERSION,
  DEFAULT_DBMS_SCENARIOS,
  simulateDbmsScenario,
  type DbmsCategory,
  type DbmsQuestion,
  type SimulationRequestParams,
} from "./dbms.utils.js";

@Injectable()
export class DbmsService {
  private readonly prisma = getPrismaClient();

  async ensureSeeded() {
    const count = await this.prisma.dbmsScenario.count();
    if (count > 0) return;

    for (const item of DEFAULT_DBMS_SCENARIOS) {
      await this.prisma.dbmsScenario.upsert({
        where: { slug: item.slug },
        create: {
          slug: item.slug,
          title: item.title,
          category: item.category,
          difficulty: item.difficulty,
          summary: item.summary,
          conceptNotes: item.conceptNotes,
          scenarioPrompt: item.scenarioPrompt,
          simulationConfigJson: item.simulationConfigJson as any,
          questionsJson: item.questionsJson as any,
          isPublished: true,
        },
        update: {},
      });
    }
  }

  async listScenarios(userId: string, category?: string) {
    await this.ensureSeeded();

    const scenarios = await this.prisma.dbmsScenario.findMany({
      where: {
        isPublished: true,
        ...(category && category !== "ALL" ? { category: category.toUpperCase() } : {}),
      },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        slug: true,
        title: true,
        category: true,
        difficulty: true,
        summary: true,
      },
    });

    const correctAttempts = await this.prisma.dbmsScenarioAttempt.findMany({
      where: {
        userId,
        isCorrect: true,
      },
      select: {
        scenarioId: true,
      },
    });

    const masteredSet = new Set(correctAttempts.map((a) => a.scenarioId));
    const totalPublished = await this.prisma.dbmsScenario.count({ where: { isPublished: true } });

    return {
      version: DBMS_LEARNING_VERSION,
      mastery: {
        masteredCount: masteredSet.size,
        totalCount: totalPublished,
        percent: totalPublished > 0 ? Math.round((masteredSet.size / totalPublished) * 100) : 0,
      },
      scenarios: scenarios.map((s) => ({
        ...s,
        mastered: masteredSet.has(s.id),
      })),
    };
  }

  async getScenarioBySlug(slug: string, userId: string) {
    await this.ensureSeeded();

    const scenario = await this.prisma.dbmsScenario.findUnique({
      where: { slug },
    });

    if (!scenario || !scenario.isPublished) {
      throw new NotFoundException(`DBMS scenario "${slug}" not found.`);
    }

    const attempts = await this.prisma.dbmsScenarioAttempt.findMany({
      where: {
        userId,
        scenarioId: scenario.id,
      },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        selectedOptionId: true,
        isCorrect: true,
        scorePercent: true,
        createdAt: true,
      },
    });

    const config = scenario.simulationConfigJson as Record<string, unknown>;
    const defaultParams = (config?.defaultParams ?? {}) as SimulationRequestParams;
    const initialSimulation = simulateDbmsScenario(
      scenario.category as DbmsCategory,
      defaultParams,
    );

    const question = scenario.questionsJson as unknown as DbmsQuestion;
    const mastered = attempts.some((a) => a.isCorrect);

    return {
      version: DBMS_LEARNING_VERSION,
      scenario: {
        id: scenario.id,
        slug: scenario.slug,
        title: scenario.title,
        category: scenario.category,
        difficulty: scenario.difficulty,
        summary: scenario.summary,
        conceptNotes: scenario.conceptNotes,
        scenarioPrompt: scenario.scenarioPrompt,
        defaultParams,
        question: {
          prompt: question.prompt,
          options: question.options.map((o) => ({
            id: o.id,
            label: o.label,
          })),
        },
        mastered,
      },
      initialSimulation,
      recentAttempts: attempts,
    };
  }

  async runSimulation(slug: string, params: SimulationRequestParams) {
    await this.ensureSeeded();

    const scenario = await this.prisma.dbmsScenario.findUnique({
      where: { slug },
    });

    if (!scenario || !scenario.isPublished) {
      throw new NotFoundException(`DBMS scenario "${slug}" not found.`);
    }

    return simulateDbmsScenario(scenario.category as DbmsCategory, params);
  }

  async submitScenarioAnswer(
    userId: string,
    slug: string,
    selectedOptionId: string,
  ) {
    await this.ensureSeeded();

    const scenario = await this.prisma.dbmsScenario.findUnique({
      where: { slug },
    });

    if (!scenario || !scenario.isPublished) {
      throw new NotFoundException(`DBMS scenario "${slug}" not found.`);
    }

    const question = scenario.questionsJson as unknown as DbmsQuestion;
    const selectedOption = question.options.find((o) => o.id === selectedOptionId);
    if (!selectedOption) {
      throw new NotFoundException(`Option "${selectedOptionId}" not found.`);
    }

    const isCorrect = selectedOptionId === question.correctOptionId;
    const scorePercent = isCorrect ? 100 : 0;

    const attempt = await this.prisma.dbmsScenarioAttempt.create({
      data: {
        userId,
        scenarioId: scenario.id,
        selectedOptionId,
        isCorrect,
        scorePercent,
      },
    });

    return {
      attemptId: attempt.id,
      isCorrect,
      scorePercent,
      selectedOptionId,
      correctOptionId: question.correctOptionId,
      explanation: selectedOption.explanation,
    };
  }
}
