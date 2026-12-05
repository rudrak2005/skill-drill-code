import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { createHash } from "node:crypto";
import type { Request } from "express";
import { getPrismaClient } from "@algoarenaai/database";
import { IS_PUBLIC_KEY } from "../decorators/public.decorator.js";
import type {
  AuthenticatedRequest,
  AuthenticatedUser,
} from "../types/authenticated-request.js";
import { sessionCookieName } from "../../modules/auth/session-cookie.js";

type CookieRequest = Request & {
  cookies?: Record<string, string | undefined>;
};

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

type CachedSession = {
  user: AuthenticatedUser;
  sessionId: string;
  expiresAtMs: number;
  cachedAtMs: number;
};

const SESSION_CACHE_TTL_MS = 15_000;

@Injectable()
export class AuthenticationGuard implements CanActivate {
  private readonly prisma = getPrismaClient();
  private readonly sessionCache = new Map<string, CachedSession>();

  constructor(
  @Inject(Reflector)
  private readonly reflector: Reflector,
) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(
      IS_PUBLIC_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (isPublic) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest & CookieRequest>();

    const rawToken = request.cookies?.[sessionCookieName()];

    if (!rawToken) {
      throw new UnauthorizedException("Authentication is required.");
    }

    const tokenHash = sha256(rawToken);
    const nowMs = Date.now();
    const cached = this.sessionCache.get(tokenHash);
    if (
      cached &&
      nowMs - cached.cachedAtMs < SESSION_CACHE_TTL_MS &&
      cached.expiresAtMs > nowMs
    ) {
      request.user = cached.user;
      request.sessionId = cached.sessionId;
      return true;
    }

    const session = await this.prisma.session.findFirst({
      where: {
        tokenHash,
        revokedAt: null,
        expiresAt: { gt: new Date(nowMs) },
      },
      include: {
        user: {
          include: {
            profile: {
              select: { username: true },
            },
            roles: {
              include: {
                role: {
                  include: {
                    permissions: {
                      include: { permission: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (
      !session ||
      session.user.status !== "ACTIVE" ||
      !session.user.emailVerifiedAt
    ) {
      throw new UnauthorizedException("Session is invalid or expired.");
    }

    const roles = session.user.roles.map((item) => item.role.code);
    const permissions = session.user.roles.flatMap((item) =>
      item.role.permissions.map((entry) => entry.permission.code),
    );

    const user: AuthenticatedUser = {
      id: session.user.id,
      email: session.user.email,
      displayName: session.user.displayName,
      username: session.user.profile?.username ?? null,
      emailVerified: true,
      roles: [...new Set(roles)],
      permissions: [...new Set(permissions)],
    };

    if (this.sessionCache.size >= 2_000) {
      const oldest = this.sessionCache.keys().next().value;
      if (oldest !== undefined) this.sessionCache.delete(oldest);
    }
    this.sessionCache.set(tokenHash, {
      user,
      sessionId: session.id,
      expiresAtMs: session.expiresAt.getTime(),
      cachedAtMs: nowMs,
    });

    request.user = user;
    request.sessionId = session.id;

    return true;
  }
}