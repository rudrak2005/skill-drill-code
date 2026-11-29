import { Module } from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { SkillsController } from "./skills.controller.js";
import { SkillsService } from "./skills.service.js";

@Module({
  controllers: [SkillsController],
  providers: [SkillsService, AuthenticationGuard, AuthOriginGuard],
  exports: [SkillsService],
})
export class SkillsModule {}
