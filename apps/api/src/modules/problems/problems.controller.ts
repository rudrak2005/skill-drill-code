import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Body,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";

import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";

import { CreateProblemDraftDto } from "./dto/create-problem-draft.dto.js";
import { ProblemsService } from "./problems.service.js";

@Controller("problems")
@UseGuards(AuthOriginGuard, AuthenticationGuard)
export class ProblemsController {
  constructor(private readonly problemsService: ProblemsService) {}

  @Post("drafts")
  createDraft(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateProblemDraftDto,
  ) {
    const authorId = request.user?.id;

    if (!authorId) {
      throw new UnauthorizedException("Authentication required.");
    }

    return this.problemsService.createDraft(authorId, dto);
  }

  @Get(":id/draft")
  getOwnDraft(
    @Req() request: AuthenticatedRequest,
    @Param("id", new ParseUUIDPipe()) problemId: string,
  ) {
    const authorId = request.user?.id;

    if (!authorId) {
      throw new UnauthorizedException("Authentication required.");
    }

    return this.problemsService.getOwnDraft(authorId, problemId);
  }
}