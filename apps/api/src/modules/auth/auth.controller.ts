import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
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
  TokenDto,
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
  @Post("resend-verification")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 15 * 60 * 1000 } })
  resendVerification(@Body() dto: EmailDto) {
    return this.authService.resendVerification(dto);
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

  @Get("me")
  @UseGuards(AuthenticationGuard)
  getCurrentUser(@Req() request: AuthenticatedRequest) {
    return {
      user: request.user,
    };
  }
}