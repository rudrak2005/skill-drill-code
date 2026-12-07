import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import { Public } from "../../common/decorators/public.decorator.js";
import { AdminRolesGuard } from "../admin/admin.guard.js";
import type { PublishMode, QuestionSubject, VariantType } from "./question-generation.constants.js";
import { QuestionGenerationService } from "./question-generation.service.js";

type AuthenticatedRequest = Request & { user?: { id: string } };

@Controller("question-generation")
export class QuestionGenerationController {
  constructor(
    @Inject(QuestionGenerationService)
    private readonly service: QuestionGenerationService,
  ) {}

  @UseGuards(AdminRolesGuard)
  @Get("status")
  getStatus() {
    return this.service.getStatusAndDashboard();
  }

  @UseGuards(AdminRolesGuard)
  @Patch("schedule")
  updateSchedule(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      timezone?: string;
      paused?: boolean;
      weekdayDsaTarget?: number;
      weekendSubjectTarget?: number;
      weekendEngineeringTarget?: number;
      publishMode?: PublishMode;
      enabledSubjects?: QuestionSubject[];
    },
  ) {
    return this.service.updateSchedule(req.user?.id ?? "admin", body);
  }

  @UseGuards(AdminRolesGuard)
  @Get("providers")
  getProviders() {
    return this.service.getProviderConfigs();
  }

  @UseGuards(AdminRolesGuard)
  @Patch("providers/:providerKey")
  updateProvider(
    @Req() req: AuthenticatedRequest,
    @Param("providerKey") providerKey: string,
    @Body()
    body: {
      enabled?: boolean;
      priority?: number;
      defaultModel?: string | null;
      dailyLimit?: number;
    },
  ) {
    return this.service.updateProviderConfig(req.user?.id ?? "admin", providerKey, body);
  }

  @UseGuards(AdminRolesGuard)
  @Post("research/discover")
  discoverResearch(
    @Body()
    body: {
      company?: string;
      role?: string;
      interviewType?: string;
      round?: string;
      limit?: number;
    },
  ) {
    return this.service.discoverResearchSignals(body);
  }

  @UseGuards(AdminRolesGuard)
  @Post("generate")
  generateOne(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      primarySubject: QuestionSubject;
      variantType?: VariantType;
      researchContext?: {
        companyQuestionId?: string;
        sourceCompany?: string;
        sourceUrl?: string;
        excerpt?: string;
        topics?: string[];
      };
    },
  ) {
    return this.service.generateOriginalCandidate({
      actorUserId: req.user?.id,
      primarySubject: body.primarySubject,
      variantType: body.variantType,
      researchContext: body.researchContext,
    });
  }

  @UseGuards(AdminRolesGuard)
  @Post("batches/run")
  runBatch(
    @Req() req: AuthenticatedRequest,
    @Body() body: { triggerType?: "SCHEDULED" | "MANUAL" },
  ) {
    return this.service.runScheduledBatch({
      actorUserId: req.user?.id,
      triggerType: body.triggerType ?? "MANUAL",
    });
  }

  @UseGuards(AdminRolesGuard)
  @Get("candidates")
  listCandidates(
    @Query("status") status?: string,
    @Query("subject") subject?: string,
    @Query("difficulty") difficulty?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.service.listCandidates({
      status,
      subject,
      difficulty,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @UseGuards(AdminRolesGuard)
  @Get("candidates/:id")
  getCandidate(@Param("id") id: string) {
    return this.service.getCandidateById(id);
  }

  @UseGuards(AdminRolesGuard)
  @Post("candidates/:id/review")
  reviewCandidate(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body()
    body: {
      decision: "APPROVE" | "REJECT" | "NEEDS_REVISION" | "ARCHIVE";
      notes?: string;
    },
  ) {
    return this.service.reviewCandidate(id, req.user?.id ?? "admin", body.decision, body.notes);
  }

  @UseGuards(AdminRolesGuard)
  @Post("candidates/:id/publish")
  publishCandidate(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body?: { setAsDaily?: boolean },
  ) {
    return this.service.publishCandidate(id, req.user?.id ?? "admin", {
      setAsDaily: Boolean(body?.setAsDaily),
    });
  }

  @Public()
  @Get("published")
  listPublished(
    @Query("subject") subject?: string,
    @Query("difficulty") difficulty?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.service.listPublishedQuestions({
      subject,
      difficulty,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Post("published/:id/ambiguity")
  reportAmbiguity(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { reason: string },
  ) {
    return this.service.reportAmbiguity(id, req.user?.id ?? "student", body.reason ?? "");
  }
}
