import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import * as argon2 from "argon2";
import { getPrismaClient } from "@algoarenaai/database";
import {
  buildDefaultHandle,
  evaluateProfileAchievements,
  mapDifficultyToBucket,
  sanitizeHandle,
  type DifficultyBucket,
} from "./profile.utils.js";

const PUBLIC_PROBLEM_FILTER = {
  status: "PUBLISHED" as const,
  visibility: "PUBLIC" as const,
  publishedVersionId: { not: null },
};

export interface UpdateProfileDto {
  displayName?: string;
  username?: string;
  bio?: string;
  avatarUrl?: string;
  college?: string;
  location?: string;
  headlineRole?: string;
  websiteUrl?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  otherLinks?: Array<{ label: string; url: string }>;
  isPublic?: boolean;
  showActivity?: boolean;
  showContests?: boolean;
  showAchievements?: boolean;
  showSocialLinks?: boolean;
}

@Injectable()
export class ProfileService {
  private readonly prisma = getPrismaClient();

  private async ensureProfile(userId: string, displayName: string) {
    const existing = await this.prisma.profile.findUnique({
      where: { userId },
    });
    if (existing) {
      if (!existing.username) {
        return this.prisma.profile.update({
          where: { userId },
          data: { username: buildDefaultHandle(displayName, userId) },
        });
      }
      return existing;
    }

    return this.prisma.profile.create({
      data: {
        userId,
        username: buildDefaultHandle(displayName, userId),
      },
    });
  }

  private async resolveTargetUser(identifier: string) {
    const clean = identifier.trim();
    const byHandle = await this.prisma.profile.findUnique({
      where: { username: clean.toLowerCase() },
      include: { user: true },
    });
    if (byHandle?.user) {
      return { user: byHandle.user, profile: byHandle };
    }

    // Fallback: allow UUID lookup if someone visits /profile/<uuid>
    if (/^[0-9a-f-]{36}$/i.test(clean)) {
      const user = await this.prisma.user.findUnique({
        where: { id: clean },
      });
      if (user) {
        const profile = await this.ensureProfile(user.id, user.displayName);
        return { user, profile };
      }
    }

    throw new NotFoundException("Coder profile not found.");
  }

  async getMyProfile(userId: string) {
    return this.buildFullProfile(userId, userId);
  }

