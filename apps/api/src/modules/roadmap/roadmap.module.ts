import { Module } from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { SkillsModule } from "../skills/skills.module.js";
import { RecommendationsModule } from "../recommendations/recommendations.module.js";
import { RoadmapController } from "./roadmap.controller.js";
import { RoadmapService } from "./roadmap.service.js";

@Module({
  imports: [SkillsModule, RecommendationsModule],
  controllers: [RoadmapController],
  providers: [RoadmapService, AuthenticationGuard, AuthOriginGuard],
  exports: [RoadmapService],
})
export class RoadmapModule {}
