import {
  Body,
  Controller,
  Get,
  Inject,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { HardeningService } from "./hardening.service.js";

@Controller("hardening")
@UseGuards(AuthenticationGuard, AuthOriginGuard)
export class HardeningController {
  constructor(
    @Inject(HardeningService)
    private readonly hardeningService: HardeningService,
  ) {}

  private getUserId(req: AuthenticatedRequest): string {
    if (!req.user?.id) {
      throw new UnauthorizedException("User session required.");
    }
    return req.user.id;
  }

  @Get("overview")
  async getOverview(@Req() req: AuthenticatedRequest) {
    return this.hardeningService.getOverview(this.getUserId(req));
  }

  @Post("audit")
  async runAudit(
    @Req() req: AuthenticatedRequest,
    @Body() body: { notes?: string },
  ) {
    return this.hardeningService.runAudit(this.getUserId(req), body?.notes);
  }

  @Post("restore-test")
  async runRestoreTest(@Req() req: AuthenticatedRequest) {
    return this.hardeningService.runRestoreTest(this.getUserId(req));
  }

  @Get("release")
  async getReleaseSummary(@Req() req: AuthenticatedRequest) {
    return this.hardeningService.getReleaseSummary(this.getUserId(req));
  }

  @Post("release/signoff")
  async signOffRelease(
    @Req() req: AuthenticatedRequest,
    @Body() body: { notes?: string },
  ) {
    return this.hardeningService.signOffRelease(
      this.getUserId(req),
      body?.notes,
    );
  }
}
