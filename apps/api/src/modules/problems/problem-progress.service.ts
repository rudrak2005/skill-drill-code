import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { getPrismaClient } from "@algoarenaai/database";

export interface SubmissionHistoryQuery {
  page?: string;
  limit?: string;
}

const PUBLIC_PROBLEM_FILTER = {
  status: "PUBLISHED" as const,
  visibility: "PUBLIC" as const,
  publishedVersionId: { not: null },
};

@Injectable()
export class ProblemProgressService {
  private readonly prisma = getPrismaClient();

  async getSubmissionHistory(
    userId: string,
    slug: string,
    query: SubmissionHistoryQuery,
  ) {
    const normalizedSlug = this.normalizeSlug(slug);
    const { page, limit } = this.parsePagination(query);

    const problem = await this.prisma.problem.findFirst({
      where: {
        ...PUBLIC_PROBLEM_FILTER,
        slug: normalizedSlug,
      },
      select: {
        id: true,
        slug: true,
        publishedVersion: {
          select: {
            title: true,
            difficulty: true,
          },
        },
      },
    });

    if (!problem?.publishedVersion) {
      throw new NotFoundException("Problem not found.");
    }

    const where = {
      userId,
      problemId: problem.id,
    };

    const [total, submissions] = await Promise.all([
      this.prisma.problemSubmission.count({ where }),
      this.prisma.problemSubmission.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          sourceCode: true,
          language: true,
          verdict: true,
          passedTestCases: true,
          totalTestCases: true,
          executionTimeMs: true,
          memoryKb: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      problem: {
        slug: problem.slug,
        title: problem.publishedVersion.title,
        difficulty: problem.publishedVersion.difficulty,
      },
      data: submissions.map((submission) => ({
        submissionId: submission.id,
        sourceCode: submission.sourceCode,
        language: submission.language,
        verdict: submission.verdict,
        passedTestCases: submission.passedTestCases,
        totalTestCases: submission.totalTestCases,
        executionTimeMs: submission.executionTimeMs,
        memoryKb: submission.memoryKb,
        submittedAt: submission.createdAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async startSolveSession(userId: string, slug: string) {
    const normalizedSlug = this.normalizeSlug(slug);
    const problem = await this.prisma.problem.findFirst({
      where: {
        ...PUBLIC_PROBLEM_FILTER,
        slug: normalizedSlug,
      },
      select: { id: true },
    });

    if (!problem) {
      throw new NotFoundException("Problem not found.");
    }

    const session = await this.prisma.problemSolveSession.create({
      data: {
        userId,
        problemId: problem.id,
      },
      select: {
        id: true,
        startedAt: true,
      },
    });

    return {
      sessionId: session.id,
      startedAt: session.startedAt,
    };
  }

  async completeSolveSession(
    userId: string,
    slug: string,
    sessionId: string,
    submissionId: string | undefined,
  ) {
    if (!submissionId || !submissionId.trim()) {
      throw new BadRequestException("An accepted submission ID is required.");
    }

    const normalizedSlug = this.normalizeSlug(slug);
    const problem = await this.prisma.problem.findFirst({
      where: {
        ...PUBLIC_PROBLEM_FILTER,
        slug: normalizedSlug,
      },
      select: { id: true },
    });
    if (!problem) {
      throw new NotFoundException("Problem not found.");
    }

    const session = await this.prisma.problemSolveSession.findFirst({
      where: {
        id: sessionId,
        userId,
        problemId: problem.id,
      },
      select: {
        id: true,
        startedAt: true,
        completedAt: true,
        solveTimeSeconds: true,
        completedBySubmissionId: true,
      },
    });
    if (!session) {
      throw new NotFoundException("Solve session not found.");
    }

    if (session.completedAt && session.solveTimeSeconds !== null) {
      if (session.completedBySubmissionId !== submissionId) {
        throw new BadRequestException("This solve session has already been completed.");
      }
      return {
        sessionId: session.id,
        completedAt: session.completedAt,
        solveTimeSeconds: session.solveTimeSeconds,
        alreadyCompleted: true,
      };
    }

    const submission = await this.prisma.problemSubmission.findFirst({
      where: {
        id: submissionId,
        userId,
        problemId: problem.id,
        verdict: "ACCEPTED",
        createdAt: { gte: session.startedAt },
      },
      select: {
        id: true,
        createdAt: true,
      },
    });
    if (!submission) {
      throw new BadRequestException(
        "Solve time can only be recorded for your Accepted submission created after this session started.",
      );
    }

    const solveTimeSeconds = Math.max(
      1,
      Math.round((submission.createdAt.getTime() - session.startedAt.getTime()) / 1000),
    );
    const updated = await this.prisma.problemSolveSession.update({
      where: { id: session.id },
      data: {
        completedAt: submission.createdAt,
        solveTimeSeconds,
        completedBySubmissionId: submission.id,
      },
      select: {
        id: true,
        completedAt: true,
        solveTimeSeconds: true,
      },
    });

    return {
      sessionId: updated.id,
      completedAt: updated.completedAt,
      solveTimeSeconds: updated.solveTimeSeconds,
      alreadyCompleted: false,
    };
  }
  async getMyProgress(userId: string) {
    const publicProblemRelation = {
      is: PUBLIC_PROBLEM_FILTER,
    };

    const [
      totalSubmissions,
      acceptedAttempts,
      solvedRows,
      recentRows,
    ] = await Promise.all([
      this.prisma.problemSubmission.count({
        where: { userId },
      }),

      this.prisma.problemSubmission.count({
        where: {
          userId,
          verdict: "ACCEPTED",
        },
      }),

      this.prisma.problemSubmission.findMany({
        where: {
          userId,
          verdict: "ACCEPTED",
          problem: publicProblemRelation,
        },
        distinct: ["problemId"],
        select: {
          problemId: true,
        },
      }),

      this.prisma.problemSubmission.findMany({
        where: {
          userId,
          problem: publicProblemRelation,
        },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          language: true,
          verdict: true,
          passedTestCases: true,
          totalTestCases: true,
          executionTimeMs: true,
          memoryKb: true,
          createdAt: true,
          problem: {
            select: {
              slug: true,
              publishedVersion: {
                select: {
                  title: true,
                  difficulty: true,
                },
              },
            },
          },
        },
      }),
    ]);

    const solvedIds = solvedRows.map((row) => row.problemId);

    const solvedProblemRows =
      solvedIds.length > 0
        ? await this.prisma.problem.findMany({
            where: {
              id: { in: solvedIds },
              ...PUBLIC_PROBLEM_FILTER,
            },
            orderBy: { slug: "asc" },
            select: {
              slug: true,
              publishedVersion: {
                select: {
                  title: true,
                  difficulty: true,
                },
              },
            },
          })
        : [];

    const solvedProblems = solvedProblemRows
      .filter((problem) => problem.publishedVersion !== null)
      .map((problem) => ({
        slug: problem.slug,
        title: problem.publishedVersion!.title,
        difficulty: problem.publishedVersion!.difficulty,
      }));

    const [analyticsRows, trackedSolveRows] = await Promise.all([
      this.prisma.problemSubmission.findMany({
        where: {
          userId,
          problem: publicProblemRelation,
        },
        orderBy: { createdAt: "asc" },
        select: {
          problemId: true,
          verdict: true,
          problem: {
            select: {
              slug: true,
              publishedVersion: {
                select: {
                  difficulty: true,
                  topics: {
                    select: {
                      topic: {
                        select: { slug: true, name: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      }),
      this.prisma.problemSolveSession.findMany({
        where: {
          userId,
          completedAt: { not: null },
          solveTimeSeconds: { not: null },
          problem: publicProblemRelation,
        },
        orderBy: [{ completedAt: "asc" }, { startedAt: "asc" }],
        select: {
          problemId: true,
          solveTimeSeconds: true,
          completedAt: true,
          problem: {
            select: {
              publishedVersion: {
                select: {
                  difficulty: true,
                  topics: {
                    select: {
                      topic: {
                        select: { slug: true, name: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    ]);

    type MutableMetric = {
      submissions: number;
      acceptedSubmissions: number;
      attemptedProblemIds: Set<string>;
      solvedProblemIds: Set<string>;
      solveTimesSeconds: number[];
    };
    const createMetric = (): MutableMetric => ({
      submissions: 0,
      acceptedSubmissions: 0,
      attemptedProblemIds: new Set<string>(),
      solvedProblemIds: new Set<string>(),
      solveTimesSeconds: [],
    });
    const difficultyBuckets = new Map<string, MutableMetric>();
    const topicBuckets = new Map<string, MutableMetric & { topicName: string }>();
    const getDifficultyBucket = (difficulty: string) => {
      let bucket = difficultyBuckets.get(difficulty);
      if (!bucket) {
        bucket = createMetric();
        difficultyBuckets.set(difficulty, bucket);
      }
      return bucket;
    };
    const getTopicBucket = (slug: string, name: string) => {
      let bucket = topicBuckets.get(slug);
      if (!bucket) {
        bucket = { ...createMetric(), topicName: name };
        topicBuckets.set(slug, bucket);
      }
      return bucket;
    };
    const attemptedProblemIds = new Set<string>();
    const solvedProblemIds = new Set<string>();

    for (const row of analyticsRows) {
      const version = row.problem.publishedVersion;
      if (!version) continue;
      const accepted = row.verdict === "ACCEPTED";
      attemptedProblemIds.add(row.problemId);
      if (accepted) {
        solvedProblemIds.add(row.problemId);
      }

      const difficultyBucket = getDifficultyBucket(version.difficulty);
      difficultyBucket.submissions += 1;
      difficultyBucket.attemptedProblemIds.add(row.problemId);
      if (accepted) {
        difficultyBucket.acceptedSubmissions += 1;
        difficultyBucket.solvedProblemIds.add(row.problemId);
      }

      for (const relation of version.topics) {
        const topicBucket = getTopicBucket(relation.topic.slug, relation.topic.name);
        topicBucket.submissions += 1;
        topicBucket.attemptedProblemIds.add(row.problemId);
        if (accepted) {
          topicBucket.acceptedSubmissions += 1;
          topicBucket.solvedProblemIds.add(row.problemId);
        }
      }
    }

    const trackedProblemIds = new Set<string>();
    const allSolveTimes: number[] = [];
    for (const row of trackedSolveRows) {
      if (trackedProblemIds.has(row.problemId) || row.solveTimeSeconds === null) continue;
      const version = row.problem.publishedVersion;
      if (!version) continue;
      trackedProblemIds.add(row.problemId);
      allSolveTimes.push(row.solveTimeSeconds);
      getDifficultyBucket(version.difficulty).solveTimesSeconds.push(row.solveTimeSeconds);
      for (const relation of version.topics) {
        getTopicBucket(relation.topic.slug, relation.topic.name).solveTimesSeconds.push(row.solveTimeSeconds);
      }
    }

    const summarizeMetric = (key: string, metric: MutableMetric & { topicName?: string }) => ({
      ...(metric.topicName ? { topicSlug: key, topicName: metric.topicName } : { difficulty: key }),
      attemptedProblems: metric.attemptedProblemIds.size,
      solvedProblems: metric.solvedProblemIds.size,
      submissions: metric.submissions,
      acceptedSubmissions: metric.acceptedSubmissions,
      accuracyPercent: metric.attemptedProblemIds.size === 0
        ? 0
        : Math.round((metric.solvedProblemIds.size / metric.attemptedProblemIds.size) * 100),
      retryAttempts: Math.max(0, metric.submissions - metric.attemptedProblemIds.size),
      averageSolveTimeSeconds: metric.solveTimesSeconds.length === 0
        ? null
        : Math.round(metric.solveTimesSeconds.reduce((sum, value) => sum + value, 0) / metric.solveTimesSeconds.length),
      trackedSolveCount: metric.solveTimesSeconds.length,
    });
    const difficultyOrder = ["ROOKIE", "CORE", "ELITE", "APEX", "QUANTUM", "MINDBEND"];
    const difficultyStatistics = [...difficultyBuckets.entries()]
      .sort(([left], [right]) => difficultyOrder.indexOf(left) - difficultyOrder.indexOf(right))
      .map(([difficulty, metric]) => summarizeMetric(difficulty, metric));
    const topicStatistics = [...topicBuckets.entries()]
      .sort(([, left], [, right]) => left.topicName.localeCompare(right.topicName))
      .map(([slug, metric]) => summarizeMetric(slug, metric));
    const analytics = {
      attemptedProblems: attemptedProblemIds.size,
      solvedProblems: solvedProblemIds.size,
      accuracyPercent: attemptedProblemIds.size === 0
        ? 0
        : Math.round((solvedProblemIds.size / attemptedProblemIds.size) * 100),
      retryAttempts: Math.max(0, analyticsRows.length - attemptedProblemIds.size),
      averageSolveTimeSeconds: allSolveTimes.length === 0
        ? null
        : Math.round(allSolveTimes.reduce((sum, value) => sum + value, 0) / allSolveTimes.length),
      trackedSolveCount: allSolveTimes.length,
      topicStatistics,
      difficultyStatistics,
    };
    const recentSubmissions = recentRows.map((submission) => ({
      submissionId: submission.id,
      problemSlug: submission.problem.slug,
      problemTitle:
        submission.problem.publishedVersion?.title ?? "Problem",
      difficulty:
        submission.problem.publishedVersion?.difficulty ?? null,
      language: submission.language,
      verdict: submission.verdict,
      passedTestCases: submission.passedTestCases,
      totalTestCases: submission.totalTestCases,
      executionTimeMs: submission.executionTimeMs,
      memoryKb: submission.memoryKb,
      submittedAt: submission.createdAt,
    }));

    const solvedSlugSet = new Set(
      solvedProblems.map((problem) => problem.slug),
    );
    const failedSlugSet = new Set<string>();
    for (const row of analyticsRows) {
      if (row.verdict !== "ACCEPTED" && !solvedSlugSet.has(row.problem.slug)) {
        failedSlugSet.add(row.problem.slug);
      }
    }

    return {
      totals: {
        submissions: totalSubmissions,
        acceptedSubmissions: acceptedAttempts,
        solvedProblems: solvedProblems.length,
        acceptanceRatePercent:
          totalSubmissions === 0
            ? 0
            : Math.round(
                (acceptedAttempts / totalSubmissions) * 100,
              ),
      },
      solvedProblems,
      solvedProblemSlugs: solvedProblems.map(
        (problem) => problem.slug,
      ),
      failedProblemSlugs: Array.from(failedSlugSet),
      recentSubmissions,
      analytics,
    };
  }

  private normalizeSlug(slug: string): string {
    const normalized = slug.trim().toLowerCase();

    if (
      normalized.length === 0 ||
      normalized.length > 160 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalized)
    ) {
      throw new NotFoundException("Problem not found.");
    }

    return normalized;
  }

  private parsePagination(query: SubmissionHistoryQuery) {
    const page = this.parseInteger(query.page, 1, "page");
    const limit = this.parseInteger(query.limit, 20, "limit");

    if (page < 1 || page > 1_000_000) {
      throw new BadRequestException("Invalid page.");
    }

    if (limit < 1 || limit > 50) {
      throw new BadRequestException(
        "Limit must be between 1 and 50.",
      );
    }

    return { page, limit };
  }

  private parseInteger(
    value: string | undefined,
    fallback: number,
    field: string,
  ) {
    if (value === undefined) {
      return fallback;
    }

    if (!/^\d+$/.test(value)) {
      throw new BadRequestException(`Invalid ${field}.`);
    }

    const parsed = Number(value);

    if (!Number.isSafeInteger(parsed)) {
      throw new BadRequestException(`Invalid ${field}.`);
    }

    return parsed;
  }
}