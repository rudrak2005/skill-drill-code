
import { Module } from "@nestjs/common";

import { CommonModule } from "./common/common.module.js";
import { DatabaseModule } from "./database/database.module.js";
import { AuthModule } from "./modules/auth/auth.module.js";
import { HealthModule } from "./modules/health/health.module.js";
import { OnboardingModule } from "./modules/onboarding/onboarding.module.js";
import { on } from "node:events";
import { ProblemsModule } from "./modules/problems/problems.module.js";

@Module({
  imports: [
    CommonModule,
    DatabaseModule,
    AuthModule,
    HealthModule,
    OnboardingModule,
    ProblemsModule,
  ],
})
export class AppModule {}
