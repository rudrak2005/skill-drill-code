import { Injectable, NotFoundException } from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import {
  compareQueryResults,
  DEFAULT_SQL_CHALLENGES,
  executeSandboxedQuery,
  getTableSamples,
  SQL_WORKSPACE_VERSION,
  type SqlTableMetadata,
} from "./sql-workspace.utils.js";

@Injectable()
export class SqlWorkspaceService {
  private readonly prisma = getPrismaClient();

  async ensureSeeded() {
    const existingCount = await this.prisma.sqlChallenge.count();
    if (existingCount > 0) return;

    for (const item of DEFAULT_SQL_CHALLENGES) {
      await this.prisma.sqlChallenge.upsert({
        where: { slug: item.slug },
        create: {
          slug: item.slug,
          title: item.title,
          difficulty: item.difficulty,
          topic: item.topic,
          description: item.description,
          schemaSql: item.schemaSql,
          seedSql: item.seedSql,
          solutionSql: item.solutionSql,
          orderSensitive: item.orderSensitive,
          performanceHint: item.performanceHint,
          expectedTablesJson: item.expectedTablesJson as any,
          isPublished: true,
        },
        update: {},
      });
    }
  }

  async listChallenges(userId: string) {
    await this.ensureSeeded();

    const challenges = await this.prisma.sqlChallenge.findMany({
      where: { isPublished: true },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        slug: true,
        title: true,
        difficulty: true,
        topic: true,
        description: true,
        orderSensitive: true,
      },
    });

    const acceptedSubmissions = await this.prisma.sqlSubmission.findMany({
      where: {
        userId,
        verdict: "ACCEPTED",
      },
      select: {
        challengeId: true,
      },
    });

    const solvedSet = new Set(acceptedSubmissions.map((s) => s.challengeId));

    return {
      version: SQL_WORKSPACE_VERSION,
      challenges: challenges.map((c) => ({
        ...c,
        solved: solvedSet.has(c.id),
      })),
    };
  }

  async getChallengeBySlug(slug: string, userId: string) {
    await this.ensureSeeded();

    const challenge = await this.prisma.sqlChallenge.findUnique({
      where: { slug },
    });

    if (!challenge || !challenge.isPublished) {
      throw new NotFoundException(`SQL challenge "${slug}" not found.`);
    }

    const tables = (challenge.expectedTablesJson as unknown as SqlTableMetadata[]) || [];
    const tableNames = tables.map((t) => t.name);
    const tableSamples = getTableSamples(challenge.schemaSql, challenge.seedSql, tableNames, 5);

    const recentSubmissions = await this.prisma.sqlSubmission.findMany({
      where: {
        userId,
        challengeId: challenge.id,
      },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        verdict: true,
        executionTimeMs: true,
        rowCount: true,
        performanceRating: true,
        querySql: true,
        errorMessage: true,
        createdAt: true,
      },
    });

    const solved = recentSubmissions.some((s) => s.verdict === "ACCEPTED");

    return {
      version: SQL_WORKSPACE_VERSION,
      challenge: {
        id: challenge.id,
        slug: challenge.slug,
        title: challenge.title,
        difficulty: challenge.difficulty,
        topic: challenge.topic,
        description: challenge.description,
        orderSensitive: challenge.orderSensitive,
        performanceHint: challenge.performanceHint,
        tables: tables.map((t) => ({
          ...t,
          sampleRows: tableSamples[t.name] || [],
        })),
        solved,
      },
      recentSubmissions,
    };
  }

  async runQuery(userId: string, slug: string, querySql: string) {
    await this.ensureSeeded();

    const challenge = await this.prisma.sqlChallenge.findUnique({
      where: { slug },
    });

    if (!challenge || !challenge.isPublished) {
      throw new NotFoundException(`SQL challenge "${slug}" not found.`);
    }

    const result = executeSandboxedQuery(challenge.schemaSql, challenge.seedSql, querySql);

    return {
      mode: "RUN",
      challengeSlug: challenge.slug,
      ...result,
    };
  }

  async submitQuery(userId: string, slug: string, querySql: string) {
    await this.ensureSeeded();

    const challenge = await this.prisma.sqlChallenge.findUnique({
      where: { slug },
    });

    if (!challenge || !challenge.isPublished) {
      throw new NotFoundException(`SQL challenge "${slug}" not found.`);
    }

    // 1. Execute user query in isolated sandbox
    const userResult = executeSandboxedQuery(challenge.schemaSql, challenge.seedSql, querySql);

    if (!userResult.success) {
      const verdict = userResult.errorMessage?.includes("restricted keyword")
        ? "SECURITY_BLOCKED"
        : "RUNTIME_ERROR";

      const submission = await this.prisma.sqlSubmission.create({
        data: {
          userId,
          challengeId: challenge.id,
          querySql,
          verdict,
          executionTimeMs: 0,
          rowCount: 0,
          queryPlanJson: userResult.performance.queryPlan as any,
          performanceRating: userResult.performance.rating,
          errorMessage: userResult.errorMessage,
        },
      });

      return {
        mode: "SUBMIT",
        verdict,
        validationMessage: userResult.errorMessage,
        submissionId: submission.id,
        ...userResult,
      };
    }

    // 2. Execute reference solution in isolated sandbox
    const expectedResult = executeSandboxedQuery(
      challenge.schemaSql,
      challenge.seedSql,
      challenge.solutionSql,
    );

    const comparison = compareQueryResults(
      userResult.columns,
      userResult.rows,
      expectedResult.columns,
      expectedResult.rows,
      challenge.orderSensitive,
    );

    const verdict = comparison.matched ? "ACCEPTED" : "WRONG_ANSWER";

    const submission = await this.prisma.sqlSubmission.create({
      data: {
        userId,
        challengeId: challenge.id,
        querySql,
        verdict,
        executionTimeMs: userResult.performance.executionTimeMs,
        rowCount: userResult.rowCount,
        queryPlanJson: userResult.performance.queryPlan as any,
        performanceRating: userResult.performance.rating,
        errorMessage: comparison.matched ? null : comparison.reason,
      },
    });

    return {
      mode: "SUBMIT",
      verdict,
      validationMessage: comparison.matched
        ? "Output matches expected result set."
        : comparison.reason,
      expectedColumns: expectedResult.columns,
      expectedPreviewRows: expectedResult.rows.slice(0, 10),
      submissionId: submission.id,
      ...userResult,
    };
  }
}
