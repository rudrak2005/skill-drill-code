import { Module } from "@nestjs/common";
import { SocialGamificationController } from "./social-gamification.controller.js";
import { SocialGamificationService } from "./social-gamification.service.js";

@Module({
  controllers: [SocialGamificationController],
  providers: [SocialGamificationService],
  exports: [SocialGamificationService],
})
export class SocialGamificationModule {}
