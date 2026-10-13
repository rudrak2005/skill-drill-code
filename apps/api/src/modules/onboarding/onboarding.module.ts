import { Module } from "@nestjs/common";

import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";

import { OnboardingController } from "./onboarding.controller.js";
import { OnboardingService } from "./onboarding.service.js";

@Module({
  controllers: [OnboardingController],
  providers: [
    OnboardingService,
    AuthenticationGuard,
    AuthOriginGuard,
  ],
  exports: [OnboardingService],
})
export class OnboardingModule {}