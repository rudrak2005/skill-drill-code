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

@Injectable()
export class AuthenticationGuard implements CanActivate {
  private readonly prisma = getPrismaClient();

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

    const session = await this.prisma.session.findFirst({
      where: {
        tokenHash: sha256(rawToken),
        revokedAt: null,
        expiresAt: { gt: new Date() },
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

    request.user = user;
    request.sessionId = session.id;

    return true;
  }
}