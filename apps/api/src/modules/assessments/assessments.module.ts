import { Module } from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { AssessmentsController } from "./assessments.controller.js";
import { AssessmentsService } from "./assessments.service.js";

@Module({
  controllers: [AssessmentsController],
  providers: [AssessmentsService, AuthenticationGuard, AuthOriginGuard],
  exports: [AssessmentsService],
})
export class AssessmentsModule {}
