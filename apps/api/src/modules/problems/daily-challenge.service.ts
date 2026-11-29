import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { getPrismaClient } from "@algoarenaai/database";

const PUBLIC_PROBLEM_FILTER = {
  status: "PUBLISHED" as const,
  visibility: "PUBLIC" as const,
  publishedVersionId: { not: null },
};

const DAY_MS = 24 * 60 * 60 * 1000;
const DIFFICULTIES = [
  "ROOKIE",
  "CORE",
  "ELITE",
  "APEX",
  "QUANTUM",
  "MINDBEND",
] as const;

type Difficulty = (typeof DIFFICULTIES)[number];

type ChallengeRecord = {
  id: string;
  challengeDate: Date;
  problemId: string;
  problemVersionId: string;
};

export interface DailyChallengeHistoryQuery {
  page?: string;
  limit?: string;
}

@Injectable()
export class DailyChallengeService {
  private readonly prisma = getPrismaClient();

  async getToday(userId: string) {
    const today = this.utcDay(new Date());
    const challenge = await this.getOrCreateChallenge(today);

    await this.syncCompletionsForChallenges(userId, [challenge]);

    const [detail, completion, streak] = await Promise.all([
      this.prisma.dailyChallenge.findUnique({
        where: { challengeDate: today },
        select: {
          id: true,
          challengeDate: true,
          difficulty: true,
          topicSlug: true,
          topicName: true,
          problem: {
            select: {
              slug: true,
            },
          },
          problemVersion: {
            select: {
              title: true,
              statement: true,
              topics: {
                select: {
                  topic: {
                    select: {
                      slug: true,
                      name: true,
                    },
                  },
                },
              },
            },
          },
        },
      }),
      this.prisma.dailyChallengeCompletion.findUnique({
        where: {
          dailyChallengeId_userId: {
            dailyChallengeId: challenge.id,
            userId,
          },
        },
        select: { completedAt: true },
      }),
      this.refreshStreak(userId),
    ]);

    if (!detail) {
      throw new NotFoundException("Today's challenge is not available.");
    }

    return {
      date: this.dateKey(detail.challengeDate),
      challenge: {
        slug: detail.problem.slug,
        title: detail.problemVersion.title,
        difficulty: detail.difficulty,
        statement: detail.problemVersion.statement,
        topicSlug: detail.topicSlug,
        topicName: detail.topicName,
        topics: detail.problemVersion.topics.map((item) => item.topic),
      },
      completed: completion !== null,
      completedAt: completion?.completedAt ?? null,
      streak,
    };
  }

