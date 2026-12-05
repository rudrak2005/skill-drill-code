import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import {
  SOCIAL_GAMIFICATION_VERSION,
  SUGGESTED_ORGS,
  computeLevelFromXp,
  evaluateBadgesAndAchievements,
  generateCertificateCode,
} from "./social-gamification.utils.js";

@Injectable()
export class SocialGamificationService {
  private readonly prisma = getPrismaClient();

  // Day 74: Social
  async getSocialFeed(userId: string) {
    const follows = await this.prisma.socialFollow.findMany({
      where: { followerId: userId },
      orderBy: { createdAt: "desc" },
    });
    const followedTargets = new Set(follows.map((f) => f.targetId));

    const activities = await this.prisma.socialActivity.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
    });

    const visibleActivities = activities.filter((act) => {
      if (act.userId === userId) return true;
      if (act.visibility === "PUBLIC") return true;
      if (act.visibility === "FOLLOWERS_ONLY") {
        return (
          followedTargets.has(act.userId) ||
          followedTargets.has(act.authorName.toLowerCase())
        );
      }
      return false;
    });

    return {
      version: SOCIAL_GAMIFICATION_VERSION,
      following: follows,
      suggestedOrganizations: SUGGESTED_ORGS,
      activities: visibleActivities,
    };
  }

  async toggleFollow(
    userId: string,
    input: { targetType?: "USER" | "ORG"; targetId: string; targetName?: string },
  ) {
    const targetType = input.targetType === "ORG" ? "ORG" : "USER";
    const targetId = input.targetId?.trim().toLowerCase();
    if (!targetId) throw new BadRequestException("Target ID is required.");

    const existing = await this.prisma.socialFollow.findUnique({
      where: {
        followerId_targetType_targetId: {
          followerId: userId,
          targetType,
          targetId,
        },
      },
    });

    if (existing) {
      await this.prisma.socialFollow.delete({ where: { id: existing.id } });
      return {
        version: SOCIAL_GAMIFICATION_VERSION,
        following: false,
        targetId,
      };
    }

    const created = await this.prisma.socialFollow.create({
      data: {
        followerId: userId,
        targetType,
        targetId,
        targetName: input.targetName?.trim() || targetId,
      },
    });
    return {
      version: SOCIAL_GAMIFICATION_VERSION,
      following: true,
      follow: created,
    };
  }

  async shareActivity(
    userId: string,
    authorName: string,
    input: {
      kind?: "PROJECT_SHARE" | "ACHIEVEMENT_SHARE";
      title: string;
      summary?: string;
      visibility?: "PUBLIC" | "FOLLOWERS_ONLY" | "PRIVATE";
    },
  ) {
    const title = input.title?.trim();
    if (!title) throw new BadRequestException("Share title is required.");
    const kind =
      input.kind === "ACHIEVEMENT_SHARE" ? "ACHIEVEMENT_SHARE" : "PROJECT_SHARE";
    const visibility =
      input.visibility === "FOLLOWERS_ONLY" || input.visibility === "PRIVATE"
        ? input.visibility
        : "PUBLIC";

    const activity = await this.prisma.socialActivity.create({
      data: {
        userId,
        authorName,
        kind,
        title,
        summary: input.summary?.trim() || "Shared milestone from SkillDrillCode.",
        visibility,
      },
    });

    return {
      version: SOCIAL_GAMIFICATION_VERSION,
      activity,
    };
  }

  // Day 75: Gamification (Real User Data + Once-Per-Day Check-In)
  private async computeRealUserActivityBreakdown(userId: string) {
    const safeCount = async (fn: (() => Promise<number>) | undefined) => {
      if (!fn) return 0;
      try {
        return await fn();
      } catch {
        return 0;
      }
    };

    const p: any = this.prisma;
    const [
      problemsSolved,
      sqlSolved,
      dbmsAttempts,
      assessmentsDone,
      systemDesigns,
      interviewsDone,
      projectsCreated,
      communityPosts,
    ] = await Promise.all([
      safeCount(() =>
        p.problemSubmission?.count({ where: { userId, verdict: "ACCEPTED" } }),
      ),
      safeCount(() =>
        p.sqlSubmission?.count({ where: { userId, verdict: "ACCEPTED" } }),
      ),
      safeCount(() => p.dbmsScenarioAttempt?.count({ where: { userId } })),
      safeCount(() => p.assessmentAttempt?.count({ where: { userId } })),
      safeCount(() => p.systemDesignCanvas?.count({ where: { userId } })),
      safeCount(() => p.interviewSession?.count({ where: { userId } })),
      safeCount(() => p.dsaProjectBlueprint?.count({ where: { userId } })),
      safeCount(() => p.forumPost?.count({ where: { authorId: userId } })),
    ]);

    const breakdown = {
      problemsSolved,
      sqlSolved,
      dbmsAttempts,
      assessmentsDone,
      systemDesigns,
      interviewsDone,
      projectsCreated,
      communityPosts,
    };

    const earnedXp =
      problemsSolved * 25 +
      sqlSolved * 20 +
      dbmsAttempts * 15 +
      assessmentsDone * 40 +
      systemDesigns * 35 +
      interviewsDone * 50 +
      projectsCreated * 30 +
      communityPosts * 15;

    return { breakdown, earnedXp };
  }

  async getGamificationState(userId: string) {
    const today = new Date().toISOString().slice(0, 10);
    let profile = await this.prisma.gamificationProfile.findUnique({
      where: { userId },
    });
    const certificates = await this.prisma.gamificationCertificate.findMany({
      where: { userId },
      orderBy: { issuedAt: "desc" },
    });

    const { breakdown, earnedXp } = await this.computeRealUserActivityBreakdown(userId);

    if (!profile) {
      const totalXp = earnedXp;
      const evaluated = evaluateBadgesAndAchievements({
        xp: totalXp,
        streak: 1,
        certificatesCount: certificates.length,
      });
      profile = await this.prisma.gamificationProfile.create({
        data: {
          userId,
          xp: totalXp,
          level: computeLevelFromXp(totalXp),
          currentStreak: 1,
          longestStreak: 1,
          badgesJson: evaluated.badges as any,
          achievementsJson: evaluated.achievements as any,
          lastActivityDate: "",
        },
      });
    } else {
      const syncedXp = Math.max(profile.xp, earnedXp);
      const syncedLevel = computeLevelFromXp(syncedXp);
      const evaluated = evaluateBadgesAndAchievements({
        xp: syncedXp,
        streak: profile.currentStreak,
        certificatesCount: certificates.length,
      });
      if (syncedXp !== profile.xp || syncedLevel !== profile.level) {
        profile = await this.prisma.gamificationProfile.update({
          where: { userId },
          data: {
            xp: syncedXp,
            level: syncedLevel,
            badgesJson: evaluated.badges as any,
            achievementsJson: evaluated.achievements as any,
          },
        });
      }
    }

    const claimedToday = profile.lastActivityDate === today;

    return {
      version: SOCIAL_GAMIFICATION_VERSION,
      profile,
      certificates,
      claimedToday,
      breakdown,
    };
  }

  async awardXp(userId: string, amount = 50, forceBonus = false) {
    const { profile, certificates, claimedToday, breakdown } =
      await this.getGamificationState(userId);
    const today = new Date().toISOString().slice(0, 10);

    if (!forceBonus && claimedToday) {
      return {
        version: SOCIAL_GAMIFICATION_VERSION,
        alreadyClaimedToday: true,
        claimedToday: true,
        profile,
        breakdown,
      };
    }

    const bonus = Math.max(10, Math.min(250, Number(amount) || 50));
    const nextXp = profile.xp + bonus;
    const nextLevel = computeLevelFromXp(nextXp);
    const nextStreak = claimedToday ? profile.currentStreak : profile.currentStreak + 1;
    const longestStreak = Math.max(profile.longestStreak, nextStreak);
    const evaluated = evaluateBadgesAndAchievements({
      xp: nextXp,
      streak: nextStreak,
      certificatesCount: certificates.length,
    });

    const updated = await this.prisma.gamificationProfile.update({
      where: { userId },
      data: {
        xp: nextXp,
        level: nextLevel,
        currentStreak: nextStreak,
        longestStreak,
        badgesJson: evaluated.badges as any,
        achievementsJson: evaluated.achievements as any,
        lastActivityDate: today,
      },
    });

    return {
      version: SOCIAL_GAMIFICATION_VERSION,
      alreadyClaimedToday: false,
      claimedToday: true,
      profile: updated,
      breakdown,
    };
  }

  async issueCertificate(
    userId: string,
    input: { recipientName?: string; title?: string },
  ) {
    const title = input.title?.trim() || "Full-Stack DSA & System Design Track";
    const existing = await this.prisma.gamificationCertificate.findFirst({
      where: { userId, title },
    });
    if (existing) {
      return {
        version: SOCIAL_GAMIFICATION_VERSION,
        certificate: existing,
      };
    }

    const cert = await this.prisma.gamificationCertificate.create({
      data: {
        userId,
        recipientName: input.recipientName?.trim() || "SkillDrillCode Engineer",
        title,
        verificationCode: generateCertificateCode(),
      },
    });

    await this.awardXp(userId, 100, false);

    return {
      version: SOCIAL_GAMIFICATION_VERSION,
      certificate: cert,
    };
  }

  async verifyCertificate(code: string) {
    const clean = code.trim().toUpperCase();
    const cert = await this.prisma.gamificationCertificate.findUnique({
      where: { verificationCode: clean },
    });
    if (!cert) {
      throw new NotFoundException(`Certificate "${clean}" not found.`);
    }
    return {
      version: SOCIAL_GAMIFICATION_VERSION,
      valid: true,
      certificate: cert,
    };
  }
}
