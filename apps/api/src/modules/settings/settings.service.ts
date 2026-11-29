import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import * as argon2 from "argon2";
import { createHash } from "node:crypto";
import { getPrismaClient } from "@algoarenaai/database";

function sanitizeHandle(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

@Injectable()
export class SettingsService {
  private readonly prisma = getPrismaClient();

  private hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  private async ensureProfile(userId: string, displayName: string) {
    const existing = await this.prisma.profile.findUnique({
      where: { userId },
    });
    if (existing) return existing;
    const base = sanitizeHandle(displayName) || "coder";
    return this.prisma.profile.create({
      data: {
        userId,
        username: `${base}-${userId.slice(0, 6)}`,
      },
    });
  }

  private async ensureNotificationPref(userId: string) {
    return this.prisma.notificationPreference.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
  }

  async getSettings(userId: string, sessionToken?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        displayName: true,
        email: true,
        emailVerifiedAt: true,
        lastLoginAt: true,
        status: true,
        createdAt: true,
      },
    });
    if (!user) throw new NotFoundException("User not found.");

    const [profile, notificationPref, sessions] = await Promise.all([
      this.ensureProfile(userId, user.displayName),
      this.ensureNotificationPref(userId),
      this.prisma.session.findMany({
        where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          tokenHash: true,
          userAgent: true,
          ipAddress: true,
          createdAt: true,
          expiresAt: true,
        },
      }),
    ]);

    const currentTokenHash = sessionToken ? this.hashToken(sessionToken) : null;

    return {
      account: {
        displayName: user.displayName,
        username: profile.username ?? `${sanitizeHandle(user.displayName)}-${user.id.slice(0, 6)}`,
        avatarUrl: profile.avatarUrl ?? "",
        bio: profile.bio ?? "",
        college: profile.college ?? "",
        headlineRole: profile.headlineRole ?? "",
        location: profile.location ?? "",
        websiteUrl: profile.websiteUrl ?? "",
        githubUrl: profile.githubUrl ?? "",
        linkedinUrl: profile.linkedinUrl ?? "",
        emailMasked: user.email.replace(/(^.{2}).*(@.*$)/, "$1***$2"),
        emailVerified: Boolean(user.emailVerifiedAt),
        status: user.status,
        joinedAt: user.createdAt.toISOString(),
      },
      appearance: {
        themeMode: profile.themeMode,
        reducedMotion: profile.reducedMotion,
        uiDensity: profile.uiDensity,
      },
      notifications: {
        inAppEnabled: notificationPref.inAppEnabled,
        emailEnabled: notificationPref.emailEnabled,
        emailConfigured: Boolean(process.env.SMTP_HOST),
        pushEnabled: notificationPref.pushEnabled,
        remindersEnabled: notificationPref.remindersEnabled,
        contestReminders: notificationPref.contestReminders,
        submissionAlerts: notificationPref.submissionAlerts,
        commentAlerts: notificationPref.commentAlerts,
        replyMentionAlerts: notificationPref.replyMentionAlerts,
        followAlerts: notificationPref.followAlerts,
        achievementAlerts: notificationPref.achievementAlerts,
        announcementAlerts: notificationPref.announcementAlerts,
      },
      privacy: {
        isPublic: profile.isPublic,
        showActivity: profile.showActivity,
        showContests: profile.showContests,
        showAchievements: profile.showAchievements,
        showBookmarks: profile.showBookmarks,
        showSocialLinks: profile.showSocialLinks,
        showCommunityActivity: profile.showCommunityActivity,
        showFollowers: profile.showFollowers,
      },
      coding: {
        preferredLanguage: profile.preferredLanguage,
        defaultEditorLanguage: profile.defaultEditorLanguage,
        preferredDifficulty: profile.preferredDifficulty ?? "CORE",
        preferredTopics: profile.preferredTopics,
        dailyGoalMinutes: profile.dailyGoalMinutes,
        weeklyProblemTarget: profile.weeklyProblemTarget,
        practiceMode: profile.practiceMode,
      },
      connectedAccounts: [
        {
          provider: "GitHub",
          oauthConfigured: Boolean(process.env.GITHUB_CLIENT_ID),
          profileUrl: profile.githubUrl ?? null,
          status: profile.githubUrl ? "Profile URL linked (unverified)" : "Not linked",
        },
        {
          provider: "LinkedIn",
          oauthConfigured: Boolean(process.env.LINKEDIN_CLIENT_ID),
          profileUrl: profile.linkedinUrl ?? null,
          status: profile.linkedinUrl ? "Profile URL linked (unverified)" : "Not linked",
        },
      ],
      security: {
        lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
        emailVerified: Boolean(user.emailVerifiedAt),
        activeSessionsCount: sessions.length,
        sessions: sessions.map((s) => ({
          id: s.id,
          userAgent: s.userAgent ?? "Unknown device",
          ipAddress: s.ipAddress ?? "Unknown IP",
          createdAt: s.createdAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
          isCurrent: currentTokenHash ? s.tokenHash === currentTokenHash : false,
        })),
      },
    };
  }

  async updateAccount(
    userId: string,
    body: {
      displayName?: string;
      username?: string;
      avatarUrl?: string;
      bio?: string;
      college?: string;
      headlineRole?: string;
      location?: string;
      websiteUrl?: string;
      githubUrl?: string;
      linkedinUrl?: string;
    },
  ) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException("User not found.");
    await this.ensureProfile(userId, user.displayName);

    let nextUsername: string | undefined;
    if (typeof body.username === "string") {
      const normalized = sanitizeHandle(body.username);
      if (normalized.length < 3) {
        throw new BadRequestException("Username must be at least 3 valid characters.");
      }
      const conflict = await this.prisma.profile.findFirst({
        where: { username: normalized, NOT: { userId } },
      });
      if (conflict) {
        throw new ConflictException("That username is already taken.");
      }
      nextUsername = normalized;
    }

    if (typeof body.displayName === "string") {
      const trimmed = body.displayName.trim();
      if (trimmed.length < 2) {
        throw new BadRequestException("Display name must be at least 2 characters.");
      }
      await this.prisma.user.update({
        where: { id: userId },
        data: { displayName: trimmed.slice(0, 100) },
      });
    }

    await this.prisma.profile.update({
      where: { userId },
      data: {
        ...(nextUsername !== undefined ? { username: nextUsername } : {}),
        ...(body.avatarUrl !== undefined
          ? { avatarUrl: body.avatarUrl.trim().slice(0, 2048) || null }
          : {}),
        ...(body.bio !== undefined ? { bio: body.bio.trim().slice(0, 500) || null } : {}),
        ...(body.college !== undefined
          ? { college: body.college.trim().slice(0, 160) || null }
          : {}),
        ...(body.headlineRole !== undefined
          ? { headlineRole: body.headlineRole.trim().slice(0, 120) || null }
          : {}),
        ...(body.location !== undefined
          ? { location: body.location.trim().slice(0, 120) || null }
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
      },
    });

    return { saved: true };
  }

  async updateAppearance(
    userId: string,
    body: { themeMode?: string; reducedMotion?: boolean; uiDensity?: string },
  ) {
    const themeMode = ["light", "dark", "system"].includes(body.themeMode ?? "")
      ? body.themeMode!
      : "system";
    const uiDensity = ["comfortable", "compact"].includes(body.uiDensity ?? "")
      ? body.uiDensity!
      : "comfortable";

    await this.prisma.profile.update({
      where: { userId },
      data: {
        themeMode,
        reducedMotion: Boolean(body.reducedMotion),
        uiDensity,
      },
    });

    return { themeMode, reducedMotion: Boolean(body.reducedMotion), uiDensity };
  }

  async updateNotifications(
    userId: string,
    body: Partial<{
      inAppEnabled: boolean;
      emailEnabled: boolean;
      pushEnabled: boolean;
      remindersEnabled: boolean;
      contestReminders: boolean;
      submissionAlerts: boolean;
      commentAlerts: boolean;
      replyMentionAlerts: boolean;
      followAlerts: boolean;
      achievementAlerts: boolean;
      announcementAlerts: boolean;
    }>,
  ) {
    const existing = await this.ensureNotificationPref(userId);
    const updated = await this.prisma.notificationPreference.update({
      where: { userId },
      data: {
        inAppEnabled: body.inAppEnabled ?? existing.inAppEnabled,
        emailEnabled: body.emailEnabled ?? existing.emailEnabled,
        pushEnabled: body.pushEnabled ?? existing.pushEnabled,
        remindersEnabled: body.remindersEnabled ?? existing.remindersEnabled,
        contestReminders: body.contestReminders ?? existing.contestReminders,
        submissionAlerts: body.submissionAlerts ?? existing.submissionAlerts,
        commentAlerts: body.commentAlerts ?? existing.commentAlerts,
        replyMentionAlerts: body.replyMentionAlerts ?? existing.replyMentionAlerts,
        followAlerts: body.followAlerts ?? existing.followAlerts,
        achievementAlerts: body.achievementAlerts ?? existing.achievementAlerts,
        announcementAlerts: body.announcementAlerts ?? existing.announcementAlerts,
      },
    });
    return updated;
  }

  async updatePrivacy(
    userId: string,
    body: Partial<{
      isPublic: boolean;
      showActivity: boolean;
      showContests: boolean;
      showAchievements: boolean;
      showBookmarks: boolean;
      showSocialLinks: boolean;
      showCommunityActivity: boolean;
      showFollowers: boolean;
    }>,
  ) {
    const updated = await this.prisma.profile.update({
      where: { userId },
      data: {
        ...(typeof body.isPublic === "boolean" ? { isPublic: body.isPublic } : {}),
        ...(typeof body.showActivity === "boolean" ? { showActivity: body.showActivity } : {}),
        ...(typeof body.showContests === "boolean" ? { showContests: body.showContests } : {}),
        ...(typeof body.showAchievements === "boolean"
          ? { showAchievements: body.showAchievements }
          : {}),
        ...(typeof body.showBookmarks === "boolean" ? { showBookmarks: body.showBookmarks } : {}),
        ...(typeof body.showSocialLinks === "boolean"
          ? { showSocialLinks: body.showSocialLinks }
          : {}),
        ...(typeof body.showCommunityActivity === "boolean"
          ? { showCommunityActivity: body.showCommunityActivity }
          : {}),
        ...(typeof body.showFollowers === "boolean" ? { showFollowers: body.showFollowers } : {}),
      },
    });
    return {
      isPublic: updated.isPublic,
      showActivity: updated.showActivity,
      showContests: updated.showContests,
      showAchievements: updated.showAchievements,
      showBookmarks: updated.showBookmarks,
      showSocialLinks: updated.showSocialLinks,
      showCommunityActivity: updated.showCommunityActivity,
      showFollowers: updated.showFollowers,
    };
  }

  async updateCodingPreferences(
    userId: string,
    body: {
      preferredLanguage?: string;
      defaultEditorLanguage?: string;
      preferredDifficulty?: string;
      preferredTopics?: string[];
      dailyGoalMinutes?: number;
      weeklyProblemTarget?: number;
      practiceMode?: string;
    },
  ) {
    const dailyGoalMinutes =
      typeof body.dailyGoalMinutes === "number"
        ? Math.min(360, Math.max(10, Math.round(body.dailyGoalMinutes)))
        : undefined;
    const weeklyProblemTarget =
      typeof body.weeklyProblemTarget === "number"
        ? Math.min(100, Math.max(1, Math.round(body.weeklyProblemTarget)))
        : undefined;
    const preferredTopics = Array.isArray(body.preferredTopics)
      ? body.preferredTopics.map((t) => t.trim()).filter(Boolean).slice(0, 12)
      : undefined;

    await this.prisma.profile.update({
      where: { userId },
      data: {
        ...(body.preferredLanguage
          ? { preferredLanguage: body.preferredLanguage.trim().slice(0, 16) }
          : {}),
        ...(body.defaultEditorLanguage
          ? { defaultEditorLanguage: body.defaultEditorLanguage.trim().slice(0, 32) }
          : {}),
        ...(body.preferredDifficulty
          ? { preferredDifficulty: body.preferredDifficulty.trim().slice(0, 20) }
          : {}),
        ...(preferredTopics !== undefined ? { preferredTopics } : {}),
        ...(dailyGoalMinutes !== undefined ? { dailyGoalMinutes } : {}),
        ...(weeklyProblemTarget !== undefined ? { weeklyProblemTarget } : {}),
        ...(body.practiceMode
          ? { practiceMode: body.practiceMode.trim().slice(0, 32) }
          : {}),
      },
    });
    return { saved: true };
  }

  async changePassword(
    userId: string,
    body: { currentPassword?: string; newPassword?: string },
  ) {
    if (!body.currentPassword || !body.newPassword) {
      throw new BadRequestException("Current and new password are required.");
    }
    if (body.newPassword.length < 8) {
      throw new BadRequestException("New password must be at least 8 characters.");
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException("User not found.");

    const valid = await argon2
      .verify(user.passwordHash, body.currentPassword)
      .catch(() => false);
    if (!valid) {
      throw new UnauthorizedException("Current password is incorrect.");
    }

    const passwordHash = await argon2.hash(body.newPassword, {
      type: argon2.argon2id,
    });
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    return { updated: true };
  }

  async revokeSession(userId: string, sessionId: string) {
    const session = await this.prisma.session.findFirst({
      where: { id: sessionId, userId },
    });
    if (!session) throw new NotFoundException("Session not found.");
    await this.prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });
    return { revoked: true };
  }

  async logoutOtherSessions(userId: string, currentToken?: string) {
    const currentHash = currentToken ? this.hashToken(currentToken) : null;
    const result = await this.prisma.session.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(currentHash ? { NOT: { tokenHash: currentHash } } : {}),
      },
      data: { revokedAt: new Date() },
    });
    return { revokedCount: result.count };
  }

  async exportPersonalData(userId: string) {
    const [user, profile, bookmarks, submissions, posts] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          displayName: true,
          status: true,
          createdAt: true,
          lastLoginAt: true,
        },
      }),
      this.prisma.profile.findUnique({
        where: { userId },
        select: {
          username: true,
          bio: true,
          college: true,
          location: true,
          headlineRole: true,
          websiteUrl: true,
          githubUrl: true,
          linkedinUrl: true,
          preferredTopics: true,
          weeklyProblemTarget: true,
        },
      }),
      this.prisma.problemBookmark.findMany({ where: { userId } }),
      this.prisma.problemSubmission.findMany({
        where: { userId },
        take: 100,
        orderBy: { createdAt: "desc" },
        select: {
          language: true,
          verdict: true,
          createdAt: true,
        },
      }),
      this.prisma.communityPost.findMany({
        where: { authorId: userId },
        select: {
          title: true,
          topicCategory: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      exportedAt: new Date().toISOString(),
      user,
      profile,
      bookmarksCount: bookmarks.length,
      recentSubmissionsCount: submissions.length,
      communityPostsCount: posts.length,
      bookmarks,
      submissions,
      posts,
    };
  }

  async deactivateAccount(
    userId: string,
    body: { password?: string; confirmation?: string },
  ) {
    if (body.confirmation !== "DEACTIVATE") {
      throw new BadRequestException("Type DEACTIVATE to confirm.");
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException("User not found.");

    const valid = body.password
      ? await argon2.verify(user.passwordHash, body.password).catch(() => false)
      : false;
    if (!valid) {
      throw new UnauthorizedException("Password verification failed.");
    }

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { status: "SUSPENDED" },
      }),
      this.prisma.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return { deactivated: true };
  }

  async deleteAccount(
    userId: string,
    body: { password?: string; confirmation?: string },
  ) {
    if (body.confirmation !== "DELETE MY ACCOUNT") {
      throw new BadRequestException("Type DELETE MY ACCOUNT to confirm.");
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException("User not found.");

    const valid = body.password
      ? await argon2.verify(user.passwordHash, body.password).catch(() => false)
      : false;
    if (!valid) {
      throw new UnauthorizedException("Password verification failed.");
    }

    await this.prisma.user.delete({ where: { id: userId } });
    return { deleted: true };
  }
}
