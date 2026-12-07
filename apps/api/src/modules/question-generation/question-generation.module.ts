import { Module } from "@nestjs/common";
import { DatabaseModule } from "../../database/database.module.js";
import { AdminModule } from "../admin/admin.module.js";
import { AiGatewayModule } from "../ai-gateway/ai-gateway.module.js";
import { QuestionGenerationController } from "./question-generation.controller.js";
import { QuestionGenerationService } from "./question-generation.service.js";

@Module({
  imports: [DatabaseModule, AiGatewayModule, AdminModule],
  controllers: [QuestionGenerationController],
  providers: [QuestionGenerationService],
  exports: [QuestionGenerationService],
})
export class QuestionGenerationModule {}
