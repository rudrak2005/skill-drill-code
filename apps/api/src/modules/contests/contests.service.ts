import { createHash } from "node:crypto";

import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";

import { getPrismaClient } from "@algoarenaai/database";
import type { CreateExecutionJobBody } from "../problems/execution-jobs.service.js";
import { ExecutionJobsService } from "../problems/execution-jobs.service.js";
import { ContestLeaderboardRedisService } from "./contest-leaderboard-redis.service.js";

export type CreateContestBody = {
  title?: unknown;
  slug?: unknown;
  description?: unknown;
  startsAt?: unknown;
  endsAt?: unknown;
  problemSlugs?: unknown;
};

const PUBLIC_PROBLEM_FILTER = {
  status: "PUBLISHED" as const,
  visibility: "PUBLIC" as const,
  publishedVersionId: { not: null },
};

@Injectable()
export class ContestsService {
  private readonly prisma = getPrismaClient();

  constructor(
    @Inject(ExecutionJobsService)
    private readonly executionJobsService: ExecutionJobsService,
    @Optional()
    @Inject(ContestLeaderboardRedisService)
    private readonly liveLeaderboard?: ContestLeaderboardRedisService,
  ) {}

  async getLiveLeaderboard(slug: string, limit = 100) {
    if (this.liveLeaderboard) {
      const live = await this.liveLeaderboard.getLiveLeaderboard(slug, limit);
      if (live.entries.length > 0) {
        return {
          contest: { slug },
          totalParticipants: live.totalParticipants,
          source: live.source,
          entries: live.entries,
        };
      }
    }

    return this.getLeaderboard(slug);
  }

  async listPublic() {
    const now = new Date();
    const contests = await this.prisma.contest.findMany({
      where: { status: "PUBLISHED" },
      orderBy: [{ startsAt: "asc" }, { title: "asc" }],
      take: 100,
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        startsAt: true,
        endsAt: true,
        _count: { select: { problems: true, registrations: true } },
      },
    });

