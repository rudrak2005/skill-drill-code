import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PLATFORM_ROLES,
  canAssignRole,
  hasAnyPrivilegedRole,
} from "../dist/modules/admin/admin-rbac.utils.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const WEB_ADMIN_ROOT = path.join(REPO_ROOT, "apps/web/app/admin");

test("Admin RBAC: all 8 required roles are defined", () => {
  assert.equal(PLATFORM_ROLES.length, 8);
  for (const r of [
    "GUEST",
    "USER",
    "VERIFIED_USER",
    "MODERATOR",
    "PROBLEM_SETTER",
    "REVIEWER",
    "ADMIN",
    "SUPER_ADMIN",
  ]) {
    assert.ok(PLATFORM_ROLES.includes(r));
  }
});

test("Admin RBAC: normal users and guests have no privileged admin access", () => {
  assert.equal(hasAnyPrivilegedRole(["GUEST"]), false);
  assert.equal(hasAnyPrivilegedRole(["USER"]), false);
  assert.equal(hasAnyPrivilegedRole(["VERIFIED_USER"]), false);
  assert.equal(hasAnyPrivilegedRole(["MODERATOR"]), true);
  assert.equal(hasAnyPrivilegedRole(["ADMIN"]), true);
  assert.equal(hasAnyPrivilegedRole(["SUPER_ADMIN"]), true);
});

test("Admin RBAC: prevents self-escalation, moderator escalation, and admin-to-super-admin escalation", () => {
  // Self role change blocked even for SUPER_ADMIN
  const selfEdit = canAssignRole({
    actorRoles: ["SUPER_ADMIN"],
    actorId: "u1",
    targetUserId: "u1",
    targetRole: "SUPER_ADMIN",
  });
  assert.equal(selfEdit.allowed, false);

  // Moderator cannot assign roles
  const modAttempt = canAssignRole({
    actorRoles: ["MODERATOR"],
    actorId: "u1",
    targetUserId: "u2",
    targetRole: "ADMIN",
  });
  assert.equal(modAttempt.allowed, false);

  // Ordinary ADMIN cannot assign ADMIN or SUPER_ADMIN
  const adminToSuper = canAssignRole({
    actorRoles: ["ADMIN"],
    actorId: "u1",
    targetUserId: "u2",
    targetRole: "SUPER_ADMIN",
  });
  assert.equal(adminToSuper.allowed, false);

  // ADMIN can assign MODERATOR
  const adminToMod = canAssignRole({
    actorRoles: ["ADMIN"],
    actorId: "u1",
    targetUserId: "u2",
    targetRole: "MODERATOR",
  });
  assert.equal(adminToMod.allowed, true);

  // SUPER_ADMIN can assign ADMIN / SUPER_ADMIN to others
  const superToAdmin = canAssignRole({
    actorRoles: ["SUPER_ADMIN"],
    actorId: "u1",
    targetUserId: "u2",
    targetRole: "ADMIN",
  });
  assert.equal(superToAdmin.allowed, true);
});

test("Admin UI: all required admin routes exist", () => {
  const routes = [
    "login/page.tsx",
    "page.tsx",
    "users/page.tsx",
    "roles/page.tsx",
    "permissions/page.tsx",
    "problems/page.tsx",
    "submissions/page.tsx",
    "contests/page.tsx",
    "community/page.tsx",
    "reports/page.tsx",
    "reviews/page.tsx",
    "test-suites/page.tsx",
    "ai-monitoring/page.tsx",
    "announcements/page.tsx",
    "analytics/page.tsx",
    "security/page.tsx",
    "audit-logs/page.tsx",
    "settings/page.tsx",
  ];
  for (const r of routes) {
    assert.ok(fs.existsSync(path.join(WEB_ADMIN_ROOT, r)), `Missing route: ${r}`);
  }
});
