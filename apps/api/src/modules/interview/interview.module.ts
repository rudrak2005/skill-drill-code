import { Module } from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { AiGatewayModule } from "../ai-gateway/ai-gateway.module.js";
import { InterviewController } from "./interview.controller.js";
import { InterviewService } from "./interview.service.js";

@Module({
  imports: [AiGatewayModule],
  controllers: [InterviewController],
  providers: [InterviewService, AuthenticationGuard, AuthOriginGuard],
  exports: [InterviewService],
})
export class InterviewModule {}
