import { Injectable } from "@nestjs/common";

import { getPrismaClient } from "@algoarenaai/database";

const HISTORY_LIMIT = 20;

@Injectable()
export class GamificationService {
  private readonly prisma = getPrismaClient();

  async getMySummary(userId: string) {
    const [account, solvedRewards, xpRows, ratingRows] = await Promise.all([
      this.prisma.userGamification.findUnique({
        where: { userId },
        select: { totalXp: true, rating: true, updatedAt: true },
      }),
      this.prisma.xpEvent.count({ where: { userId } }),
      this.prisma.xpEvent.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: HISTORY_LIMIT,
        select: {
          id: true,
          amount: true,
          reason: true,
          createdAt: true,
          problem: {
            select: {
              slug: true,
              publishedVersion: { select: { title: true } },
            },
          },
        },
      }),
      this.prisma.ratingEvent.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: HISTORY_LIMIT,
        select: {
          id: true,
          ratingBefore: true,
          ratingAfter: true,
          delta: true,
          reason: true,
          createdAt: true,
          problem: {
            select: {
              slug: true,
              publishedVersion: { select: { title: true } },
            },
          },
        },
      }),
    ]);

    const totalXp = account?.totalXp ?? 0;
    const level = Math.floor(totalXp / 500) + 1;

    return {
      summary: {
        totalXp,
        rating: account?.rating ?? 1200,
        level,
        xpIntoLevel: totalXp % 500,
        xpToNextLevel: 500 - (totalXp % 500),
        rewardedProblems: solvedRewards,
      },
      xpHistory: xpRows.map((event) => ({
        id: event.id,
        amount: event.amount,
        reason: event.reason,
        createdAt: event.createdAt,
        problemSlug: event.problem.slug,
        problemTitle: event.problem.publishedVersion?.title ?? event.problem.slug,
      })),
      ratingHistory: ratingRows.map((event) => ({
        id: event.id,
        ratingBefore: event.ratingBefore,
        ratingAfter: event.ratingAfter,
        delta: event.delta,
        reason: event.reason,
        createdAt: event.createdAt,
        problemSlug: event.problem.slug,
        problemTitle: event.problem.publishedVersion?.title ?? event.problem.slug,
      })),
    };
  }
}
