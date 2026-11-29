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

import {
  ProblemProgressService,
  type SubmissionHistoryQuery,
} from "./problem-progress.service.js";

@Controller("problems")
@UseGuards(AuthOriginGuard, AuthenticationGuard)
export class ProblemProgressController {
  constructor(
    @Inject(ProblemProgressService)
    private readonly progressService: ProblemProgressService,
  ) {}

  @Get("progress/me")
  getMyProgress(@Req() request: AuthenticatedRequest) {
    const userId = request.user?.id;

    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }

    return this.progressService.getMyProgress(userId);
  }

  @Get(":slug/submissions")
  getSubmissionHistory(
    @Req() request: AuthenticatedRequest,
    @Param("slug") slug: string,
    @Query() query: SubmissionHistoryQuery,
  ) {
    const userId = request.user?.id;

    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }

    return this.progressService.getSubmissionHistory(
      userId,
      slug,
      query,
    );
  }

  @Post(":slug/solve-sessions")
  startSolveSession(
    @Req() request: AuthenticatedRequest,
    @Param("slug") slug: string,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.progressService.startSolveSession(userId, slug);
  }

  @Post(":slug/solve-sessions/:sessionId/complete")
  completeSolveSession(
    @Req() request: AuthenticatedRequest,
    @Param("slug") slug: string,
    @Param("sessionId") sessionId: string,
    @Body() body: { submissionId?: string },
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.progressService.completeSolveSession(
      userId,
      slug,
      sessionId,
      body?.submissionId,
    );
  }
}