  async getHistory(userId: string, query: DailyChallengeHistoryQuery) {
    const { page, limit } = this.parsePagination(query);
    const [total, challenges] = await Promise.all([
      this.prisma.dailyChallenge.count(),
      this.prisma.dailyChallenge.findMany({
        orderBy: { challengeDate: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          challengeDate: true,
          problemId: true,
          problemVersionId: true,
          difficulty: true,
          topicSlug: true,
          topicName: true,
          problem: {
            select: { slug: true },
          },
          problemVersion: {
            select: { title: true },
          },
        },
      }),
    ]);

    await this.syncCompletionsForChallenges(userId, challenges);

    const [completionRows, streak] = await Promise.all([
      challenges.length === 0
        ? Promise.resolve([] as Array<{
            dailyChallengeId: string;
            completedAt: Date;
          }>)
        : this.prisma.dailyChallengeCompletion.findMany({
            where: {
              userId,
              dailyChallengeId: {
                in: challenges.map((challenge) => challenge.id),
              },
            },
            select: {
              dailyChallengeId: true,
              completedAt: true,
            },
          }),
      this.refreshStreak(userId),
    ]);

    const completionByChallenge = new Map(
      completionRows.map((row) => [row.dailyChallengeId, row.completedAt]),
    );

    return {
      data: challenges.map((challenge) => {
        const completedAt = completionByChallenge.get(challenge.id) ?? null;

        return {
          date: this.dateKey(challenge.challengeDate),
          completed: completedAt !== null,
          completedAt,
          problem: {
            slug: challenge.problem.slug,
            title: challenge.problemVersion.title,
            difficulty: challenge.difficulty,
            topicSlug: challenge.topicSlug,
            topicName: challenge.topicName,
          },
        };
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      streak,
    };
  }

  private async getOrCreateChallenge(challengeDate: Date): Promise<ChallengeRecord> {
    const existing = await this.prisma.dailyChallenge.findUnique({
      where: { challengeDate },
      select: {
        id: true,
        challengeDate: true,
        problemId: true,
        problemVersionId: true,
      },
    });

    if (existing) return existing;

    const recentChallenges = await this.prisma.dailyChallenge.findMany({
      where: {
        challengeDate: {
          gte: this.addDays(challengeDate, -30),
          lt: challengeDate,
        },
      },
      orderBy: { challengeDate: "desc" },
      select: {
        problemId: true,
        difficulty: true,
        topicSlug: true,
      },
    });

    const candidates = await this.prisma.problem.findMany({
      where: PUBLIC_PROBLEM_FILTER,
      orderBy: { id: "asc" },
      select: {
        id: true,
        publishedVersion: {
          select: {
            id: true,
            title: true,
            difficulty: true,
            topics: {
              select: {
                topic: {
                  select: {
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

    const eligible = candidates.flatMap((problem) =>
      problem.publishedVersion
        ? [{
            id: problem.id,
            version: problem.publishedVersion,
            topics: problem.publishedVersion.topics.map((item) => item.topic),
          }]
        : [],
    );

    if (eligible.length === 0) {
      throw new NotFoundException(
        "No published public problems are available for the Daily Challenge yet.",
      );
    }

    const difficultyUse = new Map<string, number>();
    const topicUse = new Map<string, number>();
    for (const recent of recentChallenges) {
      difficultyUse.set(
        recent.difficulty,
        (difficultyUse.get(recent.difficulty) ?? 0) + 1,
      );
      if (recent.topicSlug) {
        topicUse.set(recent.topicSlug, (topicUse.get(recent.topicSlug) ?? 0) + 1);
      }
    }

    const recentlyUsedProblems = new Set(
      recentChallenges.slice(0, 14).map((challenge) => challenge.problemId),
    );
    const cooledDown = eligible.filter((problem) => !recentlyUsedProblems.has(problem.id));
    const allocationPool = cooledDown.length > 0 ? cooledDown : eligible;

    const candidatesWithTopic = allocationPool.map((problem) => {
      const topics = [...problem.topics].sort((left, right) => {
        const countDifference =
          (topicUse.get(left.slug) ?? 0) - (topicUse.get(right.slug) ?? 0);
        return countDifference || left.slug.localeCompare(right.slug);
      });
      const topic = topics[0] ?? null;
      return { ...problem, topic };
    });

    candidatesWithTopic.sort((left, right) => {
      const difficultyDifference =
        (difficultyUse.get(left.version.difficulty) ?? 0) -
        (difficultyUse.get(right.version.difficulty) ?? 0);
      if (difficultyDifference !== 0) return difficultyDifference;

      const leftTopicCount = left.topic
        ? topicUse.get(left.topic.slug) ?? 0
        : (topicUse.size > 0 ? Math.max(...topicUse.values()) : 0);
      const rightTopicCount = right.topic
        ? topicUse.get(right.topic.slug) ?? 0
        : (topicUse.size > 0 ? Math.max(...topicUse.values()) : 0);
      if (leftTopicCount !== rightTopicCount) return leftTopicCount - rightTopicCount;

      return this.stableHash(`${this.dateKey(challengeDate)}:${left.id}`) -
        this.stableHash(`${this.dateKey(challengeDate)}:${right.id}`);
    });

    const selected = candidatesWithTopic[0];
    if (!selected || !DIFFICULTIES.includes(selected.version.difficulty as Difficulty)) {
      throw new NotFoundException("Unable to allocate today's challenge.");
    }

    try {
      return await this.prisma.dailyChallenge.create({
        data: {
          challengeDate,
          problemId: selected.id,
          problemVersionId: selected.version.id,
          difficulty: selected.version.difficulty,
          topicSlug: selected.topic?.slug ?? null,
          topicName: selected.topic?.name ?? null,
        },
        select: {
          id: true,
          challengeDate: true,
          problemId: true,
          problemVersionId: true,
        },
      });
    } catch (error) {
      // Multiple requests at midnight may race. The unique date constraint
      // ensures they converge on the same persisted challenge.
      const winner = await this.prisma.dailyChallenge.findUnique({
        where: { challengeDate },
        select: {
          id: true,
          challengeDate: true,
          problemId: true,
          problemVersionId: true,
        },
      });
      if (winner) return winner;
      throw error;
    }
  }

  private async syncCompletionsForChallenges(
    userId: string,
    challenges: Array<ChallengeRecord>,
  ) {
    if (challenges.length === 0) return;

    const startDate = challenges.reduce(
      (earliest, item) => item.challengeDate < earliest ? item.challengeDate : earliest,
      challenges[0].challengeDate,
    );
    const finalDate = challenges.reduce(
      (latest, item) => item.challengeDate > latest ? item.challengeDate : latest,
      challenges[0].challengeDate,
    );
    const problemIds = [...new Set(challenges.map((challenge) => challenge.problemId))];
    const versionIds = [...new Set(challenges.map((challenge) => challenge.problemVersionId))];

    const acceptedSubmissions = await this.prisma.problemSubmission.findMany({
      where: {
        userId,
        verdict: "ACCEPTED",
        problemId: { in: problemIds },
        problemVersionId: { in: versionIds },
        createdAt: {
          gte: startDate,
          lt: this.addDays(finalDate, 1),
        },
      },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        problemId: true,
        problemVersionId: true,
        createdAt: true,
      },
    });

    const submissionByChallengeKey = new Map<string, (typeof acceptedSubmissions)[number]>();
    for (const submission of acceptedSubmissions) {
      const key = this.completionKey(
        submission.problemId,
        submission.problemVersionId,
        this.utcDay(submission.createdAt),
      );
      if (!submissionByChallengeKey.has(key)) {
        submissionByChallengeKey.set(key, submission);
      }
    }

    for (const challenge of challenges) {
      const submission = submissionByChallengeKey.get(
        this.completionKey(
          challenge.problemId,
          challenge.problemVersionId,
          challenge.challengeDate,
        ),
      );
      if (!submission) continue;

      await this.prisma.dailyChallengeCompletion.upsert({
        where: {
          dailyChallengeId_userId: {
            dailyChallengeId: challenge.id,
            userId,
          },
        },
        create: {
          dailyChallengeId: challenge.id,
          userId,
          submissionId: submission.id,
          completedAt: submission.createdAt,
        },
        update: {
          submissionId: submission.id,
          completedAt: submission.createdAt,
        },
      });
    }
  }

  private async refreshStreak(userId: string) {
    const completions = await this.prisma.dailyChallengeCompletion.findMany({
      where: { userId },
      select: {
        dailyChallenge: {
          select: { challengeDate: true },
        },
      },
    });

    const completedDays = [...new Set(
      completions.map((completion) =>
        Math.floor(this.utcDay(completion.dailyChallenge.challengeDate).getTime() / DAY_MS),
      ),
    )].sort((left, right) => left - right);

    let longestStreak = 0;
    let runLength = 0;
    let previousDay: number | null = null;
    for (const day of completedDays) {
      runLength = previousDay !== null && day === previousDay + 1
        ? runLength + 1
        : 1;
      longestStreak = Math.max(longestStreak, runLength);
      previousDay = day;
    }

    const todayNumber = Math.floor(this.utcDay(new Date()).getTime() / DAY_MS);
    const latestDay = completedDays.length > 0
      ? completedDays[completedDays.length - 1]
      : undefined;
    let currentStreak = 0;
    if (latestDay !== undefined && latestDay >= todayNumber - 1) {
      currentStreak = 1;
      let cursor = latestDay;
      for (let index = completedDays.length - 2; index >= 0; index -= 1) {
        if (completedDays[index] === cursor - 1) {
          currentStreak += 1;
          cursor = completedDays[index];
        } else if (completedDays[index] < cursor - 1) {
          break;
        }
      }
    }

    const latestDate = latestDay === undefined ? null : new Date(latestDay * DAY_MS);
    return this.prisma.userDailyChallengeStreak.upsert({
      where: { userId },
      create: {
        userId,
        currentStreak,
        longestStreak,
        lastCompletedDate: latestDate,
      },
      update: {
        currentStreak,
        longestStreak,
        lastCompletedDate: latestDate,
      },
      select: {
        currentStreak: true,
        longestStreak: true,
        lastCompletedDate: true,
      },
    }).then((streak) => ({
      current: streak.currentStreak,
      longest: streak.longestStreak,
      lastCompletedDate: streak.lastCompletedDate
        ? this.dateKey(streak.lastCompletedDate)
        : null,
    }));
  }

  private parsePagination(query: DailyChallengeHistoryQuery) {
    const page = this.parseInteger(query.page, 1, "page");
    const limit = this.parseInteger(query.limit, 14, "limit");

    if (page < 1 || page > 1_000_000) {
      throw new BadRequestException("Invalid page.");
    }
    if (limit < 1 || limit > 50) {
      throw new BadRequestException("Limit must be between 1 and 50.");
    }

    return { page, limit };
  }

  private parseInteger(value: string | undefined, fallback: number, field: string) {
    if (value === undefined) return fallback;
    if (!/^\d+$/.test(value)) {
      throw new BadRequestException(`Invalid ${field}.`);
    }
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed)) {
      throw new BadRequestException(`Invalid ${field}.`);
    }
    return parsed;
  }

  private completionKey(problemId: string, versionId: string, date: Date) {
    return `${problemId}:${versionId}:${this.dateKey(date)}`;
  }

  private dateKey(date: Date) {
    return this.utcDay(date).toISOString().slice(0, 10);
  }

  private utcDay(date: Date) {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  }

  private addDays(date: Date, days: number) {
    return new Date(this.utcDay(date).getTime() + days * DAY_MS);
  }

  private stableHash(value: string) {
    let hash = 2166136261;
    for (let index = 0; index < value.length; index += 1) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }
}
