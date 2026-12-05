import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { Public } from "../../common/decorators/public.decorator.js";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { SocialGamificationService } from "./social-gamification.service.js";

@Controller("social-gamification")
export class SocialGamificationController {
  constructor(
    @Inject(SocialGamificationService)
    private readonly service: SocialGamificationService,
  ) {}

  private getUser(req: AuthenticatedRequest) {
    if (!req.user?.id) {
      throw new UnauthorizedException("User session required.");
    }
    return req.user;
  }

  // Day 74: Social
  @Get("social")
  @UseGuards(AuthenticationGuard, AuthOriginGuard)
  async getSocial(@Req() req: AuthenticatedRequest) {
    return this.service.getSocialFeed(this.getUser(req).id);
  }

  @Post("follow")
  @UseGuards(AuthenticationGuard, AuthOriginGuard)
  async follow(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: { targetType?: "USER" | "ORG"; targetId: string; targetName?: string },
  ) {
    return this.service.toggleFollow(this.getUser(req).id, body);
  }

  @Post("share")
  @UseGuards(AuthenticationGuard, AuthOriginGuard)
  async share(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      kind?: "PROJECT_SHARE" | "ACHIEVEMENT_SHARE";
      title: string;
      summary?: string;
      visibility?: "PUBLIC" | "FOLLOWERS_ONLY" | "PRIVATE";
    },
  ) {
    const u = this.getUser(req);
    return this.service.shareActivity(u.id, u.email ?? "Developer", body);
  }

  // Day 75: Gamification
  @Get("gamification")
  @UseGuards(AuthenticationGuard, AuthOriginGuard)
  async getGamification(@Req() req: AuthenticatedRequest) {
    return this.service.getGamificationState(this.getUser(req).id);
  }

  @Post("xp")
  @UseGuards(AuthenticationGuard, AuthOriginGuard)
  async awardXp(
    @Req() req: AuthenticatedRequest,
    @Body() body: { amount?: number },
  ) {
    return this.service.awardXp(this.getUser(req).id, body?.amount);
  }

  @Post("certificates")
  @UseGuards(AuthenticationGuard, AuthOriginGuard)
  @Throttle({ default: { limit: 3, ttl: 3_600_000 } })
  async issueCertificate(
    @Req() req: AuthenticatedRequest,
    @Body() body: { recipientName?: string; title?: string },
  ) {
    const u = this.getUser(req);
    return this.service.issueCertificate(u.id, {
      recipientName: body?.recipientName ?? u.email ?? "SkillDrillCode Engineer",
      title: body?.title,
    });
  }

  // Public verification endpoint
  @Get("certificates/verify/:code")
  @Public()
  async verifyCertificate(@Param("code") code: string) {
    return this.service.verifyCertificate(code);
  }
}
