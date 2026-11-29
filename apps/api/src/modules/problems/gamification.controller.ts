import {
  Controller,
  Get,
  Inject,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";

import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";

import { GamificationService } from "./gamification.service.js";

@Controller("gamification")
@UseGuards(AuthOriginGuard, AuthenticationGuard)
export class GamificationController {
  constructor(
    @Inject(GamificationService)
    private readonly gamificationService: GamificationService,
  ) {}

  @Get("me")
  getMySummary(@Req() request: AuthenticatedRequest) {
    const userId = request.user?.id;

    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }

    return this.gamificationService.getMySummary(userId);
  }
}
