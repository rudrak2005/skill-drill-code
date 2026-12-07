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
import { Public } from "../../common/decorators/public.decorator.js";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AdminRolesGuard } from "../admin/admin.guard.js";
import { hasAnyPrivilegedRole } from "../admin/admin-rbac.utils.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { CompanyBankService } from "./company-bank.service.js";

@Controller("company-bank")
@UseGuards(AuthenticationGuard, AuthOriginGuard)
export class CompanyBankController {
  constructor(
    @Inject(CompanyBankService) private readonly companyBank: CompanyBankService,
  ) {}

  private getUserId(req: AuthenticatedRequest): string {
    if (!req.user?.id) {
      throw new UnauthorizedException("Authentication is required.");
    }
    return req.user.id;
  }

  @Public()
  @Get("companies")
  async listCompanies() {
    return this.companyBank.listCompanies();
  }

  @UseGuards(AdminRolesGuard)
  @Post("companies")
  async createCompany(
    @Body()
    body: {
      slug: string;
      name: string;
      industry?: string;
      headquarters?: string;
      description: string;
    },
  ) {
    return this.companyBank.createCompany(body);
  }

  @Public()
  @Get("questions")
  async listQuestions(
    @Req() req: AuthenticatedRequest,
    @Query("company") companySlug?: string,
    @Query("role") role?: string,
    @Query("experienceLevel") experienceLevel?: string,
    @Query("year") year?: string,
    @Query("round") round?: string,
    @Query("category") category?: string,
    @Query("difficulty") difficulty?: string,
    @Query("interviewType") interviewType?: string,
    @Query("campusType") campusType?: string,
    @Query("verificationStatus") verificationStatus?: string,
    @Query("search") search?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.companyBank.listQuestions({
      companySlug,
      role,
      experienceLevel,
      interviewYear: year ? Number(year) : undefined,
      roundNumber: round ? Number(round) : undefined,
      category,
      difficulty,
      interviewType,
      campusType,
      verificationStatus,
      search,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      includeUnpublished: false,
      userId: req.user?.id,
    });
  }

  @UseGuards(AdminRolesGuard)
  @Get("admin/questions")
  async listAdminQuestions(
    @Query("company") companySlug?: string,
    @Query("verificationStatus") verificationStatus?: string,
    @Query("page") page?: string,
  ) {
    return this.companyBank.listQuestions({
      companySlug,
      verificationStatus,
      page: page ? Number(page) : undefined,
      limit: 50,
      includeUnpublished: true,
    });
  }

  @UseGuards(AdminRolesGuard)
  @Post("questions")
  async createQuestion(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      companyId: string;
      linkedProblemId?: string;
      linkedEngineeringChallengeId?: string;
      jobRole: string;
      experienceLevel?: string;
      interviewType?: string;
      campusType?: string;
      interviewYear?: number;
      roundNumber?: number;
      roundType: string;
      category: string;
      difficulty?: string;
      title: string;
      questionStatement: string;
      constraintsText?: string;
      examples?: Array<{ input: string; output: string }>;
      expectedSkills?: string[];
      sourceUrl?: string;
      sourceType?: string;
      attribution?: string;
      verificationStatus?: string;
    },
  ) {
    return this.companyBank.createQuestion(this.getUserId(req), body);
  }

  @UseGuards(AdminRolesGuard)
  @Post("questions/bulk-import")
  async bulkImport(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      companyId: string;
      questions: Array<{
        jobRole: string;
        roundType: string;
        category: string;
        title: string;
        questionStatement: string;
        sourceUrl?: string;
        sourceType?: string;
        attribution?: string;
      }>;
    },
  ) {
    return this.companyBank.bulkImportQuestions(
      this.getUserId(req),
      body.companyId,
      body.questions ?? [],
    );
  }

  @UseGuards(AdminRolesGuard)
  @Post("questions/:id/verify")
  async verifyQuestion(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body()
    body: {
      newStatus:
        | "UNVERIFIED"
        | "CANDIDATE_REPORTED"
        | "SOURCE_VERIFIED"
        | "ADMIN_REVIEWED"
        | "OUTDATED"
        | "DISPUTED";
      notes?: string;
    },
  ) {
    if (!req.user?.roles || !hasAnyPrivilegedRole(req.user.roles)) {
      throw new UnauthorizedException("Admin privileges required.");
    }
    return this.companyBank.verifyQuestion(
      id,
      this.getUserId(req),
      body.newStatus,
      body.notes,
    );
  }

  @UseGuards(AdminRolesGuard)
  @Post("questions/:id/publish")
  async publishQuestion(@Param("id") id: string) {
    return this.companyBank.publishQuestion(id);
  }

  @Post("questions/:id/bookmark")
  async toggleBookmark(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    return this.companyBank.toggleBookmark(this.getUserId(req), id);
  }

  @Post("questions/:id/progress")
  async updateProgress(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { status: "TODO" | "ATTEMPTED" | "SOLVED" },
  ) {
    return this.companyBank.updateProgress(this.getUserId(req), id, body.status);
  }

  @Get("dashboard")
  async getDashboard(@Req() req: AuthenticatedRequest) {
    return this.companyBank.getDashboardSummary(this.getUserId(req));
  }

  @Post("simulations")
  async startSimulation(
    @Req() req: AuthenticatedRequest,
    @Body() body: { companySlug: string; templateId: string },
  ) {
    return this.companyBank.startSimulation(
      this.getUserId(req),
      body.companySlug,
      body.templateId,
    );
  }

  @Post("simulations/:id/advance")
  async advanceSimulation(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { complete?: boolean },
  ) {
    return this.companyBank.advanceSimulation(
      this.getUserId(req),
      id,
      Boolean(body?.complete),
    );
  }
}
