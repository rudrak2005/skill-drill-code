import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { RecommendationsService } from "./recommendations.service.js";
import type { RecommendationStrategy } from "./recommendations.utils.js";

@Controller("recommendations")
@UseGuards(AuthOriginGuard, AuthenticationGuard)
export class RecommendationsController {
  constructor(
    @Inject(RecommendationsService)
    private readonly recommendationsService: RecommendationsService,
  ) {}

  @Get()
  getMyRecommendations(
    @Req() request: AuthenticatedRequest,
    @Query("strategy") strategy?: RecommendationStrategy,
    @Query("limit") limit?: string,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    const numLimit = limit ? Number.parseInt(limit, 10) : undefined;
    return this.recommendationsService.getUserRecommendations(userId, {
      strategy,
      limit: Number.isNaN(numLimit) ? undefined : numLimit,
    });
  }

  @Post("refresh")
  refreshMyRecommendations(@Req() request: AuthenticatedRequest) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.recommendationsService.getUserRecommendations(userId);
  }

  @Post(":problemId/dismiss")
  dismissRecommendation(
    @Req() request: AuthenticatedRequest,
    @Param("problemId") problemId: string,
    @Body("strategy") strategy: RecommendationStrategy,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.recommendationsService.dismissRecommendation(
      userId,
      problemId,
      strategy || "WEAK_TOPIC",
    );
  }
}
