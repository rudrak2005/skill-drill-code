import {
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { SkillsService } from "./skills.service.js";

@Controller("skills")
@UseGuards(AuthOriginGuard, AuthenticationGuard)
export class SkillsController {
  constructor(
    @Inject(SkillsService)
    private readonly skillsService: SkillsService,
  ) {}

  @Get("graph")
  getMySkillGraph(@Req() request: AuthenticatedRequest) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.skillsService.getUserSkillGraph(userId);
  }

  @Post("graph/refresh")
  refreshMySkillGraph(@Req() request: AuthenticatedRequest) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.skillsService.refreshUserSkillGraph(userId);
  }

  @Get("topics/:topicSlug")
  getTopicDetail(
    @Req() request: AuthenticatedRequest,
    @Param("topicSlug") topicSlug: string,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.skillsService.getTopicDetail(userId, topicSlug);
  }
}
