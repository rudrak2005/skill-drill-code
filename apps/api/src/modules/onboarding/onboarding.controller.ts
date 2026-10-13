import {
  Body,
  Controller,
  Get,
  Inject,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";

import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";

import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import {
  CompleteOnboardingDto,
  UpdateOnboardingDto,
} from "./dto/onboarding.dto.js";
import { OnboardingService } from "./onboarding.service.js";

@Controller("onboarding")
@UseGuards(AuthOriginGuard, AuthenticationGuard)
export class OnboardingController {
  constructor(
    @Inject(OnboardingService)
    private readonly onboardingService: OnboardingService,
  ) {}

  @Get()
  async getOnboarding(@Req() request: AuthenticatedRequest) {
    return this.onboardingService.getState(request.user!.id);
  }

  @Patch()
  async saveProgress(
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateOnboardingDto,
  ) {
    return this.onboardingService.saveProgress(
      request.user!.id,
      dto,
    );
  }

  @Post("complete")
  async complete(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CompleteOnboardingDto,
  ) {
    return this.onboardingService.complete(
      request.user!.id,
      dto,
    );
  }
}