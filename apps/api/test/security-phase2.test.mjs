import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import "reflect-metadata";

import { BillingController } from "../dist/modules/billing/billing.controller.js";
import { AdminRolesGuard } from "../dist/modules/admin/admin.guard.js";
import { CollaborationService } from "../dist/modules/collaboration/collaboration.service.js";
import { AuthOriginGuard } from "../dist/modules/auth/auth-origin.guard.js";
import { ExecutionRateLimitGuard } from "../dist/modules/problems/execution-rate-limit.guard.js";
import { AiUserThrottlerGuard } from "../dist/modules/ai-gateway/ai-user-throttler.guard.js";
import { AuthenticationGuard } from "../dist/common/guards/authentication.guard.js";
import { HealthController } from "../dist/modules/health/health.controller.js";
import { PublicSystemDesignController } from "../dist/modules/system-design/system-design.controller.js";
import { AiGatewayController } from "../dist/modules/ai-gateway/ai-gateway.controller.js";
import { validateSafeUserSql } from "../dist/modules/sql-workspace/sql-workspace.utils.js";

function makeExecutionContext(request, handler = () => {}, targetClass = class {}) {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
    getHandler: () => handler,
    getClass: () => targetClass,
  };
}

test("Phase 2 [Access Control]: BillingController blocks unverified paid plan upgrades", async () => {
  const mockBillingService = {
    subscribeToPlan: async () => ({ ok: true }),
  };
  const controller = new BillingController(mockBillingService);
  const req = { user: { id: "user-1" } };

  await assert.rejects(
    () => controller.subscribe(req, { planKey: "PRO" }),
    (err) => err instanceof BadRequestException,
  );
});

test("Phase 2 [Access Control]: BillingController enforces AdminRolesGuard on feature-flags and refund", () => {
  const updateFlagsGuards = Reflect.getMetadata(
    "__guards__",
    BillingController.prototype.updateFlags,
  );
  const refundGuards = Reflect.getMetadata(
    "__guards__",
    BillingController.prototype.refund,
  );

  assert.ok(
    Array.isArray(updateFlagsGuards) && updateFlagsGuards.includes(AdminRolesGuard),
    "updateFlags must require AdminRolesGuard",
  );
  assert.ok(
    Array.isArray(refundGuards) && refundGuards.includes(AdminRolesGuard),
    "refund must require AdminRolesGuard",
  );
});

test("Phase 2 [IDOR]: CollaborationService.getSession blocks unauthorized user on PRIVATE workspace", async () => {
  const service = new CollaborationService();
  service.prisma = {
    collaborationSession: {
      findUnique: async () => ({
        id: "sess-1",
        hostUserId: "host-user",
        participantsJson: [{ userId: "host-user", displayName: "Host", role: "HOST" }],
        workspace: {
          visibility: "PRIVATE",
          collaboratorsJson: [{ email: "invited@example.com", role: "EDITOR" }],
        },
      }),
    },
  };

  await assert.rejects(
    () => service.getSession("sess-1", "attacker-user", "attacker@example.com"),
    (err) => err instanceof ForbiddenException,
  );

  const hostResult = await service.getSession("sess-1", "host-user", "host@example.com");
  assert.equal(hostResult.session.id, "sess-1");

  const invitedResult = await service.getSession("sess-1", "invited-user", "invited@example.com");
  assert.equal(invitedResult.session.id, "sess-1");
});

test("Phase 2 [CSRF / Origin]: AuthOriginGuard blocks cross-site and untrusted Origin mutations", () => {
  const guard = new AuthOriginGuard();

  // Cross-site Sec-Fetch-Site without an allowed Origin must be blocked
  assert.throws(
    () =>
      guard.canActivate(
        makeExecutionContext({
          method: "POST",
          headers: { "sec-fetch-site": "cross-site", origin: "https://untrusted.example" },
        }),
      ),
    (err) => err instanceof ForbiddenException,
  );

  // Cross-site Sec-Fetch-Site with a verified allowed Origin is permitted
  assert.equal(
    guard.canActivate(
      makeExecutionContext({
        method: "POST",
        headers: { "sec-fetch-site": "cross-site", origin: "http://localhost:3000" },
      }),
    ),
    true,
  );

  // Untrusted Origin must be blocked
  assert.throws(
    () =>
      guard.canActivate(
        makeExecutionContext({
          method: "POST",
          headers: { origin: "https://untrusted.example" },
        }),
      ),
    (err) => err instanceof ForbiddenException,
  );

  // Cookie-authenticated mutation in production without Origin must be blocked
  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    assert.throws(
      () =>
        guard.canActivate(
          makeExecutionContext({
            method: "POST",
            headers: { cookie: "__Host-algoarena_session=abc" },
          }),
        ),
      (err) => err instanceof ForbiddenException,
    );
  } finally {
    process.env.NODE_ENV = prevEnv;
  }

  // Allowed origin passes
  assert.equal(
    guard.canActivate(
      makeExecutionContext({
        method: "POST",
        headers: { origin: "http://localhost:3000", "sec-fetch-site": "same-origin" },
      }),
    ),
    true,
  );
});

