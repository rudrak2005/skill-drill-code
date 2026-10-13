import { Module } from "@nestjs/common";

import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";

import { ProblemsController } from "./problems.controller.js";
import { ProblemAdminController } from "./problem-admin.controller.js";
import { ProblemsService } from "./problems.service.js";
import { ProblemPublishingService } from "./problem-publishing.service.js";

@Module({
  controllers: [
    ProblemsController,
    ProblemAdminController,
  ],
  providers: [
    ProblemsService,
    ProblemPublishingService,
    AuthenticationGuard,
    AuthOriginGuard,
  ],
  exports: [
    ProblemsService,
    ProblemPublishingService,
  ],
})
export class ProblemsModule {}