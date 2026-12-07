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
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { Public } from "../../common/decorators/public.decorator.js";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AdminRolesGuard } from "../admin/admin.guard.js";
import { hasAnyPrivilegedRole } from "../admin/admin-rbac.utils.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import type { EngineeringAiMode } from "./engineering.constants.js";
import { EngineeringAiService } from "./engineering-ai.service.js";
import { EngineeringSandboxService } from "./engineering-sandbox.service.js";
import { EngineeringService } from "./engineering.service.js";
import type { EngineeringProjectFile, EngineeringTestCaseSpec } from "./engineering-seed-challenges.js";

@Controller("engineering")
@UseGuards(AuthenticationGuard, AuthOriginGuard)
export class EngineeringController {
  constructor(
    @Inject(EngineeringService) private readonly engineering: EngineeringService,
    @Inject(EngineeringAiService) private readonly ai: EngineeringAiService,
    @Inject(EngineeringSandboxService) private readonly sandbox: EngineeringSandboxService,
  ) {}

  private getUserId(req: AuthenticatedRequest): string {
    if (!req.user?.id) {
      throw new UnauthorizedException("Authentication is required.");
    }
    return req.user.id;
  }

  private isAdmin(req: AuthenticatedRequest): boolean {
    return Boolean(req.user?.roles && hasAnyPrivilegedRole(req.user.roles));
  }

  @Public()
  @Get("sandbox/status")
  async getSandboxStatus() {
    return this.sandbox.getSandboxStatus();
  }

  @Public()
  @Get("challenges")
  async listChallenges(
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("search") search?: string,
    @Query("category") category?: string,
    @Query("difficulty") difficulty?: string,
    @Query("language") language?: string,
    @Query("sourceType") sourceType?: string,
  ) {
    return this.engineering.listChallenges({
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      search,
      category,
      difficulty,
      language,
      sourceType,
      includeUnpublished: false,
    });
  }

  @UseGuards(AdminRolesGuard)
  @Get("admin/challenges")
  async listAdminChallenges(
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("status") status?: string,
    @Query("search") search?: string,
  ) {
    return this.engineering.listChallenges({
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      status,
      search,
      includeUnpublished: true,
    });
  }

  @Public()
  @Get("challenges/:idOrSlug")
  async getChallenge(
    @Req() req: AuthenticatedRequest,
    @Param("idOrSlug") idOrSlug: string,
  ) {
    return this.engineering.getChallengeDetail(idOrSlug, this.isAdmin(req));
  }

