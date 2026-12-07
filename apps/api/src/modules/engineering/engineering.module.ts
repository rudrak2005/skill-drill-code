import { Module } from "@nestjs/common";
import { CommonModule } from "../../common/common.module.js";
import { DatabaseModule } from "../../database/database.module.js";
import { AiGatewayModule } from "../ai-gateway/ai-gateway.module.js";
import { EngineeringAiService } from "./engineering-ai.service.js";
import { EngineeringIngestionService } from "./engineering-ingestion.service.js";
import { EngineeringSandboxService } from "./engineering-sandbox.service.js";
import { EngineeringController } from "./engineering.controller.js";
import { EngineeringService } from "./engineering.service.js";

@Module({
  imports: [CommonModule, DatabaseModule, AiGatewayModule],
  controllers: [EngineeringController],
  providers: [
    EngineeringService,
    EngineeringSandboxService,
    EngineeringIngestionService,
    EngineeringAiService,
  ],
  exports: [
    EngineeringService,
    EngineeringSandboxService,
    EngineeringIngestionService,
    EngineeringAiService,
  ],
})
export class EngineeringModule {}
