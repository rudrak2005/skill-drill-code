import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { PassportService } from "./passport.service.js";
import type {
  PassportCertificate,
  PassportInterviewPracticeInput,
  PassportProjectInput,
} from "./passport.utils.js";

@Controller("passport")
@UseGuards(AuthOriginGuard, AuthenticationGuard)
export class PassportController {
  constructor(
    @Inject(PassportService)
    private readonly passportService: PassportService,
  ) {}

  @Get()
  getMyPassport(@Req() request: AuthenticatedRequest) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.passportService.getUserPassport(userId);
  }

  @Post("sync")
  syncMyPassport(@Req() request: AuthenticatedRequest) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.passportService.getUserPassport(userId);
  }

  @Patch("portfolio")
  updatePortfolio(
    @Req() request: AuthenticatedRequest,
    @Body()
    body: {
      headline?: string;
      summaryBio?: string;
      projects?: PassportProjectInput[];
      interviewPractice?: PassportInterviewPracticeInput[];
    },
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.passportService.updatePortfolio(userId, body ?? {});
  }

  @Patch("visibility")
  updateVisibility(
    @Req() request: AuthenticatedRequest,
    @Body()
    body: {
      isPublic?: boolean;
      shareSlug?: string;
      certificates?: PassportCertificate[];
    },
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.passportService.updateVisibilityAndCredentials(userId, body ?? {});
  }
}

@Controller("public/passport")
export class PublicPassportController {
  constructor(
    @Inject(PassportService)
    private readonly passportService: PassportService,
  ) {}

  @Get("verify/:code")
  verifyByCode(@Param("code") code: string) {
    return this.passportService.verifyPassportByCode(code);
  }

  @Get(":slug")
  getPublicPassport(@Param("slug") slug: string) {
    return this.passportService.getPublicPassportBySlug(slug);
  }
}