  @UseGuards(AdminRolesGuard)
  @Post("challenges")
  async createChallenge(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      slug: string;
      title: string;
      description: string;
      category: string;
      difficulty?: string;
      language: string;
      estimatedMinutes?: number;
      skillsTested?: string[];
      sourceType?: string;
      aiPolicy?: string;
      setupInstructions: string;
      taskInstructions: string;
      evaluationCriteria?: string[];
      baselineFiles: EngineeringProjectFile[];
      publicTests: EngineeringTestCaseSpec[];
      hiddenTests?: EngineeringTestCaseSpec[];
      referencePatch?: string;
      repositoryMeta?: {
        sourceUrl?: string;
        owner?: string;
        repoName?: string;
        licenseId?: string;
        attribution?: string;
        commitSha?: string;
        baseCommitSha?: string;
        datasetId?: string;
        validationStatus?: string;
      };
    },
  ) {
    return this.engineering.createChallenge(this.getUserId(req), body);
  }

  @UseGuards(AdminRolesGuard)
  @Patch("challenges/:id")
  async updateChallenge(
    @Param("id") id: string,
    @Body()
    body: Partial<{
      title: string;
      description: string;
      aiPolicy: string;
      setupInstructions: string;
      taskInstructions: string;
    }>,
  ) {
    return this.engineering.updateChallenge(id, body);
  }

  @UseGuards(AdminRolesGuard)
  @Post("challenges/:id/review")
  async reviewChallenge(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { decision: "APPROVE" | "REJECT" | "REQUEST_CHANGES"; notes?: string },
  ) {
    return this.engineering.reviewChallenge(
      id,
      this.getUserId(req),
      body.decision,
      body.notes,
    );
  }

  @UseGuards(AdminRolesGuard)
  @Post("challenges/:id/publish")
  async publishChallenge(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    return this.engineering.publishChallenge(id, this.getUserId(req));
  }

  @UseGuards(AdminRolesGuard)
  @Post("repositories/import")
  async importRepository(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      sourceType: "GITHUB" | "SWE_BENCH" | "BUGSINPY";
      sourceUrl?: string;
      commitSha?: string;
      sweBenchTask?: {
        instanceId: string;
        repo: string;
        baseCommit: string;
        problemStatement: string;
        patch?: string;
        testPatch?: string;
        licenseId?: string;
      };
      bugsInPyTask?: {
        project: string;
        bugId: string;
        buggyCommit: string;
        fixedCommit?: string;
        testCommand?: string;
        summary: string;
      };
    },
  ) {
    return this.engineering.importRepository(this.getUserId(req), body);
  }

  @Post("sessions")
  async startSession(
    @Req() req: AuthenticatedRequest,
    @Body() body: { challengeId: string },
  ) {
    return this.engineering.startSession(this.getUserId(req), body.challengeId);
  }

  @Get("sessions/mine")
  async listMySessions(@Req() req: AuthenticatedRequest) {
    return this.engineering.listMySubmissions(this.getUserId(req));
  }

  @Get("sessions/:id")
  async getSession(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    return this.engineering.getSession(this.getUserId(req), id);
  }

  @Post("sessions/:id/save")
  async saveSession(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body()
    body: {
      files: EngineeringProjectFile[];
      activeFilePath?: string;
      technicalExplanation?: string;
      snapshotLabel?: string;
    },
  ) {
    return this.engineering.saveSession(this.getUserId(req), id, body);
  }

  @Post("sessions/:id/run")
  async runPublicTests(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    return this.engineering.runExecution(this.getUserId(req), id, "PUBLIC_TESTS");
  }

  @Post("sessions/:id/submit")
  async submitSession(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { technicalExplanation?: string },
  ) {
    return this.engineering.submitSession(this.getUserId(req), id, body ?? {});
  }

  @Post("sessions/:id/terminate")
  async terminateSession(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    return this.engineering.terminateSession(this.getUserId(req), id);
  }

  @Post("ai/assist")
  async aiAssist(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      sessionId: string;
      mode: EngineeringAiMode;
      prompt: string;
      activeFilePath?: string;
      hintLevel?: number;
    },
  ) {
    return this.ai.assist({
      userId: this.getUserId(req),
      sessionId: body.sessionId,
      mode: body.mode,
      prompt: body.prompt,
      activeFilePath: body.activeFilePath,
      hintLevel: body.hintLevel,
    });
  }

  @Post("ai/logs/:logId/decision")
  async aiDecision(
    @Req() req: AuthenticatedRequest,
    @Param("logId") logId: string,
    @Body() body: { accepted: boolean },
  ) {
    return this.ai.recordAgentDecision({
      userId: this.getUserId(req),
      logId,
      accepted: Boolean(body.accepted),
    });
  }

  @Get("interviews")
  async listInterviews(@Req() req: AuthenticatedRequest) {
    return this.engineering.listInterviews(this.getUserId(req));
  }

  @Post("interviews")
  async createInterview(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      title: string;
      format: string;
      challengeId: string;
      durationMinutes?: number;
      aiPolicy?: string;
    },
  ) {
    return this.engineering.createInterview(this.getUserId(req), body);
  }

  @Post("interviews/:id/submit")
  async submitInterview(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { checklistJson?: unknown[]; summaryNotes?: string; sessionId?: string },
  ) {
    return this.engineering.submitInterview(this.getUserId(req), id, body ?? {});
  }

  @Public()
  @Get("system-design/topics")
  getSystemDesignTopics() {
    return this.engineering.listSystemDesignTopics();
  }

  @Get("system-design/designs")
  async listUserDesigns(@Req() req: AuthenticatedRequest) {
    return this.engineering.listUserSystemDesigns(this.getUserId(req));
  }

  @Post("system-design/designs")
  async saveUserDesign(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      topicSlug: string;
      title: string;
      functionalReqs?: string[];
      nonFunctionalReqs?: string[];
      apiContracts?: string[];
      schemaDesign?: string[];
      components?: string[];
      dataFlow?: string[];
      scalingStrategy?: string;
      failureHandling?: string;
      securityNotes?: string;
      tradeoffs?: string;
      diagramJson?: Record<string, unknown>;
    },
  ) {
    return this.engineering.saveSystemDesign(this.getUserId(req), body);
  }

  @Get("analytics/overview")
  async getAnalyticsOverview(@Req() req: AuthenticatedRequest) {
    return this.engineering.getAnalyticsOverview(this.getUserId(req));
  }
}
