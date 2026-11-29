import { Inject, Injectable } from "@nestjs/common";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { getPrismaClient } from "@algoarenaai/database";
import {
  HARDENING_VERSION,
  PRODUCT_LOOP_STAGES,
  buildHardeningChecks,
  evaluateReleaseGates,
} from "./hardening.utils.js";

@Injectable()
export class HardeningService {
  private readonly prisma = getPrismaClient();

  private async collectRuntimeMetrics() {
    const start = Date.now();
    let dbConnected = false;
    let migrationsCount = 0;

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      dbConnected = true;
      const rows = (await this.prisma.$queryRaw`
        SELECT COUNT(*)::int AS count FROM "_prisma_migrations"
      `) as Array<{ count: number }>;
      migrationsCount = Number(rows?.[0]?.count ?? 0);
    } catch {
      dbConnected = false;
    }

    const dbLatencyMs = Date.now() - start;
    const memoryRssMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
    const uptimeSec = Math.round(process.uptime());
    const lockfilePresent =
      existsSync(resolve(process.cwd(), "pnpm-lock.yaml")) ||
      existsSync(resolve(process.cwd(), "../../pnpm-lock.yaml"));

    const evaluation = buildHardeningChecks({
      dbConnected,
      dbLatencyMs,
      migrationsCount,
      hasDatabaseUrl: Boolean(process.env.DATABASE_URL),
      hasSessionSecret: Boolean(
        process.env.AUTH_SESSION_SECRET ||
          process.env.JWT_SECRET ||
          process.env.SESSION_SECRET ||
          process.env.NODE_ENV !== "production",
      ),
      hasAiApiKey: Boolean(process.env.AI_API_KEY),
      nodeVersion: process.version,
      memoryRssMb,
      uptimeSec,
      lockfilePresent,
    });

    return {
      version: HARDENING_VERSION,
      metrics: {
        dbConnected,
        dbLatencyMs,
        migrationsCount,
        memoryRssMb,
        uptimeSec,
        nodeVersion: process.version,
      },
      evaluation,
    };
  }

  async getOverview(userId: string) {
    const runtime = await this.collectRuntimeMetrics();
    const audits = await this.prisma.productionHardeningAudit.findMany({
      where: { triggeredBy: userId },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    return {
      ...runtime,
      audits,
    };
  }

  async runAudit(userId: string, notes?: string) {
    const runtime = await this.collectRuntimeMetrics();
    const record = await this.prisma.productionHardeningAudit.create({
      data: {
        triggeredBy: userId,
        overallScore: runtime.evaluation.overallScore,
        passedChecks: runtime.evaluation.passedChecks,
        totalChecks: runtime.evaluation.totalChecks,
        checksJson: runtime.evaluation.checks as unknown as object,
        metricsJson: runtime.metrics as unknown as object,
        notes: notes?.trim().slice(0, 400) || "Production readiness audit",
      },
    });

    return {
      ...runtime,
      record,
    };
  }

  async runRestoreTest(userId: string) {
    const startedAt = Date.now();
    let verified = false;

    try {
      await this.prisma.$transaction(async (tx) => {
        const probe = await tx.productionHardeningAudit.create({
          data: {
            triggeredBy: userId,
            overallScore: 100,
            passedChecks: 1,
            totalChecks: 1,
            checksJson: [{ id: "restore-probe", status: "pass" }] as unknown as object,
            metricsJson: { mode: "transactional-restore-test" } as unknown as object,
            notes: "Temporary restore-test probe",
          },
        });
        const fetched = await tx.productionHardeningAudit.findUnique({
          where: { id: probe.id },
        });
        if (!fetched) {
          throw new Error("Restore probe read-back failed.");
        }
        await tx.productionHardeningAudit.delete({
          where: { id: probe.id },
        });
        verified = true;
      });
    } catch {
      verified = false;
    }

    return {
      verified,
      latencyMs: Date.now() - startedAt,
      checkedAt: new Date().toISOString(),
    };
  }

  async getReleaseSummary(userId: string) {
    const runtime = await this.collectRuntimeMetrics();
    const lockfilePresent =
      existsSync(resolve(process.cwd(), "pnpm-lock.yaml")) ||
      existsSync(resolve(process.cwd(), "../../pnpm-lock.yaml"));

    const releaseGates = evaluateReleaseGates({
      dbConnected: runtime.metrics.dbConnected,
      migrationsCount: runtime.metrics.migrationsCount,
      hardeningScore: runtime.evaluation.overallScore,
      hasLockfile: lockfilePresent,
    });

    const [usersCount, problemsCount, submissionsCount, signOffs] =
      await Promise.all([
        this.prisma.user.count().catch(() => 0),
        this.prisma.problem.count().catch(() => 0),
        this.prisma.problemSubmission.count().catch(() => 0),
        this.prisma.productionHardeningAudit.findMany({
          where: { triggeredBy: userId },
          orderBy: { createdAt: "desc" },
          take: 5,
        }),
      ]);

    return {
      version: HARDENING_VERSION,
      metrics: runtime.metrics,
      hardeningScore: runtime.evaluation.overallScore,
      releaseGates,
      productLoopStages: PRODUCT_LOOP_STAGES,
      catalogCounts: {
        usersCount,
        problemsCount,
        submissionsCount,
      },
      signOffs,
    };
  }

  async signOffRelease(userId: string, notes?: string) {
    const summary = await this.getReleaseSummary(userId);
    const record = await this.prisma.productionHardeningAudit.create({
      data: {
        triggeredBy: userId,
        overallScore: summary.hardeningScore,
        passedChecks: summary.releaseGates.gates.filter((g) => g.passed).length,
        totalChecks: summary.releaseGates.gates.length,
        checksJson: summary.releaseGates.gates as unknown as object,
        metricsJson: {
          releaseVersion: summary.releaseGates.releaseVersion,
          stagesCount: summary.productLoopStages.length,
          ...summary.metrics,
        } as unknown as object,
        notes:
          notes?.trim().slice(0, 400) ||
          "Day 90 v1.0.0 Final Integration + Release Sign-Off",
      },
    });

    return {
      record,
      releaseGates: summary.releaseGates,
    };
  }
}
