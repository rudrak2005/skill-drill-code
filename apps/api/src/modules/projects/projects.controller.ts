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
import { ProjectsService } from "./projects.service.js";

@Controller("projects")
@UseGuards(AuthenticationGuard, AuthOriginGuard)
export class ProjectsController {
  constructor(@Inject(ProjectsService) private readonly projectsService: ProjectsService) {}

  private getUserId(req: AuthenticatedRequest): string {
    if (!req.user?.id) {
      throw new UnauthorizedException("User session required.");
    }
    return req.user.id;
  }

  @Get("mapping")
  async getMapping(
    @Req() req: AuthenticatedRequest,
    @Query("concept") concept?: string,
    @Query("level") level?: string,
  ) {
    return this.projectsService.getConceptProjectMapping(this.getUserId(req), {
      concept,
      level,
    });
  }

  @Post("recommend")
  async recommend(
    @Req() req: AuthenticatedRequest,
    @Body() body: { concepts?: string[]; level?: string; goal?: string },
  ) {
    return this.projectsService.recommendProject(this.getUserId(req), body ?? {});
  }

  @Post("save")
  async saveBlueprint(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      slug?: string;
      title: string;
      level?: string;
      dsaConcepts?: string[];
      summary?: string;
      whyThisProject?: string;
      aiExplanation?: string;
      milestones?: string[];
      estimatedHours?: number;
    },
  ) {
    return this.projectsService.saveProjectBlueprint(this.getUserId(req), body);
  }

  @Get(":slug/architecture")
  async getArchitecture(@Req() req: AuthenticatedRequest, @Param("slug") slug: string) {
    return this.projectsService.getProjectArchitecture(this.getUserId(req), slug);
  }

  @Post(":slug/architecture")
  async saveArchitecture(
    @Req() req: AuthenticatedRequest,
    @Param("slug") slug: string,
    @Body() body: { overview?: string; customNotes?: string },
  ) {
    return this.projectsService.saveProjectArchitecture(
      this.getUserId(req),
      slug,
      body ?? {},
    );
  }

  @Get(":slug/builder")
  async getBuilder(@Req() req: AuthenticatedRequest, @Param("slug") slug: string) {
    return this.projectsService.getBuilderSession(this.getUserId(req), slug);
  }

  @Post(":slug/builder/checkpoint")
  async saveCheckpoint(
    @Req() req: AuthenticatedRequest,
    @Param("slug") slug: string,
    @Body() body: { stepIndex: number; code: string; markCompleted?: boolean },
  ) {
    return this.projectsService.saveBuilderCheckpoint(this.getUserId(req), slug, body);
  }

  @Post(":slug/builder/run-review")
  async runAndReview(
    @Req() req: AuthenticatedRequest,
    @Param("slug") slug: string,
    @Body() body: { stepIndex: number; code: string },
  ) {
    return this.projectsService.runAndReviewStep(this.getUserId(req), slug, body);
  }
}
