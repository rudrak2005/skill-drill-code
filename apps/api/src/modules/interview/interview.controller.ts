import {
  Body,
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
import { InterviewService } from "./interview.service.js";

@Controller("interview")
@UseGuards(AuthOriginGuard, AuthenticationGuard)
export class InterviewController {
  constructor(
    @Inject(InterviewService)
    private readonly interviewService: InterviewService,
  ) {}

  @Get("sessions")
  listSessions(@Req() request: AuthenticatedRequest) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.interviewService.listSessions(userId);
  }

  @Post("sessions")
  startSession(
    @Req() request: AuthenticatedRequest,
    @Body() body: { topic?: string; interviewType?: string; difficulty?: string },
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.interviewService.startSession(userId, body ?? {});
  }

  @Get("sessions/:id")
  getSession(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.interviewService.getSession(id, userId);
  }

  @Post("sessions/:id/message")
  sendTurn(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { message?: string },
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.interviewService.sendTurn(id, userId, body?.message ?? "");
  }

  @Post("sessions/:id/complete")
  completeSession(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.interviewService.completeAndGenerateReport(id, userId);
  }
}
