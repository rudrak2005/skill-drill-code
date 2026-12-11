import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";

import { Public } from "../../common/decorators/public.decorator.js";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator.js";
import { PermissionsGuard } from "../../common/guards/permissions.guard.js";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import type { CreateExecutionJobBody } from "../problems/execution-jobs.service.js";
import { ExecutionRateLimitGuard } from "../problems/execution-rate-limit.guard.js";
import { ContestsService, type CreateContestBody } from "./contests.service.js";

@Controller("contests")
export class ContestsController {
  constructor(
    @Inject(ContestsService)
    private readonly contestsService: ContestsService,
  ) {}

  @Get()
  @Public()
  listPublic() {
    return this.contestsService.listPublic();
  }

  @Get("landing-highlights")
  @Public()
  getLandingHighlights() {
    return this.contestsService.getLandingHighlights();
  }

  @Get(":slug/me")
  @UseGuards(AuthOriginGuard, AuthenticationGuard)
  getMyState(@Param("slug") slug: string, @Req() request: AuthenticatedRequest) {
    const userId = request.user?.id;
    if (!userId) throw new UnauthorizedException("Authentication required.");
    return this.contestsService.getMyState(slug, userId);
  }

  @Post()
  @UseGuards(AuthOriginGuard, AuthenticationGuard, PermissionsGuard)
  @RequirePermissions("contest.create")
  create(@Body() body: CreateContestBody) {
    return this.contestsService.create(body);
  }

  @Get(":slug/leaderboard/history")
  @Public()
  getLeaderboardHistory(@Param("slug") slug: string) {
    return this.contestsService.getLeaderboardHistory(slug);
  }

  @Get(":slug/leaderboard")
  @Public()
  getLeaderboard(@Param("slug") slug: string) {
    return this.contestsService.getLeaderboard(slug);
  }

  @Get(":slug/live-leaderboard")
  @Public()
  getLiveLeaderboard(@Param("slug") slug: string) {
    return this.contestsService.getLiveLeaderboard(slug);
  }
  @Get(":slug")
  @Public()
  getPublicBySlug(@Param("slug") slug: string) {
    return this.contestsService.getPublicBySlug(slug);
  }

  @Post(":slug/join")
  @UseGuards(AuthOriginGuard, AuthenticationGuard)
  join(@Param("slug") slug: string, @Req() request: AuthenticatedRequest) {
    const userId = request.user?.id;
    if (!userId) throw new UnauthorizedException("Authentication required.");
    return this.contestsService.join(slug, userId);
  }

  @Post(":slug/problems/:problemSlug/jobs")
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(AuthOriginGuard, AuthenticationGuard, ExecutionRateLimitGuard)
  enqueueContestSubmission(
    @Param("slug") slug: string,
    @Param("problemSlug") problemSlug: string,
    @Body() body: CreateExecutionJobBody,
    @Req() request: AuthenticatedRequest,
    @Headers("idempotency-key") idempotencyKey?: string,
  ) {
    const userId = request.user?.id;
    if (!userId) throw new UnauthorizedException("Authentication required.");
    return this.contestsService.enqueueContestSubmission(slug, problemSlug, userId, body, idempotencyKey);
  }
}
