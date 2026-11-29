import {
  Body,
  Controller,
  Delete,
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
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import {
  AssessmentsService,
  type UpdateControlsInput,
  type UpsertAssessmentInput,
} from "./assessments.service.js";
import type {
  AttemptQuestionAnswerInput,
  AutoSelectRequest,
} from "./assessments.utils.js";

@Controller("assessments")
@UseGuards(AuthOriginGuard, AuthenticationGuard)
export class AssessmentsController {
  constructor(
    @Inject(AssessmentsService)
    private readonly assessmentsService: AssessmentsService,
  ) {}

  @Get("question-bank")
  getQuestionBank(@Req() request: AuthenticatedRequest) {
    if (!request.user?.id) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.assessmentsService.getQuestionBank();
  }

  @Post("auto-select")
  autoSelect(
    @Req() request: AuthenticatedRequest,
    @Body() body: AutoSelectRequest,
  ) {
    if (!request.user?.id) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.assessmentsService.autoSelect(body ?? {});
  }

  @Get()
  listAssessments(@Req() request: AuthenticatedRequest) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.assessmentsService.listAssessments(userId);
  }

  @Post()
  createAssessment(
    @Req() request: AuthenticatedRequest,
    @Body() body: UpsertAssessmentInput,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.assessmentsService.createAssessment(userId, body);
  }

  @Get(":id")
  getAssessment(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.assessmentsService.getAssessmentById(id, userId);
  }

  @Patch(":id")
  updateAssessment(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: Partial<UpsertAssessmentInput>,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.assessmentsService.updateAssessment(id, userId, body ?? {});
  }

  @Delete(":id")
  deleteAssessment(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.assessmentsService.deleteAssessment(id, userId);
  }

  // --- Day 52: Assessment Controls ---

  @Patch(":id/controls")
  updateControls(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: UpdateControlsInput,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.assessmentsService.updateControls(id, userId, body ?? {});
  }

  @Get(":id/invitations")
  listInvitations(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.assessmentsService.listInvitations(id, userId);
  }

  @Post(":id/invitations")
  createInvitation(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { email: string; expiresAt?: string | null },
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.assessmentsService.createInvitation(id, userId, body);
  }

  @Post(":id/invitations/:invitationId/revoke")
  revokeInvitation(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Param("invitationId") invitationId: string,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.assessmentsService.revokeInvitation(id, invitationId, userId);
  }

  @Get(":id/access")
  checkAccess(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Query("token") inviteToken?: string,
  ) {
    const userId = request.user?.id;
    const userEmail = request.user?.email ?? "";
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.assessmentsService.checkAccess(id, userId, userEmail, inviteToken);
  }

  @Post(":id/start")
  startAttempt(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { inviteToken?: string },
  ) {
    const userId = request.user?.id;
    const userEmail = request.user?.email ?? "";
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.assessmentsService.startAttempt(
      id,
      userId,
      userEmail,
      body?.inviteToken,
    );
  }

  // --- Day 53: Assessment Results ---

  @Post(":id/attempts/:attemptId/submit")
  submitAttempt(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Param("attemptId") attemptId: string,
    @Body()
    body: { answers?: AttemptQuestionAnswerInput[]; tabSwitchCount?: number },
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.assessmentsService.submitAttempt(id, attemptId, userId, body ?? {});
  }

  @Patch(":id/attempts/:attemptId/grade")
  manualGradeAttempt(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Param("attemptId") attemptId: string,
    @Body() body: { manualScore: number; reviewerNote?: string },
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.assessmentsService.manualGradeAttempt(id, attemptId, userId, body);
  }

  @Get(":id/results")
  getResults(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.assessmentsService.getAssessmentResults(id, userId);
  }

  @Get(":id/results/export")
  exportResults(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Query("format") format?: "csv" | "json",
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.assessmentsService.exportResults(id, userId, format ?? "csv");
  }
}
