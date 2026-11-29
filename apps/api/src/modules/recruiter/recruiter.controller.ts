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
import { RecruiterService } from "./recruiter.service.js";
import type { RecruiterRole } from "./recruiter.utils.js";

@Controller("recruiter")
@UseGuards(AuthenticationGuard, AuthOriginGuard)
export class RecruiterController {
  constructor(
    @Inject(RecruiterService) private readonly recruiterService: RecruiterService,
  ) {}

  private getUser(req: AuthenticatedRequest) {
    if (!req.user?.id) {
      throw new UnauthorizedException("User session required.");
    }
    return req.user;
  }

  @Get("workspace")
  async getWorkspace(@Req() req: AuthenticatedRequest) {
    return this.recruiterService.getRecruiterWorkspace(this.getUser(req).id);
  }

  @Post("org")
  async createOrg(
    @Req() req: AuthenticatedRequest,
    @Body() body: { name: string; domain?: string },
  ) {
    const u = this.getUser(req);
    return this.recruiterService.createOrUpdateOrg(
      u.id,
      u.email ?? "admin@company.com",
      body,
    );
  }

  @Post("members")
  async addMember(
    @Req() req: AuthenticatedRequest,
    @Body() body: { email: string; role?: RecruiterRole },
  ) {
    return this.recruiterService.addOrgMember(this.getUser(req).id, body);
  }

  @Get("candidates")
  async searchCandidates(
    @Query("q") q?: string,
    @Query("minScore") minScore?: string,
  ) {
    return this.recruiterService.searchCandidates({
      q,
      minScore: minScore ? Number(minScore) : 0,
    });
  }

  @Post("assessments")
  async createAssessment(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      title: string;
      roleTitle?: string;
      skills?: string[];
      difficulty?: string;
      durationMinutes?: number;
    },
  ) {
    return this.recruiterService.createRecruiterAssessment(
      this.getUser(req).id,
      body,
    );
  }

  @Get("workflow")
  async getWorkflow(@Req() req: AuthenticatedRequest) {
    return this.recruiterService.getWorkflowDashboard(this.getUser(req).id);
  }

  @Post("invites")
  async inviteCandidate(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: { candidateEmail: string; candidateName?: string; assessmentId?: string },
  ) {
    const u = this.getUser(req);
    return this.recruiterService.inviteCandidate(
      u.id,
      u.email ?? "recruiter@company.com",
      body,
    );
  }

  @Post("pipeline/:id/stage")
  async updateStage(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body()
    body: { stage?: string; score?: number; shortlisted?: boolean; notes?: string },
  ) {
    const u = this.getUser(req);
    return this.recruiterService.updatePipelineStage(
      id,
      u.id,
      u.email ?? "recruiter@company.com",
      body ?? {},
    );
  }
}
