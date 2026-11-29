export const PLATFORM_ROLES = [
  "GUEST",
  "USER",
  "VERIFIED_USER",
  "MODERATOR",
  "PROBLEM_SETTER",
  "REVIEWER",
  "ADMIN",
  "SUPER_ADMIN",
] as const;

export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export const PRIVILEGED_ADMIN_ROLES: readonly PlatformRole[] = [
  "MODERATOR",
  "PROBLEM_SETTER",
  "REVIEWER",
  "ADMIN",
  "SUPER_ADMIN",
];

export const ROLE_PERMISSION_MATRIX: Record<PlatformRole, string[]> = {
  GUEST: ["public.read"],
  USER: [
    "public.read",
    "problem.solve",
    "submission.create",
    "contest.join",
    "profile.manage_own",
    "bookmarks.manage_own",
    "community.participate",
    "ai.use",
  ],
  VERIFIED_USER: [
    "public.read",
    "problem.solve",
    "submission.create",
    "contest.join",
    "profile.manage_own",
    "bookmarks.manage_own",
    "community.participate",
    "ai.use",
  ],
  MODERATOR: [
    "admin.panel.access",
    "community.moderate",
    "reports.review",
    "user.restrict_community",
  ],
  PROBLEM_SETTER: [
    "admin.panel.access",
    "problem.create",
    "problem.edit_own",
    "problem.testsuite_generate",
    "problem.submit_review",
  ],
  REVIEWER: [
    "admin.panel.access",
    "problem.review",
    "problem.inspect_validation",
    "problem.approve_reject",
  ],
  ADMIN: [
    "admin.panel.access",
    "users.manage",
    "problems.manage",
    "submissions.manage",
    "contests.manage",
    "community.moderate",
    "reports.review",
    "announcements.manage",
    "ai.monitor",
    "audit.read",
  ],
  SUPER_ADMIN: [
    "admin.panel.access",
    "users.manage",
    "problems.manage",
    "submissions.manage",
    "contests.manage",
    "community.moderate",
    "reports.review",
    "announcements.manage",
    "ai.monitor",
    "audit.read",
    "roles.manage",
    "permissions.manage",
    "platform.settings_critical",
    "security.manage",
  ],
};

export function hasAnyPrivilegedRole(roles: string[]): boolean {
  return roles.some((r) =>
    (PRIVILEGED_ADMIN_ROLES as readonly string[]).includes(r),
  );
}

export function canAssignRole(params: {
  actorRoles: string[];
  actorId: string;
  targetUserId: string;
  targetRole: string;
}): { allowed: boolean; reason?: string } {
  if (params.actorId === params.targetUserId) {
    return {
      allowed: false,
      reason: "Users cannot modify their own roles (self-escalation blocked).",
    };
  }

  if (!(PLATFORM_ROLES as readonly string[]).includes(params.targetRole)) {
    return { allowed: false, reason: "Unknown platform role." };
  }

  const isSuperAdmin = params.actorRoles.includes("SUPER_ADMIN");
  const isAdmin = params.actorRoles.includes("ADMIN");

  if (!isSuperAdmin && !isAdmin) {
    return {
      allowed: false,
      reason: "Only ADMIN or SUPER_ADMIN can assign roles.",
    };
  }

  if (
    (params.targetRole === "ADMIN" || params.targetRole === "SUPER_ADMIN") &&
    !isSuperAdmin
  ) {
    return {
      allowed: false,
      reason: "Only SUPER_ADMIN can assign or revoke ADMIN / SUPER_ADMIN roles.",
    };
  }

  return { allowed: true };
}