    return {
      data: contests.map((contest) => ({
        ...contest,
        state: this.getTimeState(contest.startsAt, contest.endsAt, now),
        problemCount: contest._count.problems,
        participantCount: contest._count.registrations,
      })),
    };
  }

  async getPublicBySlug(slug: string) {
    const contest = await this.findPublicContest(slug);
    const now = new Date();
    const problems = await this.prisma.contestProblem.findMany({
      where: { contestId: contest.id },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: {
        id: true,
        points: true,
        sortOrder: true,
        problemId: true,
        problemVersionId: true,
        problem: {
          select: {
            slug: true,
            status: true,
            visibility: true,
            publishedVersionId: true,
          },
        },
        problemVersion: {
          select: { title: true, difficulty: true },
        },
      },
    });

    return {
      contest: {
        id: contest.id,
        slug: contest.slug,
        title: contest.title,
        description: contest.description,
        startsAt: contest.startsAt,
        endsAt: contest.endsAt,
        state: this.getTimeState(contest.startsAt, contest.endsAt, now),
        participantCount: await this.prisma.contestRegistration.count({
          where: { contestId: contest.id },
        }),
        problems: problems
          .filter(
            (item) =>
              item.problem.status === "PUBLISHED" &&
              item.problem.visibility === "PUBLIC" &&
              item.problem.publishedVersionId === item.problemVersionId,
          )
          .map((item) => ({
            slug: item.problem.slug,
            title: item.problemVersion.title,
            difficulty: item.problemVersion.difficulty,
            points: item.points,
            sortOrder: item.sortOrder,
          })),
      },
    };
  }

  async create(body: CreateContestBody) {
    const normalized = this.validateCreateBody(body);
    const requestedSlugs = [...new Set(normalized.problemSlugs)];
    if (requestedSlugs.length !== normalized.problemSlugs.length) {
      throw new BadRequestException("Problem slugs must not contain duplicates.");
    }

    const problems = await this.prisma.problem.findMany({
      where: {
        ...PUBLIC_PROBLEM_FILTER,
        slug: { in: requestedSlugs },
      },
      select: {
        id: true,
        slug: true,
        publishedVersionId: true,
        publishedVersion: { select: { id: true } },
      },
    });

    if (problems.length !== requestedSlugs.length) {
      throw new BadRequestException(
        "Every contest problem must be a published public problem.",
      );
    }

    const bySlug = new Map(problems.map((problem) => [problem.slug, problem]));
    const orderedProblems = requestedSlugs.map((problemSlug) => bySlug.get(problemSlug)!);

    try {
      const created = await this.prisma.contest.create({
        data: {
          slug: normalized.slug,
          title: normalized.title,
          description: normalized.description || null,
          startsAt: normalized.startsAt,
          endsAt: normalized.endsAt,
          status: "PUBLISHED",
          problems: {
            create: orderedProblems.map((problem, index) => {
              const versionId = problem.publishedVersionId ?? problem.publishedVersion?.id;
              if (!versionId) {
                throw new BadRequestException(
                  `Problem '${problem.slug}' has no published version.`,
                );
              }
              return {
                problemId: problem.id,
                problemVersionId: versionId,
                points: 100,
                sortOrder: index + 1,
              };
            }),
          },
        },
        select: { id: true, slug: true, title: true },
      });
      return { contest: created };
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException("A contest with this slug already exists.");
      }
      throw error;
    }
  }

  async join(slug: string, userId: string) {
    const contest = await this.findPublicContest(slug);
    if (new Date() >= contest.endsAt) {
      throw new BadRequestException("Registration is closed for this contest.");
    }

    const existing = await this.prisma.contestRegistration.findUnique({
      where: { contestId_userId: { contestId: contest.id, userId } },
      select: { id: true },
    });
    const registration = await this.prisma.contestRegistration.upsert({
      where: { contestId_userId: { contestId: contest.id, userId } },
      create: { contestId: contest.id, userId },
      update: {},
      select: { id: true, registeredAt: true },
    });

    return {
      registered: true,
      alreadyRegistered: Boolean(existing),
      registeredAt: registration.registeredAt,
      contestSlug: contest.slug,
    };
  }

  async getMyState(slug: string, userId: string) {
    const contest = await this.findPublicContest(slug);
    const registration = await this.prisma.contestRegistration.findUnique({
      where: { contestId_userId: { contestId: contest.id, userId } },
      select: { id: true, registeredAt: true },
    });
    const score = registration
      ? await this.getScoreForUser(contest.id, userId)
      : {
          score: 0,
          totalPossible: await this.getTotalPossible(contest.id),
          solvedProblems: 0,
          submissionCount: 0,
          problemScores: [],
        };

    return {
      registered: Boolean(registration),
      registeredAt: registration?.registeredAt ?? null,
      ...score,
    };
  }

  async enqueueContestSubmission(
    slug: string,
    problemSlug: string,
    userId: string,
    body: CreateExecutionJobBody,
    idempotencyKey?: string,
  ) {
    const contest = await this.findPublicContest(slug);
    const now = new Date();
    if (now < contest.startsAt || now >= contest.endsAt) {
      throw new BadRequestException("Contest submissions are accepted only during the contest window.");
    }
    if (body.kind !== "SUBMIT") {
      throw new BadRequestException("Contest jobs must be SUBMIT operations. Use the normal workspace Run action for practice runs.");
    }

    const registration = await this.prisma.contestRegistration.findUnique({
      where: { contestId_userId: { contestId: contest.id, userId } },
      select: { id: true },
    });
    if (!registration) {
      throw new ConflictException("Join this contest before submitting solutions.");
    }

    const contestProblem = await this.prisma.contestProblem.findFirst({
      where: {
        contestId: contest.id,
        problem: {
          is: {
            slug: problemSlug.trim().toLowerCase(),
            ...PUBLIC_PROBLEM_FILTER,
          },
        },
      },
      select: {
        id: true,
        problemVersionId: true,
        problem: { select: { slug: true, publishedVersionId: true } },
      },
    });
    if (!contestProblem || contestProblem.problem.publishedVersionId !== contestProblem.problemVersionId) {
      throw new NotFoundException("This problem is not an active problem in the contest.");
    }

    // Namespace the key so a practice job can never be replayed into a contest score.
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException("Idempotency-Key header is required for contest submissions.");
    }
    const contestKey = `contest:${createHash("sha256").update(`${contest.slug}:${idempotencyKey}`).digest("hex")}`;
    const job = await this.executionJobsService.enqueue(
      contestProblem.problem.slug,
      userId,
      { ...body, kind: "SUBMIT", stdin: "" },
      contestKey,
    );

    await this.prisma.contestSubmission.upsert({
      where: { executionJobId: job.jobId },
      create: {
        contestId: contest.id,
        contestProblemId: contestProblem.id,
        registrationId: registration.id,
        userId,
        executionJobId: job.jobId,
      },
      update: {},
    });

    return { ...job, contestSlug: contest.slug, contestProblemSlug: contestProblem.problem.slug };
  }

  private async getScoreForUser(contestId: string, userId: string) {
    const problems = await this.prisma.contestProblem.findMany({
      where: { contestId },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: {
        id: true,
        points: true,
        problem: { select: { slug: true } },
        problemVersion: { select: { title: true, difficulty: true } },
        submissions: {
          where: { userId },
          orderBy: { createdAt: "asc" },
          select: {
            createdAt: true,
            executionJob: { select: { submissionId: true, status: true } },
          },
        },
      },
    });
    const submissionIds = [...new Set(
      problems.flatMap((problem) => problem.submissions.map((attempt) => attempt.executionJob.submissionId).filter((id): id is string => Boolean(id))),
    )];
    const storedSubmissions = submissionIds.length
      ? await this.prisma.problemSubmission.findMany({
          where: { id: { in: submissionIds }, userId },
          select: { id: true, verdict: true, createdAt: true },
        })
      : [];
    const storedById = new Map(storedSubmissions.map((submission) => [submission.id, submission]));

    const problemScores = problems.map((problem) => {
      const attempts = problem.submissions
        .map((attempt) => ({ attempt, submission: attempt.executionJob.submissionId ? storedById.get(attempt.executionJob.submissionId) : undefined }))
        .filter((item) => item.submission !== undefined);
      const accepted = attempts
        .filter((item) => item.submission!.verdict === "ACCEPTED")
        .sort((a, b) => a.submission!.createdAt.getTime() - b.submission!.createdAt.getTime())[0];
      return {
        problemSlug: problem.problem.slug,
        title: problem.problemVersion.title,
        difficulty: problem.problemVersion.difficulty,
        points: problem.points,
        awardedPoints: accepted ? problem.points : 0,
        attempts: attempts.length,
        wrongAttemptsBeforeAccepted: accepted
          ? attempts.filter(
              (item) =>
                item.submission!.createdAt.getTime() < accepted.submission!.createdAt.getTime() &&
                item.submission!.verdict !== "ACCEPTED",
            ).length
          : 0,
        solved: Boolean(accepted),
        acceptedAt: accepted?.submission?.createdAt ?? null,
      };
    });

    return {
      score: problemScores.reduce((sum, item) => sum + item.awardedPoints, 0),
      totalPossible: problemScores.reduce((sum, item) => sum + item.points, 0),
      solvedProblems: problemScores.filter((item) => item.solved).length,
      submissionCount: problemScores.reduce((sum, item) => sum + item.attempts, 0),
      problemScores,
    };
  }

  private async getTotalPossible(contestId: string) {
    const problems = await this.prisma.contestProblem.findMany({
      where: { contestId },
      select: { points: true },
    });
    return problems.reduce((sum, problem) => sum + problem.points, 0);
  }

  async getLeaderboard(slug: string) {
    const contest = await this.findPublicContest(slug);
    const now = new Date();
    const registrations = await this.prisma.contestRegistration.findMany({
      where: { contestId: contest.id },
      orderBy: [{ registeredAt: "asc" }, { userId: "asc" }],
      select: {
        userId: true,
        registeredAt: true,
        user: { select: { displayName: true } },
      },
    });

    const computed = await Promise.all(
      registrations.map(async (registration) => {
        const score = await this.getScoreForUser(contest.id, registration.userId);
        const acceptedTimes = score.problemScores
          .map((problem) => problem.acceptedAt)
          .filter((value): value is Date => value instanceof Date);
        const lastAcceptedAt = acceptedTimes.reduce<Date | null>(
          (latest, value) =>
            latest === null || value.getTime() > latest.getTime() ? value : latest,
          null,
        );
        const penaltySeconds = score.problemScores.reduce((total, problem) => {
          if (!problem.acceptedAt) return total;
          const elapsed = Math.max(
            0,
            Math.floor((problem.acceptedAt.getTime() - contest.startsAt.getTime()) / 1000),
          );
          return total + elapsed + problem.wrongAttemptsBeforeAccepted * 20 * 60;
        }, 0);

        return {
          userId: registration.userId,
          displayName: registration.user.displayName || "Contestant",
          registeredAt: registration.registeredAt,
          score: score.score,
          totalPossible: score.totalPossible,
          solvedProblems: score.solvedProblems,
          submissionCount: score.submissionCount,
          penaltySeconds,
          lastAcceptedAt,
        };
      }),
    );

    computed.sort((left, right) => {
      if (right.score !== left.score) return right.score - left.score;
      if (right.solvedProblems !== left.solvedProblems) {
        return right.solvedProblems - left.solvedProblems;
      }
      if (left.penaltySeconds !== right.penaltySeconds) {
        return left.penaltySeconds - right.penaltySeconds;
      }
      const leftLast = left.lastAcceptedAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const rightLast = right.lastAcceptedAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
      if (leftLast !== rightLast) return leftLast - rightLast;
      const registrationOrder = left.registeredAt.getTime() - right.registeredAt.getTime();
      if (registrationOrder !== 0) return registrationOrder;
      return left.displayName.localeCompare(right.displayName);
    });

    const standings = computed.map((item, index) => ({
      rank: index + 1,
      displayName: item.displayName,
      score: item.score,
      totalPossible: item.totalPossible,
      solvedProblems: item.solvedProblems,
      submissionCount: item.submissionCount,
      penaltySeconds: item.penaltySeconds,
      registeredAt: item.registeredAt,
      lastAcceptedAt: item.lastAcceptedAt,
    }));
    const state = this.getTimeState(contest.startsAt, contest.endsAt, now);
    const snapshotStandings = standings.map((item) => ({
      ...item,
      registeredAt: item.registeredAt.toISOString(),
      lastAcceptedAt: item.lastAcceptedAt?.toISOString() ?? null,
    }));

    // Keep one rolling snapshot per 5-minute bucket while the contest is live/ended.
    // Each bucket can be refreshed on a subsequent leaderboard request.
    if (state !== "UPCOMING") {
      const bucketMs = 5 * 60 * 1000;
      const snapshotAt = new Date(Math.floor(now.getTime() / bucketMs) * bucketMs);
      await this.prisma.contestLeaderboardSnapshot.upsert({
        where: { contestId_snapshotAt: { contestId: contest.id, snapshotAt } },
        create: {
          contestId: contest.id,
          snapshotAt,
          totalParticipants: standings.length,
          standings: snapshotStandings,
        },
        update: {
          totalParticipants: standings.length,
          standings: snapshotStandings,
        },
      });
    }

    return {
      contest: {
        slug: contest.slug,
        title: contest.title,
        startsAt: contest.startsAt,
        endsAt: contest.endsAt,
        state,
      },
      standings,
      rules: {
        ordering: ["score descending", "solved problems descending", "penalty ascending", "last accepted time ascending", "registration time ascending", "display name ascending"],
        penalty: "For each solved problem, elapsed seconds from contest start to first Accepted submission plus 1200 seconds for each earlier non-Accepted attempt.",
        snapshotIntervalMinutes: 5,
      },
    };
  }

  async getLeaderboardHistory(slug: string) {
    const contest = await this.findPublicContest(slug);
    const history = await this.prisma.contestLeaderboardSnapshot.findMany({
      where: { contestId: contest.id },
      orderBy: { snapshotAt: "desc" },
      take: 30,
      select: {
        id: true,
        snapshotAt: true,
        totalParticipants: true,
        standings: true,
      },
    });

    return {
      contest: { slug: contest.slug, title: contest.title },
      data: history,
    };
  }
  private async findPublicContest(slug: string) {
    const normalizedSlug = slug.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalizedSlug) || normalizedSlug.length > 160) {
      throw new NotFoundException("Contest not found.");
    }
    const contest = await this.prisma.contest.findFirst({
      where: { slug: normalizedSlug, status: "PUBLISHED" },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        startsAt: true,
        endsAt: true,
      },
    });
    if (!contest) throw new NotFoundException("Contest not found.");
    return contest;
  }

  private validateCreateBody(body: CreateContestBody) {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new BadRequestException("Contest payload must be an object.");
    }
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const slug = typeof body.slug === "string" ? body.slug.trim().toLowerCase() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    if (!title || title.length > 160) throw new BadRequestException("Title must contain 1-160 characters.");
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 160) throw new BadRequestException("Use a lowercase kebab-case contest slug.");
    if (description.length > 5000) throw new BadRequestException("Description must not exceed 5000 characters.");
    if (typeof body.startsAt !== "string" || typeof body.endsAt !== "string") throw new BadRequestException("Start and end times are required.");
    const startsAt = new Date(body.startsAt);
    const endsAt = new Date(body.endsAt);
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || startsAt >= endsAt) {
      throw new BadRequestException("Contest end time must be after its start time.");
    }
    if (!Array.isArray(body.problemSlugs) || body.problemSlugs.length < 1 || body.problemSlugs.length > 20 || body.problemSlugs.some((value) => typeof value !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.trim().toLowerCase()))) {
      throw new BadRequestException("Provide 1-20 valid public problem slugs.");
    }
    return {
      title,
      slug,
      description,
      startsAt,
      endsAt,
      problemSlugs: body.problemSlugs.map((value: string) => value.trim().toLowerCase()),
    };
  }

  private getTimeState(startsAt: Date, endsAt: Date, now: Date): "UPCOMING" | "LIVE" | "ENDED" {
    if (now < startsAt) return "UPCOMING";
    if (now >= endsAt) return "ENDED";
    return "LIVE";
  }

  private isUniqueConstraintError(error: unknown): boolean {
    return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
  }

  async getLandingHighlights() {
    const now = new Date();

    const [
      contests,
      topGamification,
      communityPosts,
      totalProblems,
      totalContests,
      totalUsers,
      totalCommunityPosts,
    ] = await Promise.all([
      this.prisma.contest.findMany({
        where: { status: { not: "DRAFT" } },
        orderBy: [{ startsAt: "desc" }],
        take: 4,
        select: {
          id: true,
          slug: true,
          title: true,
          description: true,
          startsAt: true,
          endsAt: true,
          _count: { select: { registrations: true, problems: true } },
        },
      }),
      this.prisma.userGamification.findMany({
        orderBy: [{ rating: "desc" }, { totalXp: "desc" }],
        take: 6,
        select: {
          userId: true,
          rating: true,
          totalXp: true,
          user: {
            select: {
              displayName: true,
            },
          },
        },
      }),
      this.prisma.communityPost.findMany({
        where: { status: "ACTIVE" },
        orderBy: [{ likesCount: "desc" }, { createdAt: "desc" }],
        take: 4,
        select: {
          id: true,
          authorId: true,
          title: true,
          content: true,
          topicCategory: true,
          likesCount: true,
          commentsCount: true,
          createdAt: true,
        },
      }),
      this.prisma.problem.count({ where: PUBLIC_PROBLEM_FILTER }),
      this.prisma.contest.count({ where: { status: { not: "DRAFT" } } }),
      this.prisma.user.count(),
      this.prisma.communityPost.count({ where: { status: "ACTIVE" } }),
    ]);

    const authorIds = Array.from(new Set(communityPosts.map((p) => p.authorId)));
    const authors = authorIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: authorIds } },
          select: { id: true, displayName: true },
        })
      : [];
    const authorMap = new Map(authors.map((a) => [a.id, a]));

    return {
      stats: {
        totalProblems,
        totalContests,
        totalUsers,
        totalCommunityPosts,
      },
      contests: contests.map((c) => ({
        id: c.id,
        slug: c.slug,
        title: c.title,
        description: c.description,
        startsAt: c.startsAt,
        endsAt: c.endsAt,
        timeState: this.getTimeState(c.startsAt, c.endsAt, now),
        participantCount: c._count.registrations,
        problemCount: c._count.problems,
      })),
      leaderboard: topGamification.map((entry, idx) => ({
        rank: idx + 1,
        userId: entry.userId,
        displayName: entry.user.displayName || `Coder #${idx + 1}`,
        username: null,
        rating: entry.rating,
        totalXp: entry.totalXp,
      })),
      communityFeedback: communityPosts.map((post) => {
        const author = authorMap.get(post.authorId);
        return {
          id: post.id,
          title: post.title,
          content:
            post.content.length > 180
              ? `${post.content.slice(0, 177).trimEnd()}...`
              : post.content,
          topicCategory: post.topicCategory,
          likesCount: post.likesCount,
          commentsCount: post.commentsCount,
          createdAt: post.createdAt,
          authorName: author?.displayName || "SkillDrillCode Member",
          authorUsername: null,
        };
      }),
    };
  }
}
