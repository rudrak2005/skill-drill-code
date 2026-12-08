import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  UnauthorizedException,
} from "@nestjs/common";
import * as argon2 from "argon2";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { getPrismaClient } from "@algoarenaai/database";
import { EmailDeliveryService } from "./email-delivery.service.js";
import type {
  EmailDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  ResetPasswordOtpDto,
  TokenDto,
  VerifyEmailOtpDto,
} from "./dto/auth.dto.js";

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const OTP_TTL_MS = 15 * 60 * 1000;
const RESET_TTL_MS = 30 * 60 * 1000;
const RETENTION_GRACE_MS = 30 * 24 * 60 * 60 * 1000;
const RETENTION_SWEEP_INTERVAL_MS = 12 * 60 * 60 * 1000;

const GENERIC_RECOVERY_MESSAGE =
  "If an eligible account exists, instructions will be sent to its email address.";

type RequestMetadata = {
  userAgent?: string;
  ipAddress?: string;
};

type AuthUserRecord = {
  id: string;
  email: string;
  displayName: string;
  status: string;
  emailVerifiedAt: Date | null;
  profile?: { username: string | null } | null;
  roles: Array<{
    role: {
      code: string;
      permissions: Array<{
        permission: { code: string };
      }>;
    };
  }>;
};

export type PublicAuthUser = {
  id: string;
  email: string;
  displayName: string;
  username: string | null;
  emailVerified: boolean;
  roles: string[];
  permissions: string[];
};

export type IssuedSession = {
  rawToken: string;
  expiresAt: Date;
  user: PublicAuthUser;
};

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function createOpaqueToken(): string {
  return randomBytes(32).toString("base64url");
}

