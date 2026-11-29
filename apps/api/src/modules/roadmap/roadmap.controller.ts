import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { RoadmapService } from "./roadmap.service.js";
import type { RoadmapTargetInput } from "./roadmap.utils.js";

@Controller("roadmap")
@UseGuards(AuthOriginGuard, AuthenticationGuard)
export class RoadmapController {
  constructor(
    @Inject(RoadmapService)
    private readonly roadmapService: RoadmapService,
  ) {}

  @Get()
  getMyRoadmap(@Req() request: AuthenticatedRequest) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.roadmapService.getUserRoadmap(userId);
  }

  @Post("refresh")
  refreshMyRoadmap(@Req() request: AuthenticatedRequest) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.roadmapService.getUserRoadmap(userId);
  }

  @Patch("target")
  updateTarget(
    @Req() request: AuthenticatedRequest,
    @Body() body: RoadmapTargetInput,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.roadmapService.updateTarget(userId, body);
  }

  @Post("tasks/:taskId/toggle")
  toggleTask(
    @Req() request: AuthenticatedRequest,
    @Param("taskId") taskId: string,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.roadmapService.toggleDailyTask(userId, taskId);
  }
}