test("Phase 2 [Rate Limit]: ExecutionRateLimitGuard throttles after 10 submit requests/min", () => {
  const guard = new ExecutionRateLimitGuard();
  const ctx = makeExecutionContext({
    path: "/api/v1/problems/two-sum/submit",
    user: { id: "rate-user-1" },
    socket: { remoteAddress: "127.0.0.1" },
  });

  for (let i = 0; i < 10; i++) {
    assert.equal(guard.canActivate(ctx), true);
  }

  assert.throws(
    () => guard.canActivate(ctx),
    (err) => err instanceof HttpException && err.getStatus() === 429,
  );
});

test("Phase 2 [Rate Limit]: AiUserThrottlerGuard throttles after 6 AI requests/min", () => {
  const guard = new AiUserThrottlerGuard();
  const ctx = makeExecutionContext({
    method: "POST",
    path: "/api/v1/ai/hints",
    user: { id: "ai-user-1" },
  });

  for (let i = 0; i < 6; i++) {
    assert.equal(guard.canActivate(ctx), true);
  }

  assert.throws(
    () => guard.canActivate(ctx),
    (err) => err instanceof HttpException && err.getStatus() === 429,
  );
});

test("Phase 2 [Default-Deny Auth]: AuthenticationGuard blocks missing cookie and respects @Public()", async () => {
  const reflector = new Reflector();
  const guard = new AuthenticationGuard(reflector);

  // Private route without cookie -> 401
  class PrivateController {
    secret() {}
  }
  await assert.rejects(
    () =>
      guard.canActivate(
        makeExecutionContext(
          { cookies: {} },
          PrivateController.prototype.secret,
          PrivateController,
        ),
      ),
    (err) => err instanceof UnauthorizedException,
  );

  // Public routes -> allowed
  assert.equal(
    await guard.canActivate(
      makeExecutionContext(
        { cookies: {} },
        HealthController.prototype.liveness,
        HealthController,
      ),
    ),
    true,
  );
  assert.equal(
    await guard.canActivate(
      makeExecutionContext(
        { cookies: {} },
        PublicSystemDesignController.prototype.getPublicCanvas,
        PublicSystemDesignController,
      ),
    ),
    true,
  );
  assert.equal(
    await guard.canActivate(
      makeExecutionContext(
        { cookies: {} },
        AiGatewayController.prototype.status,
        AiGatewayController,
      ),
    ),
    true,
  );
});

test("Phase 2 [SQL Sandbox]: validateSafeUserSql blocks destructive/privileged SQL keywords", () => {
  assert.equal(validateSafeUserSql("DROP TABLE users;").valid, false);
  assert.equal(validateSafeUserSql("ATTACH DATABASE ':memory:' AS db2;").valid, false);
  assert.equal(validateSafeUserSql("PRAGMA table_info(users);").valid, false);
  assert.equal(validateSafeUserSql("SELECT id, name FROM users LIMIT 10;").valid, true);
});

test("Phase 2 [Headers / CSP]: Next.js config sets strict security headers without wildcard prod connect-src", () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
  const nextConfigPath = path.join(repoRoot, "apps/web/next.config.ts");
  const content = fs.readFileSync(nextConfigPath, "utf8");

  assert.ok(content.includes("X-Content-Type-Options"));
  assert.ok(content.includes("X-Frame-Options"));
  assert.ok(content.includes("Strict-Transport-Security"));
  assert.ok(content.includes("Content-Security-Policy"));
  assert.ok(content.includes("upgrade-insecure-requests"));
  assert.equal(content.includes("https: ws: wss:"), false);
});
