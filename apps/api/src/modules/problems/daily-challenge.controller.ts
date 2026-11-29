import {
  Controller,
  Get,
  Inject,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";

import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import {
  DailyChallengeService,
  type DailyChallengeHistoryQuery,
} from "./daily-challenge.service.js";

@Controller("daily-challenge")
@UseGuards(AuthOriginGuard, AuthenticationGuard)
export class DailyChallengeController {
  constructor(
    @Inject(DailyChallengeService)
    private readonly dailyChallengeService: DailyChallengeService,
  ) {}

  @Get("today")
  getToday(@Req() request: AuthenticatedRequest) {
    const userId = request.user?.id;

    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }

    return this.dailyChallengeService.getToday(userId);
  }

  @Get("history")
  getHistory(
    @Req() request: AuthenticatedRequest,
    @Query() query: DailyChallengeHistoryQuery,
  ) {
    const userId = request.user?.id;

    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }

    return this.dailyChallengeService.getHistory(userId, query);
  }
}
