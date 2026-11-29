import { Module } from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { SkillsModule } from "../skills/skills.module.js";
import { RecommendationsController } from "./recommendations.controller.js";
import { RecommendationsService } from "./recommendations.service.js";

@Module({
  imports: [SkillsModule],
  controllers: [RecommendationsController],
  providers: [RecommendationsService, AuthenticationGuard, AuthOriginGuard],
  exports: [RecommendationsService],
})
export class RecommendationsModule {}