function publicUser(user: AuthUserRecord): PublicAuthUser {
  const roles = user.roles.map((item) => item.role.code);
  const permissions = user.roles.flatMap((item) =>
    item.role.permissions.map((entry) => entry.permission.code),
  );

  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    username: user.profile?.username ?? null,
    emailVerified: Boolean(user.emailVerifiedAt),
    roles: [...new Set(roles)],
    permissions: [...new Set(permissions)],
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

@Injectable()
export class AuthService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AuthService.name);
  private readonly prisma = getPrismaClient();

  // Used to avoid a completely different password-verification path when
  // a login email does not exist. The hash never represents a user account.
  private readonly dummyPasswordHash = argon2.hash(
    randomBytes(32).toString("hex"),
    { type: argon2.argon2id },
  );

  constructor(
    @Inject(EmailDeliveryService)
    private readonly emailDelivery: EmailDeliveryService,
  ) {}

  private retentionTimer: ReturnType<typeof setInterval> | null = null;

  onModuleInit(): void {
    // Periodically purge expired/revoked auth artifacts per DPDP Rule 8 retention policy.
    this.retentionTimer = setInterval(() => {
      void this.purgeExpiredAuthArtifacts();
    }, RETENTION_SWEEP_INTERVAL_MS);
    this.retentionTimer.unref();
  }

  onModuleDestroy(): void {
    if (this.retentionTimer) {
      clearInterval(this.retentionTimer);
      this.retentionTimer = null;
    }
  }

  async purgeExpiredAuthArtifacts(): Promise<void> {
    const cutoff = new Date(Date.now() - RETENTION_GRACE_MS);
    try {
      await Promise.all([
        this.prisma.session.deleteMany({
          where: {
            OR: [
              { expiresAt: { lt: cutoff } },
              { revokedAt: { lt: cutoff } },
            ],
          },
        }),
        this.prisma.emailVerificationToken.deleteMany({
          where: {
            OR: [
              { expiresAt: { lt: cutoff } },
              { usedAt: { lt: cutoff } },
            ],
          },
        }),
        this.prisma.passwordResetToken.deleteMany({
          where: {
            OR: [
              { expiresAt: { lt: cutoff } },
              { usedAt: { lt: cutoff } },
            ],
          },
        }),
      ]);
    } catch {
      this.logger.warn("Auth artifact retention sweep skipped.");
    }
  }

  async register(dto: RegisterDto): Promise<{ message: string }> {
    const email = dto.email.trim().normalize("NFC").toLowerCase();
    const displayName = dto.displayName.trim().normalize("NFC");
    const requestedUsername = dto.username
      ?.trim()
      .replace(/^@+/, "")
      .normalize("NFC")
      .toLowerCase();

    if (requestedUsername) {
      const existingHandle = await this.prisma.profile.findUnique({
        where: { username: requestedUsername },
        select: { id: true },
      });
      if (existingHandle) {
        throw new ConflictException("That username is already taken.");
      }
    }

    const firstWord = (displayName.trim().split(/\s+/)[0] ?? "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    const fullClean = displayName.toLowerCase().replace(/[^a-z0-9]/g, "");
    const namePrefix =
      (firstWord.length >= 3 ? firstWord : fullClean).slice(0, 6) || "coder";

    const emailLocal = (email.split("@")[0] ?? "").toLowerCase();
    const emailDigits = emailLocal.replace(/[^0-9]/g, "");
    let threeDigits = emailDigits.slice(0, 3);
    if (threeDigits.length < 3) {
      let hash = 0;
      for (let i = 0; i < email.length; i += 1) {
        hash = (hash * 31 + email.charCodeAt(i)) % 900;
      }
      threeDigits = String(100 + hash);
    }

    const combinedBase = `${namePrefix}${threeDigits}`;
    let finalUsername = requestedUsername ?? combinedBase;
    if (!requestedUsername) {
      const taken = await this.prisma.profile.findUnique({
        where: { username: finalUsername },
        select: { id: true },
      });
      if (taken) {
        finalUsername = `${namePrefix}${Math.floor(100 + (randomBytes(2).readUInt16BE(0) % 900))}`;
      }
    }

    const otp = String(randomInt(100000, 1000000));
    const tokenHash = sha256(`otp:${email}:${otp}`);
    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    try {
      const user = await this.prisma.$transaction(async (tx) => {
        const userRole = await tx.role.findUnique({
          where: { code: "USER" },
          select: { id: true },
        });

        if (!userRole) {
          throw new Error(
            "Required USER role missing. Run the role/permission seed first.",
          );
        }

        return tx.user.create({
          data: {
            email,
            displayName,
            passwordHash,
            status: "PENDING_VERIFICATION",
            profile: { create: { username: finalUsername } },
            roles: {
              create: {
                role: { connect: { id: userRole.id } },
              },
            },
            emailVerificationTokens: {
              create: {
                tokenHash,
                expiresAt: new Date(Date.now() + OTP_TTL_MS),
              },
            },
          },
          select: {
            id: true,
            email: true,
            displayName: true,
          },
        });
      });

      try {
        await this.emailDelivery.sendVerification(
          user.email,
          user.displayName,
          otp,
        );
      } catch {
        // Do not expose delivery details or verification tokens to clients.
        this.logger.warn("Registration completed; verification delivery failed.");
      }
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        // Avoid disclosing whether an email address already has an account.
        return {
          message: "If the address can be registered, verification instructions will be sent.",
        };
      }

      throw error;
    }

    return {
      message: "If the address can be registered, verification instructions will be sent.",
    };
  }

  async verifyEmail(dto: TokenDto): Promise<{ message: string }> {
    const tokenHash = sha256(dto.token);
    const now = new Date();

    const tokenRecord = await this.prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        usedAt: true,
      },
    });

    if (
      !tokenRecord ||
      tokenRecord.usedAt ||
      tokenRecord.expiresAt <= now
    ) {
      throw new BadRequestException(
        "This verification link is invalid or has expired.",
      );
    }

    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.emailVerificationToken.updateMany({
        where: {
          id: tokenRecord.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });

      if (claimed.count !== 1) {
        throw new BadRequestException(
          "This verification link is invalid or has expired.",
        );
      }

      const activated = await tx.user.updateMany({
        where: {
          id: tokenRecord.userId,
          status: "PENDING_VERIFICATION",
        },
        data: {
          status: "ACTIVE",
          emailVerifiedAt: now,
        },
      });

      if (activated.count !== 1) {
        throw new BadRequestException(
          "This account cannot be verified with this link.",
        );
      }
    });

    return { message: "Email verified. You can now sign in." };
  }

  async verifyEmailOtp(dto: VerifyEmailOtpDto): Promise<{ message: string }> {
    const email = dto.email.trim().normalize("NFC").toLowerCase();
    const tokenHash = sha256(`otp:${email}:${dto.otp.trim()}`);
    const now = new Date();

    const tokenRecord = await this.prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        usedAt: true,
      },
    });

    if (
      !tokenRecord ||
      tokenRecord.usedAt ||
      tokenRecord.expiresAt <= now
    ) {
      throw new BadRequestException(
        "Invalid or expired verification OTP.",
      );
    }

    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.emailVerificationToken.updateMany({
        where: {
          id: tokenRecord.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });

      if (claimed.count !== 1) {
        throw new BadRequestException(
          "Invalid or expired verification OTP.",
        );
      }

      const activated = await tx.user.updateMany({
        where: {
          id: tokenRecord.userId,
          status: "PENDING_VERIFICATION",
        },
        data: {
          status: "ACTIVE",
          emailVerifiedAt: now,
        },
      });

      if (activated.count !== 1) {
        throw new BadRequestException(
          "This account cannot be verified with this OTP.",
        );
      }
    });

    return { message: "Email verified. You can now sign in." };
  }

  async resendVerification(dto: EmailDto): Promise<{ message: string }> {
    const email = dto.email.trim().normalize("NFC").toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        displayName: true,
        status: true,
        emailVerifiedAt: true,
      },
    });

    if (
      !user ||
      user.status !== "PENDING_VERIFICATION" ||
      user.emailVerifiedAt
    ) {
      return { message: GENERIC_RECOVERY_MESSAGE };
    }

    const otp = String(randomInt(100000, 1000000));
    const tokenHash = sha256(`otp:${user.email}:${otp}`);
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.emailVerificationToken.updateMany({
        where: {
          userId: user.id,
          usedAt: null,
        },
        data: { usedAt: now },
      });

      await tx.emailVerificationToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt: new Date(now.getTime() + OTP_TTL_MS),
        },
      });
    });

    try {
      await this.emailDelivery.sendVerification(
        user.email,
        user.displayName,
        otp,
      );
    } catch {
      this.logger.warn("Verification resend delivery failed.");
    }

    return { message: GENERIC_RECOVERY_MESSAGE };
  }

  async login(
    dto: LoginDto,
    metadata: RequestMetadata,
  ): Promise<IssuedSession> {
    const rawIdentifier = (dto.identifier ?? dto.email ?? "")
      .trim()
      .normalize("NFC")
      .toLowerCase();

    if (!rawIdentifier) {
      throw new BadRequestException("Email or username is required.");
    }

    const isEmailLookup =
      rawIdentifier.includes("@") && !rawIdentifier.startsWith("@");

    const userInclude = {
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
    } as const;

    const user = isEmailLookup
      ? await this.prisma.user.findUnique({
          where: { email: rawIdentifier },
          include: userInclude,
        })
      : await this.prisma.user.findFirst({
          where: {
            profile: {
              username: rawIdentifier.replace(/^@+/, ""),
            },
          },
          include: userInclude,
        });

    if (!user) {
      const dummyHash = await this.dummyPasswordHash;
      await argon2.verify(dummyHash, dto.password).catch(() => false);
      throw new UnauthorizedException("Invalid email or password.");
    }

    const passwordValid = await argon2
      .verify(user.passwordHash, dto.password)
      .catch(() => false);

    if (!passwordValid) {
      throw new UnauthorizedException("Invalid email or password.");
    }

    if (user.status === "SUSPENDED" || user.status === "DELETED") {
      throw new ForbiddenException("This account is not available.");
    }

    if (user.status !== "ACTIVE" || !user.emailVerifiedAt) {
      throw new ForbiddenException(
        "Verify your email before signing in.",
      );
    }

    return this.issueSession(user, metadata);
  }

  async refresh(
    rawToken: string | undefined,
    metadata: RequestMetadata,
  ): Promise<IssuedSession> {
    if (!rawToken) {
      throw new UnauthorizedException("Session is missing or expired.");
    }

    const oldHash = sha256(rawToken);
    const newToken = createOpaqueToken();
    const newHash = sha256(newToken);
    const now = new Date();
    const newExpiry = new Date(now.getTime() + SESSION_TTL_MS);

    const session = await this.prisma.session.findFirst({
      where: {
        tokenHash: oldHash,
        revokedAt: null,
        expiresAt: { gt: now },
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

    if (!session) {
      throw new UnauthorizedException("Session is missing or expired.");
    }

    if (
      session.user.status !== "ACTIVE" ||
      !session.user.emailVerifiedAt
    ) {
      throw new UnauthorizedException("Session is no longer valid.");
    }

    // Conditional update prevents concurrent refreshes from both succeeding.
    const rotated = await this.prisma.session.updateMany({
      where: {
        id: session.id,
        tokenHash: oldHash,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: {
        tokenHash: newHash,
        expiresAt: newExpiry,
        userAgent: metadata.userAgent?.slice(0, 500) ?? session.userAgent,
        ipAddress: metadata.ipAddress?.slice(0, 45) ?? session.ipAddress,
      },
    });

    if (rotated.count !== 1) {
      throw new UnauthorizedException("Session is missing or expired.");
    }

    return {
      rawToken: newToken,
      expiresAt: newExpiry,
      user: publicUser(session.user),
    };
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;

    await this.prisma.session.updateMany({
      where: {
        tokenHash: sha256(rawToken),
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
  }

  async forgotPassword(dto: EmailDto): Promise<{ message: string }> {
    const email = dto.email.trim().normalize("NFC").toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        displayName: true,
        status: true,
      },
    });

    if (!user || user.status !== "ACTIVE") {
      return { message: GENERIC_RECOVERY_MESSAGE };
    }

    const otp = String(randomInt(100000, 1000000));
    const tokenHash = sha256(`reset-otp:${user.email}:${otp}`);
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: {
          userId: user.id,
          usedAt: null,
        },
        data: { usedAt: now },
      });

      await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt: new Date(now.getTime() + OTP_TTL_MS),
        },
      });
    });

    try {
      await this.emailDelivery.sendPasswordReset(
        user.email,
        user.displayName,
        otp,
      );
    } catch {
      // Keep the response generic to prevent account enumeration.
      this.logger.warn("Password reset email delivery failed.");
    }

    return { message: GENERIC_RECOVERY_MESSAGE };
  }

  async resetPassword(
    dto: ResetPasswordDto,
  ): Promise<{ message: string }> {
    const tokenHash = sha256(dto.token);
    const now = new Date();

    const tokenRecord = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        usedAt: true,
      },
    });

    if (
      !tokenRecord ||
      tokenRecord.usedAt ||
      tokenRecord.expiresAt <= now
    ) {
      throw new BadRequestException(
        "This password reset link is invalid or has expired.",
      );
    }

    const passwordHash = await argon2.hash(dto.newPassword, {
      type: argon2.argon2id,
    });

    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({
        where: {
          id: tokenRecord.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });

      if (claimed.count !== 1) {
        throw new BadRequestException(
          "This password reset link is invalid or has expired.",
        );
      }

      await tx.user.update({
        where: { id: tokenRecord.userId },
        data: { passwordHash },
      });

      // A reset password invalidates every existing browser session.
      await tx.session.updateMany({
        where: {
          userId: tokenRecord.userId,
          revokedAt: null,
        },
        data: { revokedAt: now },
      });

      await tx.passwordResetToken.updateMany({
        where: {
          userId: tokenRecord.userId,
          usedAt: null,
        },
        data: { usedAt: now },
      });
    });

    return {
      message: "Password updated. Please sign in with your new password.",
    };
  }

  async resetPasswordOtp(
    dto: ResetPasswordOtpDto,
  ): Promise<{ message: string }> {
    const email = dto.email.trim().normalize("NFC").toLowerCase();
    const tokenHash = sha256(`reset-otp:${email}:${dto.otp.trim()}`);
    const now = new Date();

    const tokenRecord = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        usedAt: true,
      },
    });

    if (
      !tokenRecord ||
      tokenRecord.usedAt ||
      tokenRecord.expiresAt <= now
    ) {
      throw new BadRequestException(
        "Invalid or expired password reset OTP.",
      );
    }

    const passwordHash = await argon2.hash(dto.newPassword, {
      type: argon2.argon2id,
    });

    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({
        where: {
          id: tokenRecord.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });

      if (claimed.count !== 1) {
        throw new BadRequestException(
          "Invalid or expired password reset OTP.",
        );
      }

      await tx.user.update({
        where: { id: tokenRecord.userId },
        data: { passwordHash },
      });

      await tx.session.updateMany({
        where: {
          userId: tokenRecord.userId,
          revokedAt: null,
        },
        data: { revokedAt: now },
      });

      await tx.passwordResetToken.updateMany({
        where: {
          userId: tokenRecord.userId,
          usedAt: null,
        },
        data: { usedAt: now },
      });
    });

    return {
      message: "Password updated. Please sign in with your new password.",
    };
  }

  async loginWithGoogle(
    googleUser: {
      email: string;
      displayName: string;
      avatarUrl?: string | null;
    },
    metadata: RequestMetadata,
  ): Promise<{ session: IssuedSession; isNewUser: boolean }> {
    const email = googleUser.email.trim().normalize("NFC").toLowerCase();
    const displayName =
      googleUser.displayName.trim().normalize("NFC").slice(0, 80) || "Coder";

    const selectShape = {
      id: true,
      email: true,
      displayName: true,
      passwordHash: true,
      status: true,
      emailVerifiedAt: true,
      profile: { select: { username: true } },
      roles: {
        select: {
          role: {
            select: {
              code: true,
              permissions: {
                select: {
                  permission: { select: { code: true } },
                },
              },
            },
          },
        },
      },
    };

    const existing = await this.prisma.user.findUnique({
      where: { email },
      select: selectShape,
    });

    if (existing) {
      if (existing.status === "SUSPENDED" || existing.status === "DELETED") {
        throw new UnauthorizedException("This account is not active.");
      }

      if (existing.status === "PENDING_VERIFICATION" || !existing.emailVerifiedAt) {
        await this.prisma.user.update({
          where: { id: existing.id },
          data: {
            status: "ACTIVE",
            emailVerifiedAt: existing.emailVerifiedAt ?? new Date(),
          },
        });
      }

      const refreshed = await this.prisma.user.findUniqueOrThrow({
        where: { id: existing.id },
        select: selectShape,
      });
      const session = await this.issueSession(refreshed, metadata);
      return { session, isNewUser: false };
    }

    const baseHandle =
      displayName
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")
        .slice(0, 12) || "coder";
    const randomSuffix = randomBytes(3).toString("hex");
    const finalUsername = `${baseHandle}_${randomSuffix}`;
    const randomPasswordHash = await argon2.hash(
      randomBytes(32).toString("hex"),
      { type: argon2.argon2id },
    );

    const created = await this.prisma.$transaction(async (tx) => {
      const userRole = await tx.role.findUnique({
        where: { code: "USER" },
        select: { id: true },
      });
      if (!userRole) {
        throw new Error(
          "Required USER role missing. Run the role/permission seed first.",
        );
      }
      return tx.user.create({
        data: {
          email,
          displayName,
          passwordHash: randomPasswordHash,
          status: "ACTIVE",
          emailVerifiedAt: new Date(),
          profile: {
            create: {
              username: finalUsername,
              ...(googleUser.avatarUrl
                ? { avatarUrl: googleUser.avatarUrl.slice(0, 500) }
                : {}),
            },
          },
          roles: {
            create: {
              role: { connect: { id: userRole.id } },
            },
          },
        },
        select: selectShape,
      });
    });

    const session = await this.issueSession(created, metadata);
    return { session, isNewUser: true };
  }

  async issueSessionForUserId(
    userId: string,
    metadata: RequestMetadata,
  ): Promise<IssuedSession> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        passwordHash: true,
        status: true,
        emailVerifiedAt: true,
        profile: { select: { username: true } },
        roles: {
          select: {
            role: {
              select: {
                code: true,
                permissions: {
                  select: {
                    permission: { select: { code: true } },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!user || user.status === "SUSPENDED" || user.status === "DELETED") {
      throw new UnauthorizedException("This account is not active.");
    }
    return this.issueSession(user, metadata);
  }

  private async issueSession(
    user: AuthUserRecord,
    metadata: RequestMetadata,
  ): Promise<IssuedSession> {
    const rawToken = createOpaqueToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    await this.prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: sha256(rawToken),
        expiresAt,
        userAgent: metadata.userAgent?.slice(0, 500),
        ipAddress: metadata.ipAddress?.slice(0, 45),
      },
    });

    return {
      rawToken,
      expiresAt,
      user: publicUser(user),
    };
  }
}