  /** Soft-deletes and anonymizes the authenticated user account after verifying their password. */
  async deleteMyAccount(userId: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        passwordHash: true,
        status: true,
      },
    });

    if (!user || user.status === "DELETED") {
      throw new NotFoundException("Account not found.");
    }

    const passwordValid = await argon2
      .verify(user.passwordHash, password)
      .catch(() => false);

    if (!passwordValid) {
      throw new UnauthorizedException("Incorrect password.");
    }

    const now = new Date();
    const anonymizedEmail = `deleted+${user.id}@deleted.local`;
    const anonymizedHandle = `deleted_${user.id.replace(/-/g, "").slice(0, 12)}`;

    await this.prisma.$transaction(async (tx) => {
      await tx.session.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      });

      await tx.user.update({
        where: { id: user.id },
        data: {
          status: "DELETED",
          email: anonymizedEmail,
          displayName: "Deleted User",
        },
      });

      await tx.profile.updateMany({
        where: { userId: user.id },
        data: {
          isPublic: false,
          username: anonymizedHandle,
          bio: null,
          avatarUrl: null,
          college: null,
          location: null,
          headlineRole: null,
          websiteUrl: null,
          githubUrl: null,
          linkedinUrl: null,
          otherLinksJson: [],
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "USER_ACCOUNT_DELETED",
          targetType: "User",
          targetId: user.id,
        },
      });
    });

    return {
      deleted: true,
      message: "Your account has been permanently deleted.",
    };
  }

  async getPublicProfile(identifier: string, viewerUserId?: string) {
    const { user } = await this.resolveTargetUser(identifier);
    return this.buildFullProfile(user.id, viewerUserId);
  }

  async updateMyProfile(userId: string, body: UpdateProfileDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException("User not found.");
    }
    await this.ensureProfile(userId, user.displayName);

    let nextUsername: string | undefined;
    if (typeof body.username === "string") {
      const normalized = sanitizeHandle(body.username);
      if (normalized.length < 3) {
        throw new BadRequestException(
          "Username handle must be at least 3 valid characters.",
        );
      }
      const conflict = await this.prisma.profile.findFirst({
        where: { username: normalized, NOT: { userId } },
      });
      if (conflict) {
        throw new ConflictException("That username handle is already taken.");
      }
      nextUsername = normalized;
    }

    if (typeof body.displayName === "string" && body.displayName.trim().length >= 2) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { displayName: body.displayName.trim().slice(0, 100) },
      });
    }

    const cleanLinks = Array.isArray(body.otherLinks)
      ? body.otherLinks
          .filter((l) => l && typeof l.label === "string" && typeof l.url === "string")
          .slice(0, 6)
          .map((l) => ({
            label: l.label.trim().slice(0, 40),
            url: l.url.trim().slice(0, 500),
          }))
      : undefined;

    await this.prisma.profile.update({
      where: { userId },
      data: {
        ...(nextUsername !== undefined ? { username: nextUsername } : {}),
        ...(body.bio !== undefined ? { bio: body.bio.trim().slice(0, 500) || null } : {}),
        ...(body.avatarUrl !== undefined
          ? { avatarUrl: body.avatarUrl.trim().slice(0, 2048) || null }
          : {}),
        ...(body.college !== undefined
          ? { college: body.college.trim().slice(0, 160) || null }
          : {}),
        ...(body.location !== undefined
          ? { location: body.location.trim().slice(0, 120) || null }
          : {}),
        ...(body.headlineRole !== undefined
          ? { headlineRole: body.headlineRole.trim().slice(0, 120) || null }
          : {}),
        ...(body.websiteUrl !== undefined
          ? { websiteUrl: body.websiteUrl.trim().slice(0, 2048) || null }
          : {}),
        ...(body.githubUrl !== undefined
          ? { githubUrl: body.githubUrl.trim().slice(0, 2048) || null }
          : {}),
        ...(body.linkedinUrl !== undefined
          ? { linkedinUrl: body.linkedinUrl.trim().slice(0, 2048) || null }
          : {}),
        ...(cleanLinks !== undefined ? { otherLinksJson: cleanLinks as unknown as object } : {}),
        ...(typeof body.isPublic === "boolean" ? { isPublic: body.isPublic } : {}),
        ...(typeof body.showActivity === "boolean" ? { showActivity: body.showActivity } : {}),
        ...(typeof body.showContests === "boolean" ? { showContests: body.showContests } : {}),
        ...(typeof body.showAchievements === "boolean"
          ? { showAchievements: body.showAchievements }
          : {}),
        ...(typeof body.showSocialLinks === "boolean"
          ? { showSocialLinks: body.showSocialLinks }
          : {}),
      },
    });

    return this.buildFullProfile(userId, userId);
  }

  async toggleFollow(viewerUserId: string, targetIdentifier: string) {
    const { user: targetUser } = await this.resolveTargetUser(targetIdentifier);
    if (targetUser.id === viewerUserId) {
      throw new BadRequestException("You cannot follow yourself.");
    }

    const existing = await this.prisma.socialFollow.findFirst({
      where: {
        followerId: viewerUserId,
        targetType: "USER",
        targetId: targetUser.id,
      },
    });

    let following = false;
    if (existing) {
      await this.prisma.socialFollow.delete({ where: { id: existing.id } });
      following = false;
    } else {
      await this.prisma.socialFollow.create({
        data: {
          followerId: viewerUserId,
          targetType: "USER",
          targetId: targetUser.id,
          targetName: targetUser.displayName,
        },
      });
      following = true;
    }

    const followersCount = await this.prisma.socialFollow.count({
      where: { targetType: "USER", targetId: targetUser.id },
    });

    return { following, followersCount };
  }

  private async buildFullProfile(targetUserId: string, viewerUserId?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: {
        id: true,
        displayName: true,
        createdAt: true,
      },
    });
    if (!user) {
      throw new NotFoundException("User not found.");
    }

    const profile = await this.ensureProfile(user.id, user.displayName);
    const isOwner = Boolean(viewerUserId && viewerUserId === user.id);

    if (!profile.isPublic && !isOwner) {
      return {
        isPrivate: true,
        isOwner: false,
        header: {
          username: profile.username ?? buildDefaultHandle(user.displayName, user.id),
          displayName: user.displayName,
          avatarUrl: profile.avatarUrl,
          joinedAt: user.createdAt.toISOString(),
          isFollowing: false,
          followersCount: 0,
          followingCount: 0,
        },
      };
    }

    const [
      submissions,
      gamification,
      streakRecord,
      ratingEvents,
      xpEvents,
      contestRegistrations,
      publishedProblems,
      followersCount,
      followingCount,
      viewerFollow,
    ] = await Promise.all([
      this.prisma.problemSubmission.findMany({
        where: { userId: targetUserId, problem: { is: PUBLIC_PROBLEM_FILTER } },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          problemId: true,
          language: true,
          verdict: true,
          passedTestCases: true,
          totalTestCases: true,
          createdAt: true,
          problem: {
            select: {
              slug: true,
            },
          },
          problemVersion: {
            select: {
              title: true,
              difficulty: true,
              topics: {
                select: {
                  topic: { select: { slug: true, name: true } },
                },
              },
            },
          },
        },
      }),
      this.prisma.userGamification.findUnique({ where: { userId: targetUserId } }),
      this.prisma.userDailyChallengeStreak.findUnique({
        where: { userId: targetUserId },
      }),
      this.prisma.ratingEvent.findMany({
        where: { userId: targetUserId },
        orderBy: { createdAt: "desc" },
        take: 30,
        include: {
          problem: {
            select: {
              slug: true,
              publishedVersion: { select: { title: true } },
            },
          },
        },
      }),
      this.prisma.xpEvent.findMany({
        where: { userId: targetUserId },
        orderBy: { createdAt: "desc" },
        take: 15,
        include: {
          problem: {
            select: {
              slug: true,
              publishedVersion: { select: { title: true } },
            },
          },
        },
      }),
      this.prisma.contestRegistration.findMany({
        where: { userId: targetUserId },
        orderBy: { registeredAt: "desc" },
        take: 25,
        include: {
          contest: {
            select: {
              id: true,
              slug: true,
              title: true,
              startsAt: true,
              endsAt: true,
            },
          },
        },
      }),
      this.prisma.problem.findMany({
        where: PUBLIC_PROBLEM_FILTER,
        select: {
          id: true,
          publishedVersion: { select: { difficulty: true } },
        },
      }),
      this.prisma.socialFollow.count({
        where: { targetType: "USER", targetId: targetUserId },
      }),
      this.prisma.socialFollow.count({
        where: { followerId: targetUserId, targetType: "USER" },
      }),
      viewerUserId && viewerUserId !== targetUserId
        ? this.prisma.socialFollow.findFirst({
            where: {
              followerId: viewerUserId,
              targetType: "USER",
              targetId: targetUserId,
            },
          })
        : Promise.resolve(null),
    ]);

    const currentRating = gamification?.rating ?? 1200;
    const higherRatedCount = await this.prisma.userGamification.count({
      where: { rating: { gt: currentRating } },
    });
    const globalRank = gamification ? higherRatedCount + 1 : null;

    // Aggregate Submissions, Solved Problems, Topics, Languages, and 365-Day Heatmap
    const totalSubmissions = submissions.length;
    const acceptedSubmissions = submissions.filter(
      (s) => s.verdict === "ACCEPTED",
    ).length;
    const acceptanceRate =
      totalSubmissions > 0
        ? Number(((acceptedSubmissions / totalSubmissions) * 100).toFixed(1))
        : 0;

    const solvedByProblemId = new Map<
      string,
      {
        slug: string;
        title: string;
        difficulty: string;
        bucket: DifficultyBucket;
        topics: string[];
        solvedAt: string;
        language: string;
      }
    >();

    const languageCounts = new Map<string, number>();
    const topicMap = new Map<
      string,
      {
        slug: string;
        name: string;
        attemptedIds: Set<string>;
        solvedIds: Set<string>;
      }
    >();
    const heatmapMap = new Map<
      string,
      { submissions: number; solvedIds: Set<string> }
    >();

    let firstSolvedAt: string | null = null;

    for (const sub of submissions) {
      const lang = sub.language || "Unknown";
      languageCounts.set(lang, (languageCounts.get(lang) ?? 0) + 1);

      const dateKey = sub.createdAt.toISOString().slice(0, 10);
      const dayEntry = heatmapMap.get(dateKey) ?? {
        submissions: 0,
        solvedIds: new Set<string>(),
      };
      dayEntry.submissions += 1;
      if (sub.verdict === "ACCEPTED") {
        dayEntry.solvedIds.add(sub.problemId);
      }
      heatmapMap.set(dateKey, dayEntry);

      const topics =
        sub.problemVersion?.topics.map((t) => t.topic) ?? [];
      for (const topic of topics) {
        const tEntry = topicMap.get(topic.slug) ?? {
          slug: topic.slug,
          name: topic.name,
          attemptedIds: new Set<string>(),
          solvedIds: new Set<string>(),
        };
        tEntry.attemptedIds.add(sub.problemId);
        if (sub.verdict === "ACCEPTED") {
          tEntry.solvedIds.add(sub.problemId);
        }
        topicMap.set(topic.slug, tEntry);
      }

      if (sub.verdict === "ACCEPTED") {
        firstSolvedAt = sub.createdAt.toISOString();
        if (!solvedByProblemId.has(sub.problemId)) {
          const rawDiff = sub.problemVersion?.difficulty ?? "CORE";
          solvedByProblemId.set(sub.problemId, {
            slug: sub.problem.slug,
            title: sub.problemVersion?.title ?? sub.problem.slug,
            difficulty: rawDiff,
            bucket: mapDifficultyToBucket(rawDiff),
            topics: topics.map((t) => t.name),
            solvedAt: sub.createdAt.toISOString(),
            language: lang,
          });
        }
      }
    }

    const solvedList = Array.from(solvedByProblemId.values());

    // Difficulty totals from real public problems catalog
    const availableCounts: Record<DifficultyBucket, number> = {
      Easy: 0,
      Medium: 0,
      Hard: 0,
    };
    for (const p of publishedProblems) {
      const b = mapDifficultyToBucket(p.publishedVersion?.difficulty);
      availableCounts[b] += 1;
    }

    const solvedBucketCounts: Record<DifficultyBucket, number> = {
      Easy: 0,
      Medium: 0,
      Hard: 0,
    };
    for (const item of solvedList) {
      solvedBucketCounts[item.bucket] += 1;
    }

    const difficultyDistribution = (["Easy", "Medium", "Hard"] as const).map(
      (bucket) => {
        const solved = solvedBucketCounts[bucket];
        const total = availableCounts[bucket];
        return {
          bucket,
          solved,
          totalAvailable: total,
          completionPercent:
            total > 0 ? Number(((solved / total) * 100).toFixed(1)) : 0,
        };
      },
    );

    const topicStats = Array.from(topicMap.values())
      .map((t) => {
        const attempted = t.attemptedIds.size;
        const solved = t.solvedIds.size;
        return {
          slug: t.slug,
          name: t.name,
          solved,
          attempted,
          successRate:
            attempted > 0 ? Math.round((solved / attempted) * 100) : 0,
        };
      })
      .sort((a, b) => b.solved - a.solved || b.attempted - a.attempted);

    // 365-day heatmap array
    const now = new Date();
    const heatmap365: Array<{
      dateKey: string;
      submissions: number;
      solved: number;
    }> = [];
    let totalSubmissions365 = 0;
    let totalSolved365 = 0;
    let activeDays365 = 0;

    for (let offset = 364; offset >= 0; offset--) {
      const d = new Date(now);
      d.setUTCDate(now.getUTCDate() - offset);
      const key = d.toISOString().slice(0, 10);
      const entry = heatmapMap.get(key);
      const subs = entry?.submissions ?? 0;
      const sol = entry?.solvedIds.size ?? 0;
      if (subs > 0) activeDays365 += 1;
      totalSubmissions365 += subs;
      totalSolved365 += sol;
      heatmap365.push({ dateKey: key, submissions: subs, solved: sol });
    }

    const totalActiveDays = heatmapMap.size;
    const currentStreak = streakRecord?.currentStreak ?? 0;
    const maxStreak = streakRecord?.longestStreak ?? 0;

    // Languages
    const languages = Array.from(languageCounts.entries())
      .map(([language, count]) => ({
        language,
        count,
        percentage:
          totalSubmissions > 0
            ? Number(((count / totalSubmissions) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => b.count - a.count);

    // Contests + Rating History
    const highestRating = ratingEvents.reduce(
      (max, ev) => Math.max(max, ev.ratingAfter),
      currentRating,
    );

    const contestHistory = await Promise.all(
      contestRegistrations.map(async (reg) => {
        const snapshot = await this.prisma.contestLeaderboardSnapshot.findFirst({
          where: { contestId: reg.contestId },
          orderBy: { snapshotAt: "desc" },
          select: { standings: true },
        });
        let rank: number | null = null;
        let solvedInContest = 0;
        if (Array.isArray(snapshot?.standings)) {
          const found = (snapshot.standings as Array<{ userId?: string; rank?: number; solvedCount?: number }>).find(
            (e) => e.userId === targetUserId,
          );
          if (found) {
            rank = typeof found.rank === "number" ? found.rank : null;
            solvedInContest = typeof found.solvedCount === "number" ? found.solvedCount : 0;
          }
        }
        return {
          contestId: reg.contest.id,
          slug: reg.contest.slug,
          title: reg.contest.title,
          date: reg.contest.startsAt.toISOString(),
          rank,
          problemsSolved: solvedInContest,
        };
      }),
    );

    const bestContestRank = contestHistory.reduce<number | null>((best, c) => {
      if (c.rank === null) return best;
      return best === null ? c.rank : Math.min(best, c.rank);
    }, null);

    const dpSolved =
      topicStats.find((t) => t.slug.includes("dynamic"))?.solved ?? 0;
    const graphSolved =
      topicStats.find((t) => t.slug.includes("graph"))?.solved ?? 0;

    const achievements = evaluateProfileAchievements({
      solvedCount: solvedList.length,
      currentStreak,
      maxStreak,
      activeDays: totalActiveDays,
      contestsParticipated: contestRegistrations.length,
      bestContestRank,
      highestRating,
      topicsAttempted: topicStats.length,
      dpSolved,
      graphSolved,
      languagesCount: languages.length,
      firstSolvedAt,
    });

    // Recent Activity (up to 20 sorted, frontend displays 10 + View All)
    const activityList: Array<{
      id: string;
      kind: string;
      title: string;
      context: string;
      timestamp: string;
      href?: string;
    }> = [];

    for (const sub of submissions.slice(0, 12)) {
      activityList.push({
        id: `sub-${sub.id}`,
        kind: sub.verdict === "ACCEPTED" ? "solved" : "submission",
        title:
          sub.verdict === "ACCEPTED"
            ? `Solved ${sub.problemVersion?.title ?? sub.problem.slug}`
            : `${sub.verdict} on ${sub.problemVersion?.title ?? sub.problem.slug}`,
        context: `${sub.language} • ${sub.passedTestCases}/${sub.totalTestCases} tests`,
        timestamp: sub.createdAt.toISOString(),
        href: `/problems/${sub.problem.slug}`,
      });
    }
    for (const r of ratingEvents.slice(0, 6)) {
      activityList.push({
        id: `rat-${r.id}`,
        kind: "rating",
        title: `Rating ${r.delta >= 0 ? "+" : ""}${r.delta} → ${r.ratingAfter}`,
        context: r.problem?.publishedVersion?.title ?? r.reason,
        timestamp: r.createdAt.toISOString(),
      });
    }
    for (const x of xpEvents.slice(0, 6)) {
      activityList.push({
        id: `xp-${x.id}`,
        kind: "xp",
        title: `Earned +${x.amount} XP`,
        context: x.problem?.publishedVersion?.title ?? x.reason,
        timestamp: x.createdAt.toISOString(),
      });
    }
    for (const c of contestRegistrations.slice(0, 5)) {
      activityList.push({
        id: `con-${c.id}`,
        kind: "contest",
        title: `Joined ${c.contest.title}`,
        context: "Contest participation",
        timestamp: c.registeredAt.toISOString(),
        href: `/contests/${c.contest.slug}`,
      });
    }
    activityList.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );

    const showSocial = isOwner || profile.showSocialLinks;
    const showActivity = isOwner || profile.showActivity;
    const showContests = isOwner || profile.showContests;
    const showAchievements = isOwner || profile.showAchievements;

    return {
      isPrivate: false,
      isOwner,
      header: {
        username: profile.username ?? buildDefaultHandle(user.displayName, user.id),
        displayName: user.displayName,
        bio: profile.bio,
        avatarUrl: profile.avatarUrl,
        college: profile.college,
        location: profile.location,
        headlineRole: profile.headlineRole,
        joinedAt: user.createdAt.toISOString(),
        websiteUrl: showSocial ? profile.websiteUrl : null,
        githubUrl: showSocial ? profile.githubUrl : null,
        linkedinUrl: showSocial ? profile.linkedinUrl : null,
        otherLinks: showSocial && Array.isArray(profile.otherLinksJson)
          ? profile.otherLinksJson
          : [],
        followersCount,
        followingCount,
        isFollowing: Boolean(viewerFollow),
      },
      privacy: isOwner
        ? {
            isPublic: profile.isPublic,
            showActivity: profile.showActivity,
            showContests: profile.showContests,
            showAchievements: profile.showAchievements,
            showSocialLinks: profile.showSocialLinks,
          }
        : undefined,
      stats: {
        totalProblemsSolved: solvedList.length,
        totalSubmissions,
        acceptanceRate,
        currentStreak,
        maxStreak,
        contestRating: gamification ? currentRating : null,
        globalRank,
        totalActiveDays,
      },
      difficultyDistribution,
      topicStats,
      activityCalendar: showActivity
        ? {
            days: heatmap365,
            totalSubmissions365,
            totalSolved365,
            activeDays365,
            currentStreak,
            maxStreak,
          }
        : null,
      contestPerformance: showContests
        ? {
            currentRating: gamification ? currentRating : null,
            highestRating: gamification ? highestRating : null,
            globalRank,
            totalContests: contestRegistrations.length,
            topTenFinishes: contestHistory.filter(
              (c) => c.rank !== null && c.rank <= 10,
            ).length,
            ratingProgression: ratingEvents
              .slice()
              .reverse()
              .map((r) => ({
                date: r.createdAt.toISOString(),
                rating: r.ratingAfter,
                delta: r.delta,
              })),
            history: contestHistory,
          }
        : null,
      languages,
      achievements: showAchievements ? achievements : null,
      recentActivity: showActivity ? activityList.slice(0, 20) : null,
      solvedProblems: solvedList,
    };
  }
}
