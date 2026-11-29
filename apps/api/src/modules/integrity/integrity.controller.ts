import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Put,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { IntegrityService } from "./integrity.service.js";

@Controller("integrity")
@UseGuards(AuthenticationGuard, AuthOriginGuard)
export class IntegrityController {
  constructor(
    @Inject(IntegrityService) private readonly integrityService: IntegrityService,
  ) {}

  private getUserId(req: AuthenticatedRequest): string {
    if (!req.user?.id) {
      throw new UnauthorizedException("User session required.");
    }
    return req.user.id;
  }

  @Get("policies")
  async listPolicies() {
    return this.integrityService.listPolicies();
  }

  @Put("policies/:scope")
  async updatePolicy(
    @Param("scope") scope: string,
    @Body()
    body: {
      allowCopy?: boolean;
      allowPaste?: boolean;
      blockExternalPaste?: boolean;
      visibleNotice?: string;
    },
  ) {
    return this.integrityService.updatePolicy(scope, body ?? {});
  }

  @Post("events")
  async logEvent(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      scope?: string;
      eventType: string;
      severity?: string;
      details?: Record<string, unknown>;
    },
  ) {
    return this.integrityService.logAuditEvent(this.getUserId(req), body);
  }

  @Get("dashboard")
  async dashboard() {
    return this.integrityService.getReviewDashboard();
  }

  @Post("analyze")
  async analyze(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      submissionRef?: string;
      code: string;
      compareCode?: string;
      solveSeconds?: number;
      tabSwitches?: number;
      pasteEvents?: number;
      sharedIpAccounts?: number;
    },
  ) {
    return this.integrityService.analyzeSubmission(this.getUserId(req), body);
  }

  @Post("flags/:id/review")
  async reviewFlag(
    @Param("id") id: string,
    @Body()
    body: { status: "REVIEWED" | "DISMISSED" | "CONFIRMED"; reviewerNotes?: string },
  ) {
    return this.integrityService.reviewFlag(id, body);
  }
}
