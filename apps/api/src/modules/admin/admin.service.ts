import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import * as argon2 from "argon2";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { getPrismaClient } from "@algoarenaai/database";
import {
  PLATFORM_ROLES,
  ROLE_PERMISSION_MATRIX,
  canAssignRole,
  hasAnyPrivilegedRole,
  type PlatformRole,
} from "./admin-rbac.utils.js";

const LOGIN_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;

@Injectable()
export class AdminService {
  private readonly prisma = getPrismaClient();
  private rbacSeeded = false;
  private readonly failedAttempts = new Map<
    string,
    { count: number; lockedUntil: number }
  >();

  private sha256(val: string): string {
    return createHash("sha256").update(val).digest("hex");
  }

  private async logAudit(params: {
    actorId?: string | null;
    action: string;
    targetType?: string;
    targetId?: string;
    ipAddress?: string;
    metadata?: Record<string, unknown>;
  }) {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorId: params.actorId ?? null,
          action: params.action.slice(0, 120),
          targetType: params.targetType?.slice(0, 100) ?? null,
          targetId: params.targetId?.slice(0, 120) ?? null,
          ipAddress: params.ipAddress?.slice(0, 45) ?? null,
          metadata: (params.metadata ?? {}) as unknown as object,
        },
      });
    } catch {
      // Never crash primary flow on audit write failure
    }
  }

  async ensureRbacCatalog(force = false) {
    if (this.rbacSeeded && !force) {
      return { seeded: true, roles: PLATFORM_ROLES };
    }

    await this.prisma.role.createMany({
      data: PLATFORM_ROLES.map((code) => ({
        code,
        name: code.replace(/_/g, " "),
        description: `System role: ${code}`,
        isSystem: true,
      })),
      skipDuplicates: true,
    });

    const allPermCodes = Array.from(
      new Set(Object.values(ROLE_PERMISSION_MATRIX).flat()),
    );
    await this.prisma.permission.createMany({
      data: allPermCodes.map((code) => ({
        code,
        description: `Permission: ${code}`,
      })),
      skipDuplicates: true,
    });

    const [roles, perms] = await Promise.all([
      this.prisma.role.findMany({ select: { id: true, code: true } }),
      this.prisma.permission.findMany({ select: { id: true, code: true } }),
    ]);
    const roleMap = new Map(roles.map((r) => [r.code, r.id]));
    const permMap = new Map(perms.map((p) => [p.code, p.id]));

    const links: Array<{ roleId: string; permissionId: string }> = [];
    for (const roleCode of PLATFORM_ROLES) {
      const roleId = roleMap.get(roleCode);
      if (!roleId) continue;
      for (const permCode of ROLE_PERMISSION_MATRIX[roleCode] ?? []) {
        const permissionId = permMap.get(permCode);
        if (permissionId) {
          links.push({ roleId, permissionId });
        }
      }
    }

    if (links.length > 0) {
      await this.prisma.rolePermission.createMany({
        data: links,
        skipDuplicates: true,
      });
    }

    this.rbacSeeded = true;
    return { seeded: true, roles: PLATFORM_ROLES };
  }

  async adminLogin(params: {
    email?: string;
    password?: string;
    mfaCode?: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const email = (params.email ?? "").trim().toLowerCase();
    const password = params.password ?? "";
    if (!email || !password) {
      throw new BadRequestException("Email and password are required.");
    }

    const now = Date.now();
    const lockState = this.failedAttempts.get(email);
    if (lockState && lockState.lockedUntil > now) {
      await this.logAudit({
        action: "ADMIN_LOGIN_LOCKED",
        targetType: "User",
        targetId: email,
        ipAddress: params.ipAddress,
        metadata: { reason: "Too many failed attempts" },
      });
      throw new HttpException(
        "Admin account temporarily locked due to failed login attempts. Try again later.",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { email },
      include: {
        roles: { include: { role: true } },
      },
    });

    const recordFailure = async (reason: string) => {
      const prev = this.failedAttempts.get(email) ?? { count: 0, lockedUntil: 0 };
      const count = prev.count + 1;
      const lockedUntil =
        count >= MAX_FAILED_ATTEMPTS ? now + LOGIN_ATTEMPT_WINDOW_MS : 0;
      this.failedAttempts.set(email, { count, lockedUntil });
      await this.logAudit({
        actorId: user?.id ?? null,
        action: "ADMIN_LOGIN_FAILED",
        targetType: "User",
        targetId: user?.id ?? email,
        ipAddress: params.ipAddress,
        metadata: { reason, attempts: count },
      });
    };

    if (!user) {
      await recordFailure("User not found");
      throw new UnauthorizedException("Invalid administrative credentials.");
    }

    const passwordValid = await argon2
      .verify(user.passwordHash, password)
      .catch(() => false);
    if (!passwordValid) {
      await recordFailure("Invalid password");
      throw new UnauthorizedException("Invalid administrative credentials.");
    }

    if (user.status === "SUSPENDED") {
      await recordFailure("Account suspended");
      throw new ForbiddenException("This account is suspended.");
    }

    const roleCodes = user.roles.map((r) => r.role.code);
    if (!hasAnyPrivilegedRole(roleCodes)) {
      await recordFailure("Non-privileged role attempted admin login");
      throw new ForbiddenException(
        "Access denied: this account does not hold administrative privileges.",
      );
    }

    const requiredMfa = process.env.ADMIN_MFA_CODE;
    if (requiredMfa) {
      const providedBuf = Buffer.from(params.mfaCode ?? "", "utf8");
      const requiredBuf = Buffer.from(requiredMfa, "utf8");
      const mfaMatches =
        providedBuf.length === requiredBuf.length &&
        timingSafeEqual(providedBuf, requiredBuf);
      if (!mfaMatches) {
        await recordFailure("Invalid MFA verification code");
        throw new UnauthorizedException("Invalid MFA verification code.");
      }
    }

    this.failedAttempts.delete(email);

    const rawToken = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000); // 8h admin session

    await this.prisma.$transaction([
      this.prisma.session.create({
        data: {
          userId: user.id,
          tokenHash: this.sha256(rawToken),
          userAgent: params.userAgent?.slice(0, 500) ?? "Admin Control Center",
          ipAddress: params.ipAddress?.slice(0, 45) ?? null,
          expiresAt,
        },
      }),
      this.prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      }),
    ]);

    await this.logAudit({
      actorId: user.id,
      action: "ADMIN_LOGIN_SUCCESS",
      targetType: "Session",
      targetId: user.id,
      ipAddress: params.ipAddress,
      metadata: { roles: roleCodes, mfaChecked: Boolean(requiredMfa) },
    });

    return {
      rawToken,
      expiresAt,
      user: {
        id: user.id,
        displayName: user.displayName,
        roles: roleCodes,
      },
    };
  }

  async getOverviewDashboard() {
    const now = new Date();
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const dbStart = Date.now();
    await this.prisma.$queryRaw`SELECT 1`;
    const dbLatencyMs = Date.now() - dbStart;

    const [
      totalUsers,
      newRegistrations7d,
      dauRows,
      wauRows,
      mauRows,
      publishedProblems,
      totalSubmissions,
      acceptedSubmissions,
      pendingReviews,
      activeContests,
      openReports,
      failedAiJobs,
      pendingExecutionJobs,
      recentAuditLogs,
      problemsByDifficulty,
      recentSubmissionsTrend,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { createdAt: { gte: weekAgo } } }),
      this.prisma.problemSubmission.findMany({
        where: { createdAt: { gte: dayAgo } },
        distinct: ["userId"],
        select: { userId: true },
      }),
      this.prisma.problemSubmission.findMany({
        where: { createdAt: { gte: weekAgo } },
        distinct: ["userId"],
        select: { userId: true },
      }),
      this.prisma.problemSubmission.findMany({
        where: { createdAt: { gte: monthAgo } },
        distinct: ["userId"],
        select: { userId: true },
      }),
      this.prisma.problem.count({ where: { status: "PUBLISHED" } }),
      this.prisma.problemSubmission.count(),
      this.prisma.problemSubmission.count({ where: { verdict: "ACCEPTED" } }),
      this.prisma.problem.count({ where: { status: "IN_REVIEW" } }),
      this.prisma.contest.count({
        where: {
          status: "PUBLISHED",
          startsAt: { lte: now },
          endsAt: { gte: now },
        },
      }),
      this.prisma.communityReport.count({ where: { status: "OPEN" } }),
      this.prisma.aiJob.count({ where: { status: "FAILED" } }),
      this.prisma.executionJob.count({ where: { status: "QUEUED" } }),
      this.prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          actor: { select: { id: true, displayName: true } },
        },
      }),
      this.prisma.problemVersion.groupBy({
        by: ["difficulty"],
        _count: { id: true },
      }),
      this.prisma.problemSubmission.findMany({
        where: { createdAt: { gte: weekAgo } },
        select: { createdAt: true, verdict: true },
      }),
    ]);

    return {
      kpis: {
        totalUsers,
        dailyActiveUsers: dauRows.length,
        weeklyActiveUsers: wauRows.length,
        monthlyActiveUsers: mauRows.length,
        newRegistrations7d,
        publishedProblems,
        totalSubmissions,
        acceptanceRate:
          totalSubmissions > 0
            ? Number(((acceptedSubmissions / totalSubmissions) * 100).toFixed(1))
            : 0,
        pendingReviews,
        activeContests,
        openReports,
      },
      operational: {
        apiStatus: "healthy",
        dbConnected: true,
        dbLatencyMs,
        failedAiJobs,
        pendingExecutionJobs,
        pendingReviews,
        uptimeSec: Math.round(process.uptime()),
      },
      difficultyBreakdown: problemsByDifficulty.map((d) => ({
        difficulty: d.difficulty,
        count: d._count.id,
      })),
      recentSubmissionsCount7d: recentSubmissionsTrend.length,
      recentAuditLogs,
    };
  }

  async listUsers(
    actorRoles: string[],
    query: {
      search?: string;
      role?: string;
      status?: string;
      verified?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const canSeeEmail =
      actorRoles.includes("ADMIN") || actorRoles.includes("SUPER_ADMIN");
    const page = Math.max(1, Number(query.page ?? 1));
    const limit = Math.min(50, Math.max(1, Number(query.limit ?? 20)));

    const where: Record<string, unknown> = {};
    if (query.status && query.status !== "ALL") {
      where.status = query.status;
    }
    if (query.verified === "true") {
      where.emailVerifiedAt = { not: null };
    } else if (query.verified === "false") {
      where.emailVerifiedAt = null;
    }
    if (query.role && query.role !== "ALL") {
      where.roles = { some: { role: { code: query.role } } };
    }
    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { displayName: { contains: q, mode: "insensitive" } },
        ...(canSeeEmail
          ? [{ email: { contains: q, mode: "insensitive" } }]
          : []),
        { profile: { username: { contains: q, mode: "insensitive" } } },
        ...(/^[0-9a-f-]{36}$/i.test(q) ? [{ id: q }] : []),
      ];
    }

    const [total, users] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          displayName: true,
          email: canSeeEmail,
          status: true,
          emailVerifiedAt: true,
          lastLoginAt: true,
          createdAt: true,
          profile: { select: { username: true } },
          roles: { include: { role: { select: { code: true } } } },
          gamification: { select: { rating: true } },
          _count: {
            select: {
              problemSubmissions: true,
              sessions: true,
            },
          },
        },
      }),
    ]);

    return {
      total,
      page,
      limit,
      users: users.map((u) => ({
        id: u.id,
        username: u.profile?.username ?? u.id.slice(0, 8),
        displayName: u.displayName,
        email: canSeeEmail ? u.email : undefined,
        status: u.status,
        emailVerified: Boolean(u.emailVerifiedAt),
        roles: u.roles.map((r) => r.role.code),
        rating: u.gamification?.rating ?? null,
        totalSubmissions: u._count.problemSubmissions,
        lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
        createdAt: u.createdAt.toISOString(),
      })),
    };
  }

  async getUserDetail(actorId: string, actorRoles: string[], targetUserId: string) {
    const canSeeEmail =
      actorRoles.includes("ADMIN") || actorRoles.includes("SUPER_ADMIN");

    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: {
        id: true,
        displayName: true,
        email: canSeeEmail,
        status: true,
        emailVerifiedAt: true,
        lastLoginAt: true,
        createdAt: true,
        profile: {
          select: {
            username: true,
            bio: true,
            college: true,
            location: true,
            headlineRole: true,
            isPublic: true,
          },
        },
        roles: { include: { role: { select: { code: true, name: true } } } },
        gamification: true,
      },
    });
    if (!user) throw new NotFoundException("User not found.");

    const [
      submissions,
      contestRegistrations,
      posts,
      sessions,
      reports,
      restrictions,
      audits,
    ] = await Promise.all([
      this.prisma.problemSubmission.findMany({
        where: { userId: targetUserId },
        orderBy: { createdAt: "desc" },
        take: 25,
        select: {
          id: true,
          language: true,
          verdict: true,
          executionTimeMs: true,
          createdAt: true,
          problem: { select: { slug: true } },
        },
      }),
      this.prisma.contestRegistration.findMany({
        where: { userId: targetUserId },
        include: { contest: { select: { slug: true, title: true, startsAt: true } } },
        take: 15,
      }),
      this.prisma.communityPost.findMany({
        where: { authorId: targetUserId },
        orderBy: { createdAt: "desc" },
        take: 15,
        select: { id: true, title: true, topicCategory: true, status: true, createdAt: true },
      }),
      this.prisma.session.findMany({
        where: { userId: targetUserId, revokedAt: null },
        orderBy: { createdAt: "desc" },
        select: { id: true, userAgent: true, ipAddress: true, createdAt: true, expiresAt: true },
      }),
      this.prisma.communityReport.findMany({
        where: { OR: [{ reporterId: targetUserId }, { targetId: targetUserId }] },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
      this.prisma.accountRestriction.findMany({
        where: { userId: targetUserId },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      this.prisma.auditLog.findMany({
        where: { targetId: targetUserId },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

    await this.logAudit({
      actorId,
      action: "ADMIN_VIEW_USER_DETAIL",
      targetType: "User",
      targetId: targetUserId,
    });

    return {
      user: {
        ...user,
        roles: user.roles.map((r) => r.role.code),
      },
      codingStats: {
        totalSubmissions: submissions.length,
        acceptedSubmissions: submissions.filter((s) => s.verdict === "ACCEPTED").length,
        rating: user.gamification?.rating ?? 1200,
        totalXp: user.gamification?.totalXp ?? 0,
      },
      submissions,
      contestRegistrations,
      communityPosts: posts,
      activeSessions: sessions,
      reports,
      restrictions,
      auditHistory: audits,
    };
  }

  async performUserAction(
    actorId: string,
    targetUserId: string,
    body: { action?: string; reason?: string },
  ) {
    const reason = (body.reason ?? "").trim();
    if (reason.length < 3) {
      throw new BadRequestException("An administrative reason is required.");
    }
    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
    });
    if (!target) throw new NotFoundException("User not found.");

    const action = (body.action ?? "").toUpperCase();
    const prevState: string = target.status;
    let newState: string = prevState;

    if (action === "VERIFY") {
      await this.prisma.user.update({
        where: { id: targetUserId },
        data: { emailVerifiedAt: new Date(), status: "ACTIVE" },
      });
      newState = "ACTIVE (VERIFIED)";
    } else if (action === "SUSPEND" || action === "RESTRICT") {
      await this.prisma.$transaction([
        this.prisma.user.update({
          where: { id: targetUserId },
          data: { status: "SUSPENDED" },
        }),
        this.prisma.session.updateMany({
          where: { userId: targetUserId, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
      ]);
      newState = "SUSPENDED";
    } else if (action === "RESTORE") {
      await this.prisma.user.update({
        where: { id: targetUserId },
        data: { status: "ACTIVE" },
      });
      newState = "ACTIVE";
    } else if (action === "REVOKE_SESSIONS") {
      await this.prisma.session.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      newState = "SESSIONS_REVOKED";
    } else if (action === "NOTE") {
      newState = prevState;
    } else {
      throw new BadRequestException("Unsupported account action.");
    }

    const restriction = await this.prisma.accountRestriction.create({
      data: {
        userId: targetUserId,
        actorId,
        actionType: action,
        reason: reason.slice(0, 500),
        previousState: prevState,
        newState,
      },
    });

    await this.logAudit({
      actorId,
      action: `ADMIN_USER_${action}`,
      targetType: "User",
      targetId: targetUserId,
      metadata: { reason, previousState: prevState, newState },
    });

    return { ok: true, restriction };
  }

  async updateUserRole(
    actorId: string,
    actorRoles: string[],
    targetUserId: string,
    body: { roleCode?: string; assign?: boolean; reason?: string },
  ) {
    const roleCode = (body.roleCode ?? "").toUpperCase();
    const check = canAssignRole({
      actorRoles,
      actorId,
      targetUserId,
      targetRole: roleCode,
    });
    if (!check.allowed) {
      throw new ForbiddenException(check.reason);
    }

    await this.ensureRbacCatalog();
    const role = await this.prisma.role.findUnique({ where: { code: roleCode } });
    if (!role) throw new NotFoundException("Role not found.");

    if (body.assign !== false) {
      await this.prisma.userRole.upsert({
        where: { userId_roleId: { userId: targetUserId, roleId: role.id } },
        update: {},
        create: {
          userId: targetUserId,
          roleId: role.id,
          assignedBy: actorId,
        },
      });
    } else {
      await this.prisma.userRole.deleteMany({
        where: { userId: targetUserId, roleId: role.id },
      });
    }

    await this.logAudit({
      actorId,
      action: body.assign !== false ? "ADMIN_ROLE_ASSIGNED" : "ADMIN_ROLE_REVOKED",
      targetType: "User",
      targetId: targetUserId,
      metadata: { roleCode, reason: body.reason ?? "Admin role update" },
    });

    return { updated: true, roleCode };
  }

  async listSubmissions(query: { verdict?: string; page?: number; limit?: number }) {
    const page = Math.max(1, Number(query.page ?? 1));
    const limit = Math.min(50, Math.max(1, Number(query.limit ?? 25)));
    const where: Record<string, unknown> = {};
    if (query.verdict && query.verdict !== "ALL") {
      where.verdict = query.verdict;
    }

    const [total, items] = await Promise.all([
      this.prisma.problemSubmission.count({ where }),
      this.prisma.problemSubmission.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          language: true,
          verdict: true,
          executionTimeMs: true,
          memoryKb: true,
          passedTestCases: true,
          totalTestCases: true,
          createdAt: true,
          user: { select: { id: true, displayName: true } },
          problem: { select: { slug: true } },
        },
      }),
    ]);

    return { total, page, limit, submissions: items };
  }

  async rejudgeSubmission(actorId: string, submissionId: string) {
    const sub = await this.prisma.problemSubmission.findUnique({
      where: { id: submissionId },
    });
    if (!sub) throw new NotFoundException("Submission not found.");

    await this.logAudit({
      actorId,
      action: "ADMIN_SUBMISSION_REJUDGE",
      targetType: "ProblemSubmission",
      targetId: submissionId,
      metadata: { previousVerdict: sub.verdict },
    });

    return { queued: true, submissionId };
  }

  async listModerationReports(status?: string) {
    return this.prisma.communityReport.findMany({
      where: status && status !== "ALL" ? { status } : {},
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  }

  async resolveModerationReport(
    actorId: string,
    reportId: string,
    action: "DISMISSED" | "HIDE_CONTENT",
  ) {
    const report = await this.prisma.communityReport.findUnique({
      where: { id: reportId },
    });
    if (!report) throw new NotFoundException("Report not found.");

    if (action === "HIDE_CONTENT" && report.targetType === "POST") {
      await this.prisma.communityPost.updateMany({
        where: { id: report.targetId },
        data: { status: "HIDDEN" },
      });
    }

    const updated = await this.prisma.communityReport.update({
      where: { id: reportId },
      data: {
        status: action === "HIDE_CONTENT" ? "RESOLVED_HIDDEN" : "DISMISSED",
        reviewedBy: actorId,
      },
    });

    await this.logAudit({
      actorId,
      action: `ADMIN_REPORT_${action}`,
      targetType: "CommunityReport",
      targetId: reportId,
    });

    return updated;
  }

  async getAiMonitoring() {
    const [totalJobs, failedJobs, completedJobs, recentJobs, executionJobs] =
      await Promise.all([
        this.prisma.aiJob.count(),
        this.prisma.aiJob.count({ where: { status: "FAILED" } }),
        this.prisma.aiJob.count({ where: { status: "COMPLETED" } }),
        this.prisma.aiJob.findMany({
          orderBy: { createdAt: "desc" },
          take: 20,
          select: {
            id: true,
            status: true,
            provider: true,
            model: true,
            createdAt: true,
          },
        }),
        this.prisma.executionJob.groupBy({
          by: ["status"],
          _count: { id: true },
        }),
      ]);

    return {
      aiConfigured: Boolean(process.env.AI_API_KEY),
      totalJobs,
      failedJobs,
      completedJobs,
      recentJobs,
      executionQueue: executionJobs.map((e) => ({
        status: e.status,
        count: e._count.id,
      })),
    };
  }

  async listRolesAndPermissions() {
    await this.ensureRbacCatalog();
    return this.prisma.role.findMany({
      orderBy: { code: "asc" },
      include: {
        permissions: { include: { permission: true } },
        _count: { select: { users: true } },
      },
    });
  }

  async listAnnouncements() {
    return this.prisma.platformAnnouncement.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
    });
  }

  async createAnnouncement(
    actorId: string,
    body: { title?: string; content?: string; audience?: string; status?: string },
  ) {
    const title = (body.title ?? "").trim();
    const content = (body.content ?? "").trim();
    if (title.length < 3 || content.length < 5) {
      throw new BadRequestException("Title and content are required.");
    }
    const status = body.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
    const ann = await this.prisma.platformAnnouncement.create({
      data: {
        authorId: actorId,
        title: title.slice(0, 180),
        content: content.slice(0, 4000),
        audience: (body.audience || "ALL").slice(0, 40),
        status,
        publishedAt: status === "PUBLISHED" ? new Date() : null,
      },
    });
    await this.logAudit({
      actorId,
      action: "ADMIN_ANNOUNCEMENT_CREATED",
      targetType: "PlatformAnnouncement",
      targetId: ann.id,
    });
    return ann;
  }

  async getPlatformSettings() {
    const rows = await this.prisma.platformSetting.findMany();
    const map: Record<string, unknown> = {
      publicRegistrationEnabled: true,
      maintenanceMode: false,
      defaultSupportedLanguages: ["C++", "Python", "Java", "JavaScript"],
      contestPublishingEnabled: true,
      problemAutoPublishBlocked: true,
    };
    for (const r of rows) {
      map[r.key] = r.valueJson;
    }
    return map;
  }

  async updatePlatformSettings(
    actorId: string,
    actorRoles: string[],
    body: Record<string, unknown>,
  ) {
    if (!actorRoles.includes("SUPER_ADMIN")) {
      throw new ForbiddenException(
        "Only SUPER_ADMIN can modify critical platform settings.",
      );
    }

    const allowedKeys = [
      "publicRegistrationEnabled",
      "maintenanceMode",
      "defaultSupportedLanguages",
      "contestPublishingEnabled",
      "problemAutoPublishBlocked",
    ];

    for (const key of allowedKeys) {
      if (key in body) {
        await this.prisma.platformSetting.upsert({
          where: { key },
          update: {
            valueJson: body[key] as object,
            updatedBy: actorId,
          },
          create: {
            key,
            valueJson: body[key] as object,
            updatedBy: actorId,
          },
        });
      }
    }

    await this.logAudit({
      actorId,
      action: "SUPER_ADMIN_PLATFORM_SETTINGS_UPDATED",
      targetType: "PlatformSetting",
      metadata: { keys: Object.keys(body).filter((k) => allowedKeys.includes(k)) },
    });

    return this.getPlatformSettings();
  }

  async listAuditLogs(limit = 50) {
    return this.prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: Math.min(100, Math.max(1, limit)),
      include: {
        actor: { select: { id: true, displayName: true } },
      },
    });
  }

  async getSecurityOverview() {
    const [failedLogins, activeSessions, recentAudits] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { action: { in: ["ADMIN_LOGIN_FAILED", "ADMIN_LOGIN_LOCKED"] } },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      this.prisma.session.count({
        where: { revokedAt: null, expiresAt: { gt: new Date() } },
      }),
      this.prisma.auditLog.count(),
    ]);

    return {
      mfaConfigured: Boolean(process.env.ADMIN_MFA_CODE),
      activeSessions,
      totalAuditRecords: recentAudits,
      recentFailedAdminLogins: failedLogins,
    };
  }

  async provisionAdminAccount(
    actorId: string,
    actorRoles: string[],
    body: {
      email?: string;
      displayName?: string;
      password?: string;
      roleCode?: string;
    },
  ) {
    if (!actorRoles.includes("SUPER_ADMIN")) {
      throw new ForbiddenException(
        "Only SUPER_ADMIN can provision new admin accounts.",
      );
    }

    const email = (body.email ?? "").trim().toLowerCase();
    const displayName = (body.displayName ?? "").trim();
    const password = body.password ?? "";
    const roleCode = (body.roleCode ?? "ADMIN").toUpperCase();

    if (!email || !email.includes("@")) {
      throw new BadRequestException("Valid email is required.");
    }
    if (!(PLATFORM_ROLES as readonly string[]).includes(roleCode)) {
      throw new BadRequestException("Invalid role code.");
    }

    await this.ensureRbacCatalog();
    const role = await this.prisma.role.findUnique({ where: { code: roleCode } });
    if (!role) throw new NotFoundException("Role not found.");

    let user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      if (displayName.length < 2 || password.length < 8) {
        throw new BadRequestException(
          "Display name (min 2 chars) and password (min 8 chars) are required for a new account.",
        );
      }
      const passwordHash = await argon2.hash(password, {
        type: argon2.argon2id,
      });
      user = await this.prisma.user.create({
        data: {
          email,
          displayName: displayName.slice(0, 100),
          passwordHash,
          status: "ACTIVE",
          emailVerifiedAt: new Date(),
        },
      });
    }

    await this.prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: role.id } },
      update: {},
      create: {
        userId: user.id,
        roleId: role.id,
        assignedBy: actorId,
      },
    });

    await this.logAudit({
      actorId,
      action: "SUPER_ADMIN_PROVISIONED_ADMIN",
      targetType: "User",
      targetId: user.id,
      metadata: { email, roleCode },
    });

    return {
      provisioned: true,
      userId: user.id,
      email: user.email,
      roleCode,
    };
  }

  async updateAccountEmail(
    actorId: string,
    actorRoles: string[],
    targetUserId: string,
    newEmailInput?: string,
  ) {
    if (!actorRoles.includes("SUPER_ADMIN")) {
      throw new ForbiddenException(
        "Only SUPER_ADMIN can change administrative login emails.",
      );
    }

    const newEmail = (newEmailInput ?? "").trim().toLowerCase();
    if (!newEmail || !newEmail.includes("@")) {
      throw new BadRequestException("Valid new email is required.");
    }

    const existingTarget = await this.prisma.user.findUnique({
      where: { id: targetUserId },
    });
    if (!existingTarget) throw new NotFoundException("User not found.");

    const conflict = await this.prisma.user.findFirst({
      where: { email: newEmail, NOT: { id: targetUserId } },
    });
    if (conflict) {
      throw new BadRequestException("That email is already in use.");
    }

    await this.prisma.user.update({
      where: { id: targetUserId },
      data: { email: newEmail, emailVerifiedAt: new Date() },
    });

    await this.logAudit({
      actorId,
      action: "SUPER_ADMIN_UPDATED_LOGIN_EMAIL",
      targetType: "User",
      targetId: targetUserId,
      metadata: {
        previousEmail: existingTarget.email,
        newEmail,
      },
    });

    return { updated: true, email: newEmail };
  }

  async toggleRolePermission(
    actorId: string,
    actorRoles: string[],
    roleCodeInput: string,
    permissionCodeInput: string,
    grant: boolean,
  ) {
    if (!actorRoles.includes("SUPER_ADMIN")) {
      throw new ForbiddenException(
        "Only SUPER_ADMIN can modify role permissions.",
      );
    }

    const roleCode = roleCodeInput.trim().toUpperCase();
    const permCode = permissionCodeInput.trim();
    if (roleCode === "SUPER_ADMIN") {
      throw new ForbiddenException(
        "SUPER_ADMIN permissions are locked and cannot be removed.",
      );
    }

    await this.ensureRbacCatalog();
    const [role, perm] = await Promise.all([
      this.prisma.role.findUnique({ where: { code: roleCode } }),
      this.prisma.permission.findUnique({ where: { code: permCode } }),
    ]);
    if (!role || !perm) {
      throw new NotFoundException("Role or permission not found.");
    }

    if (grant) {
      await this.prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: role.id, permissionId: perm.id },
        },
        update: {},
        create: { roleId: role.id, permissionId: perm.id },
      });
    } else {
      await this.prisma.rolePermission.deleteMany({
        where: { roleId: role.id, permissionId: perm.id },
      });
    }

    await this.logAudit({
      actorId,
      action: grant
        ? "SUPER_ADMIN_PERMISSION_GRANTED"
        : "SUPER_ADMIN_PERMISSION_REVOKED",
      targetType: "Role",
      targetId: roleCode,
      metadata: { permission: permCode, grant },
    });

    return { updated: true, roleCode, permission: permCode, grant };
  }

  async getTestSuitesOverview() {
    const [
      totalTestCases,
      sampleTestCases,
      hiddenTestCases,
      aiTestSuiteCount,
      executionQueue,
      recentExecutionJobs,
      problemsWithSuites,
    ] = await Promise.all([
      this.prisma.problemTestCase.count(),
      this.prisma.problemTestCase.count({ where: { visibility: "SAMPLE" } }),
      this.prisma.problemTestCase.count({ where: { visibility: "HIDDEN" } }),
      this.prisma.problemTestSuite.count(),
      this.prisma.executionJob.groupBy({
        by: ["status"],
        _count: { id: true },
      }),
      this.prisma.executionJob.findMany({
        orderBy: { createdAt: "desc" },
        take: 15,
        select: {
          id: true,
          kind: true,
          status: true,
          language: true,
          createdAt: true,
          problem: { select: { slug: true } },
        },
      }),
      this.prisma.problem.findMany({
        where: { publishedVersionId: { not: null } },
        orderBy: { publishedAt: "desc" },
        take: 25,
        select: {
          id: true,
          slug: true,
          status: true,
          publishedVersion: {
            select: {
              title: true,
              difficulty: true,
              _count: { select: { testCases: true, examples: true } },
            },
          },
        },
      }),
    ]);

    return {
      totalTestCases,
      sampleTestCases,
      hiddenTestCases,
      aiTestSuiteCount,
      executionQueue: executionQueue.map((e) => ({
        status: e.status,
        count: e._count.id,
      })),
      recentExecutionJobs,
      problemsWithSuites: problemsWithSuites.map((p) => ({
        id: p.id,
        slug: p.slug,
        status: p.status,
        title: p.publishedVersion?.title ?? p.slug,
        difficulty: p.publishedVersion?.difficulty ?? "CORE",
        testCaseCount: p.publishedVersion?._count.testCases ?? 0,
        exampleCount: p.publishedVersion?._count.examples ?? 0,
      })),
    };
  }

  async getProblemReviewsOverview(statusFilter?: string) {
    const where: Record<string, unknown> = {};
    if (statusFilter && statusFilter !== "ALL") {
      where.reviewStatus = statusFilter;
    }

    const [byStatus, byReviewStatus, aiVariantCount, aiPendingCount, problems] =
      await Promise.all([
        this.prisma.problem.groupBy({
          by: ["status"],
          _count: { id: true },
        }),
        this.prisma.problem.groupBy({
          by: ["reviewStatus"],
          _count: { id: true },
        }),
        this.prisma.problemVariant.count(),
        this.prisma.problemVariant.count({
          where: { reviewStatus: "PENDING_REVIEW" },
        }),
        this.prisma.problem.findMany({
          where,
          orderBy: [{ updatedAt: "desc" }],
          take: 50,
          select: {
            id: true,
            slug: true,
            status: true,
            visibility: true,
            reviewStatus: true,
            submittedAt: true,
            reviewedAt: true,
            publishedAt: true,
            reviewNote: true,
            author: { select: { email: true, displayName: true } },
            publishedVersion: {
              select: { title: true, difficulty: true },
            },
            versions: {
              orderBy: { versionNumber: "desc" },
              take: 1,
              select: { title: true, difficulty: true },
            },
          },
        }),
      ]);

    return {
      statusCounts: Object.fromEntries(byStatus.map((s) => [s.status, s._count.id])),
      reviewStatusCounts: Object.fromEntries(
        byReviewStatus.map((r) => [r.reviewStatus, r._count.id]),
      ),
      aiVariantCount,
      aiPendingCount,
      problems: problems.map((p) => {
        const latest = p.publishedVersion ?? p.versions[0];
        return {
          id: p.id,
          slug: p.slug,
          title: latest?.title ?? p.slug,
          difficulty: latest?.difficulty ?? "CORE",
          status: p.status,
          visibility: p.visibility,
          reviewStatus: p.reviewStatus,
          submittedAt: p.submittedAt,
          reviewedAt: p.reviewedAt,
          publishedAt: p.publishedAt,
          reviewNote: p.reviewNote,
          authorEmail: p.author.email,
        };
      }),
    };
  }

  async listAdminProblems(query: {
    search?: string;
    difficulty?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 20));
    const search = query.search?.trim();
    const difficulty = query.difficulty?.trim().toUpperCase();
    const status = query.status?.trim().toUpperCase();

    const where: Record<string, unknown> = {};
    if (status && status !== "ALL") {
      where.status = status;
    }
    if (search || (difficulty && difficulty !== "ALL")) {
      where.versions = {
        some: {
          ...(difficulty && difficulty !== "ALL" ? { difficulty } : {}),
          ...(search
            ? {
                title: { contains: search, mode: "insensitive" },
              }
            : {}),
        },
      };
    }

    const [total, records] = await Promise.all([
      this.prisma.problem.count({ where }),
      this.prisma.problem.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          slug: true,
          status: true,
          visibility: true,
          reviewStatus: true,
          publishedAt: true,
          publishedVersion: {
            select: {
              title: true,
              difficulty: true,
              _count: {
                select: {
                  testCases: true,
                  examples: true,
                  referenceSolutions: true,
                  hints: true,
                },
              },
              topics: { select: { topic: { select: { name: true } } } },
            },
          },
          versions: {
            orderBy: { versionNumber: "desc" },
            take: 1,
            select: {
              title: true,
              difficulty: true,
              _count: {
                select: {
                  testCases: true,
                  examples: true,
                  referenceSolutions: true,
                  hints: true,
                },
              },
              topics: { select: { topic: { select: { name: true } } } },
            },
          },
        },
      }),
    ]);

    return {
      items: records.map((p) => {
        const ver = p.publishedVersion ?? p.versions[0];
        return {
          id: p.id,
          slug: p.slug,
          title: ver?.title ?? p.slug,
          difficulty: ver?.difficulty ?? "CORE",
          status: p.status,
          visibility: p.visibility,
          reviewStatus: p.reviewStatus,
          publishedAt: p.publishedAt,
          testCaseCount: ver?._count.testCases ?? 0,
          exampleCount: ver?._count.examples ?? 0,
          referenceSolutionCount: ver?._count.referenceSolutions ?? 0,
          hintCount: ver?._count.hints ?? 0,
          topics: ver?.topics.map((t) => t.topic.name) ?? [],
        };
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getAdminProblemDetail(problemId: string) {
    const problem = await this.prisma.problem.findUnique({
      where: { id: problemId },
      include: {
        publishedVersion: {
          include: {
            constraints: { orderBy: { sortOrder: "asc" } },
            examples: { orderBy: { sortOrder: "asc" } },
            testCases: { orderBy: { sortOrder: "asc" } },
            referenceSolutions: { orderBy: { createdAt: "asc" } },
            hints: { orderBy: { sortOrder: "asc" } },
          },
        },
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 1,
          include: {
            constraints: { orderBy: { sortOrder: "asc" } },
            examples: { orderBy: { sortOrder: "asc" } },
            testCases: { orderBy: { sortOrder: "asc" } },
            referenceSolutions: { orderBy: { createdAt: "asc" } },
            hints: { orderBy: { sortOrder: "asc" } },
          },
        },
      },
    });

    if (!problem) {
      throw new NotFoundException("Problem not found.");
    }

    const version = problem.publishedVersion ?? problem.versions[0];
    if (!version) {
      throw new NotFoundException("Problem version not found.");
    }

    return {
      id: problem.id,
      status: problem.status,
      reviewStatus: problem.reviewStatus,
      payload: {
        slug: problem.slug,
        title: version.title,
        statement: version.statement,
        inputFormat: version.inputFormat,
        outputFormat: version.outputFormat,
        difficulty: version.difficulty,
        visibility: problem.visibility,
        timeLimitMs: version.timeLimitMs,
        memoryLimitMb: version.memoryLimitMb,
        constraints: version.constraints.map((c) => ({
          label: c.label,
          description: c.description,
        })),
        examples: version.examples.map((ex) => ({
          input: ex.input,
          output: ex.output,
          ...(ex.explanation ? { explanation: ex.explanation } : {}),
        })),
        testCases: version.testCases.map((tc) => ({
          input: tc.input,
          expectedOutput: tc.expectedOutput,
          visibility: tc.visibility,
        })),
        referenceSolutions: version.referenceSolutions.map((sol) => ({
          language: sol.language,
          sourceCode: sol.sourceCode,
          ...(sol.timeComplexity ? { timeComplexity: sol.timeComplexity } : {}),
          ...(sol.spaceComplexity ? { spaceComplexity: sol.spaceComplexity } : {}),
        })),
        hints: version.hints.map((h) => h.content),
      },
    };
  }
}
