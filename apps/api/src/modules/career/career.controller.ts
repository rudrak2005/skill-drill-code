import {
  Body,
  Controller,
  Delete,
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
import { CareerService } from "./career.service.js";

@Controller("career")
@UseGuards(AuthenticationGuard, AuthOriginGuard)
export class CareerController {
  constructor(
    @Inject(CareerService) private readonly careerService: CareerService,
  ) {}

  private getUserId(req: AuthenticatedRequest): string {
    if (!req.user?.id) {
      throw new UnauthorizedException("User session required.");
    }
    return req.user.id;
  }

  @Get("jobs")
  async listJobs(
    @Req() req: AuthenticatedRequest,
    @Query("q") q?: string,
    @Query("roleType") roleType?: string,
    @Query("location") location?: string,
    @Query("workMode") workMode?: string,
    @Query("skill") skill?: string,
  ) {
    return this.careerService.listJobs(this.getUserId(req), {
      q,
      roleType,
      location,
      workMode,
      skill,
    });
  }

  @Post("jobs/refresh")
  async refreshJobs() {
    return this.careerService.refreshExpiredJobs();
  }

  @Get("applications")
  async listApplications(@Req() req: AuthenticatedRequest) {
    return this.careerService.listApplications(this.getUserId(req));
  }

  @Post("applications")
  async upsertApplication(
    @Req() req: AuthenticatedRequest,
    @Body() body: { jobId: string; status?: string; notes?: string },
  ) {
    return this.careerService.upsertApplication(this.getUserId(req), body);
  }

  @Delete("applications/:id")
  async deleteApplication(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    return this.careerService.deleteApplication(id, this.getUserId(req));
  }

  @Get("skill-match/:jobId")
  async skillMatch(
    @Req() req: AuthenticatedRequest,
    @Param("jobId") jobId: string,
  ) {
    return this.careerService.analyzeSkillMatch(this.getUserId(req), jobId);
  }
}
