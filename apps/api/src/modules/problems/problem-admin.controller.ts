
import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";

import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";

import { CreateProblemDraftDto } from "./dto/create-problem-draft.dto.js";
import { ReviewProblemDto } from "./dto/problem-admin.dto.js";
import { ProblemPublishingService } from "./problem-publishing.service.js";
import { ProblemsService } from "./problems.service.js";


type ProblemPermission =
  | "problem.create"
  | "problem.edit.own"
  | "problem.review"
  | "problem.publish"
  | "problem.archive";

@Controller("admin/problems")
@UseGuards(AuthOriginGuard, AuthenticationGuard)
export class ProblemAdminController {
 constructor(
  @Inject(ProblemsService)
  private readonly problemsService: ProblemsService,

  @Inject(ProblemPublishingService)
  private readonly publishingService: ProblemPublishingService,
) {}

  private requirePermission(
    request: AuthenticatedRequest,
    permission: ProblemPermission,
  ) {
    const user = request.user;

    if (!user) {
      throw new UnauthorizedException("Authentication required.");
    }

    if (!user.permissions.includes(permission)) {
      throw new ForbiddenException("Insufficient permissions.");
    }

    return user;
  }

  @Post("drafts")
  createDraft(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateProblemDraftDto,
  ) {
    const user = this.requirePermission(request, "problem.create");

    return this.problemsService.createDraft(user.id, dto);
  }

  @Get(":id/draft")
  getDraft(
    @Req() request: AuthenticatedRequest,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    const user = this.requirePermission(request, "problem.edit.own");

    return this.problemsService.getOwnDraft(user.id, id);
  }

  @Post(":id/submit")
  submit(
    @Req() request: AuthenticatedRequest,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    const user = this.requirePermission(request, "problem.edit.own");

    return this.publishingService.submitForReview(id, user.id);
  }

  @Post(":id/review")
  review(
    @Req() request: AuthenticatedRequest,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() dto: ReviewProblemDto,
  ) {
    const user = this.requirePermission(request, "problem.review");

    return this.publishingService.review(id, user.id, dto);
  }

  @Post(":id/publish")
  publish(
    @Req() request: AuthenticatedRequest,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    const user = this.requirePermission(request, "problem.publish");

    return this.publishingService.publish(id, user.id);
  }

  @Post(":id/archive")
  archive(
    @Req() request: AuthenticatedRequest,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    const user = this.requirePermission(request, "problem.archive");

    return this.publishingService.archive(id, user.id);
  }

  @Post(":id/versions")
  createVersion(
    @Req() request: AuthenticatedRequest,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() dto: CreateProblemDraftDto,
  ) {
    const user = this.requirePermission(request, "problem.edit.own");

    return this.problemsService.createVersion(id, user.id, dto);
  }
}
