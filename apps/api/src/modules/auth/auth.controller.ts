import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";

import { Public } from "../../common/decorators/public.decorator.js";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";

import { AuthService } from "./auth.service.js";
import {
  clearSessionCookie,
  sessionCookieName,
  setSessionCookie,
} from "./session-cookie.js";

import {
  EmailDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  ResetPasswordOtpDto,
  TokenDto,
  VerifyEmailOtpDto,
} from "./dto/auth.dto.js";
import { AuthOriginGuard } from "./auth-origin.guard.js";

type CookieRequest = Request & {
  cookies?: Record<string, string | undefined>;
};

function requestMetadata(request: Request) {
  return {
    userAgent: request.get("user-agent") ?? undefined,
    ipAddress: request.ip ?? undefined,
  };
}

function signOAuthState(secret: string): string {
  const nonce = randomBytes(16).toString("base64url");
  const ts = String(Date.now());
  const payload = `${nonce}.${ts}`;
  const sig = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function verifyOAuthState(state: string, secret: string): boolean {
  const parts = state.split(".");
  if (parts.length !== 3) return false;
  const [nonce, tsStr, sig] = parts;
  if (!nonce || !tsStr || !sig) return false;
  const ts = Number(tsStr);
  if (!Number.isFinite(ts) || Date.now() - ts > 10 * 60 * 1000) return false;
  const expected = createHmac("sha256", secret)
    .update(`${nonce}.${tsStr}`)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function signHandoffToken(
  userId: string,
  isNewUser: boolean,
  secret: string,
): string {
  const exp = String(Date.now() + 2 * 60 * 1000);
  const flag = isNewUser ? "1" : "0";
  const payload = `${userId}.${flag}.${exp}`;
  const sig = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function verifyHandoffToken(
  token: string,
  secret: string,
): { userId: string; isNewUser: boolean } | null {
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [userId, flag, expStr, sig] = parts;
  if (!userId || !flag || !expStr || !sig) return null;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return null;
  const expected = createHmac("sha256", secret)
    .update(`${userId}.${flag}.${expStr}`)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return { userId, isNewUser: flag === "1" };
}

@Controller("auth")
export class AuthController {
  constructor(
  @Inject(AuthService)
  private readonly authService: AuthService,
) {}

  @Public()
  @UseGuards(AuthOriginGuard)
  
  @Post("register")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 15 * 60 * 1000 } })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Public()
  @UseGuards(AuthOriginGuard)
  @Post("verify-email")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 15 * 60 * 1000 } })
  verifyEmail(@Body() dto: TokenDto) {
    return this.authService.verifyEmail(dto);
  }

  @Public()
  @UseGuards(AuthOriginGuard)
  @Post("verify-email-otp")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 15 * 60 * 1000 } })
  verifyEmailOtp(@Body() dto: VerifyEmailOtpDto) {
    return this.authService.verifyEmailOtp(dto);
  }

  @Public()
  @UseGuards(AuthOriginGuard)
  @Post("resend-verification")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 15 * 60 * 1000 } })
  resendVerification(@Body() dto: EmailDto) {
    return this.authService.resendVerification(dto);
  }

  @Public()
  @Get("google/status")
  googleStatus() {
    const clientId = (process.env.GOOGLE_CLIENT_ID ?? "").trim();
    const clientSecret = (process.env.GOOGLE_CLIENT_SECRET ?? "").trim();
    return {
      configured: Boolean(clientId && clientSecret),
    };
  }

  @Public()
  @Get("google/url")
  googleAuthUrl() {
    const webOrigin = (process.env.WEB_ORIGIN ?? "http://localhost:3000").replace(/\/+$/, "");
    const clientId = (process.env.GOOGLE_CLIENT_ID ?? "").trim();
    const clientSecret = (process.env.GOOGLE_CLIENT_SECRET ?? "").trim();
    const callbackUrl = (
      process.env.GOOGLE_CALLBACK_URL?.trim() ||
      (process.env.NODE_ENV === "production"
        ? `${webOrigin}/api/v1/auth/google/callback`
        : "http://localhost:4000/api/v1/auth/google/callback")
    ).trim();

    if (!clientId || !clientSecret) {
      return { url: `${webOrigin}/login?error=google_not_configured` };
    }

    const state = signOAuthState(clientSecret);
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: callbackUrl,
      response_type: "code",
      scope: "openid email profile",
      state,
      prompt: "select_account",
    });

    return {
      url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    };
  }

  @Public()
  @Post("google/exchange")
  @HttpCode(HttpStatus.OK)
  async googleExchange(
    @Body() body: { handoff?: string },
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const clientSecret = (process.env.GOOGLE_CLIENT_SECRET ?? "").trim();
    const parsed =
      body?.handoff && clientSecret
        ? verifyHandoffToken(body.handoff, clientSecret)
        : null;
    if (!parsed) {
      return { ok: false };
    }
    const session = await this.authService.issueSessionForUserId(
      parsed.userId,
      requestMetadata(request),
    );
    setSessionCookie(response, session);
    return {
      ok: true,
      isNewUser: parsed.isNewUser,
      user: session.user,
    };
  }

  @Public()
  @Get("google")
  googleLogin(
    @Res() response: Response,
  ) {
    const webOrigin = (process.env.WEB_ORIGIN ?? "http://localhost:3000").replace(/\/+$/, "");
    const clientId = (process.env.GOOGLE_CLIENT_ID ?? "").trim();
    const clientSecret = (process.env.GOOGLE_CLIENT_SECRET ?? "").trim();
    const callbackUrl = (
      process.env.GOOGLE_CALLBACK_URL?.trim() ||
      (process.env.NODE_ENV === "production"
        ? `${webOrigin}/api/v1/auth/google/callback`
        : "http://localhost:4000/api/v1/auth/google/callback")
    ).trim();

    if (!clientId || !clientSecret) {
      response.redirect(`${webOrigin}/login?error=google_not_configured`);
      return;
    }

    const state = signOAuthState(clientSecret);

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: callbackUrl,
      response_type: "code",
      scope: "openid email profile",
      state,
      prompt: "select_account",
    });

    response.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  }

  @Public()
  @Get("google/callback")
  async googleCallback(
    @Query("code") code: string | undefined,
    @Query("state") state: string | undefined,
    @Query("error") oauthError: string | undefined,
    @Req() request: CookieRequest,
    @Res() response: Response,
  ) {
    const webOrigin = (process.env.WEB_ORIGIN ?? "http://localhost:3000").replace(/\/+$/, "");
    const clientId = (process.env.GOOGLE_CLIENT_ID ?? "").trim();
    const clientSecret = (process.env.GOOGLE_CLIENT_SECRET ?? "").trim();
    const callbackUrl = (
      process.env.GOOGLE_CALLBACK_URL?.trim() ||
      (process.env.NODE_ENV === "production"
        ? `${webOrigin}/api/v1/auth/google/callback`
        : "http://localhost:4000/api/v1/auth/google/callback")
    ).trim();

    if (!clientId || !clientSecret) {
      response.redirect(`${webOrigin}/login?error=google_not_configured`);
      return;
    }

    if (oauthError || !code || !state || !verifyOAuthState(state, clientSecret)) {
      response.redirect(`${webOrigin}/login?error=google_auth_failed`);
      return;
    }

    try {
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: callbackUrl,
          grant_type: "authorization_code",
        }),
        signal: AbortSignal.timeout(15_000),
      });

      if (!tokenRes.ok) {
        response.redirect(`${webOrigin}/login?error=google_auth_failed`);
        return;
      }

      const tokenJson = (await tokenRes.json()) as { access_token?: string };
      if (!tokenJson.access_token) {
        response.redirect(`${webOrigin}/login?error=google_auth_failed`);
        return;
      }

      const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { authorization: `Bearer ${tokenJson.access_token}` },
        signal: AbortSignal.timeout(15_000),
      });

      if (!userInfoRes.ok) {
        response.redirect(`${webOrigin}/login?error=google_auth_failed`);
        return;
      }

      const profile = (await userInfoRes.json()) as {
        email?: string;
        email_verified?: boolean;
        name?: string;
        picture?: string;
      };

      if (!profile.email || profile.email_verified === false) {
        response.redirect(`${webOrigin}/login?error=google_auth_failed`);
        return;
      }

      const { session, isNewUser } = await this.authService.loginWithGoogle(
        {
          email: profile.email,
          displayName: profile.name || profile.email.split("@")[0] || "Coder",
          avatarUrl: profile.picture ?? null,
        },
        requestMetadata(request),
      );

      setSessionCookie(response, session);
      const handoff = signHandoffToken(session.user.id, isNewUser, clientSecret);
      response.redirect(
        `${webOrigin}/login?google_handoff=${encodeURIComponent(handoff)}`,
      );
    } catch {
      response.redirect(`${webOrigin}/login?error=google_auth_failed`);
    }
  }

  @Public()
  @UseGuards(AuthOriginGuard)
  @Post("login")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 15 * 60 * 1000 } })
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const session = await this.authService.login(
      dto,
      requestMetadata(request),
    );

    setSessionCookie(response, session);

    return {
      user: session.user,
      message: "You are signed in.",
    };
  }

  @Public()
  @UseGuards(AuthOriginGuard)
  @Post("logout")
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() request: CookieRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.authService.logout(
      request.cookies?.[sessionCookieName()],
    );

    clearSessionCookie(response);

    return { message: "You are signed out." };
  }

  @Public()
  @UseGuards(AuthOriginGuard)
  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() request: CookieRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    const session = await this.authService.refresh(
      request.cookies?.[sessionCookieName()],
      requestMetadata(request),
    );

    setSessionCookie(response, session);

    return {
      user: session.user,
      message: "Session refreshed.",
    };
  }

  @Public()
  @UseGuards(AuthOriginGuard)
  @Post("forgot-password")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 15 * 60 * 1000 } })
  forgotPassword(@Body() dto: EmailDto) {
    return this.authService.forgotPassword(dto);
  }

  @Public()
  @UseGuards(AuthOriginGuard)
  @Post("reset-password")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 15 * 60 * 1000 } })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Public()
  @UseGuards(AuthOriginGuard)
  @Post("reset-password-otp")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 15 * 60 * 1000 } })
  resetPasswordOtp(@Body() dto: ResetPasswordOtpDto) {
    return this.authService.resetPasswordOtp(dto);
  }

  @Get("me")
  @UseGuards(AuthenticationGuard)
  getCurrentUser(@Req() request: AuthenticatedRequest) {
    return {
      user: request.user,
    };
  }
}