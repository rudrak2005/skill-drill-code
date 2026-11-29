import { Module } from "@nestjs/common";

import { CommonModule } from "../../common/common.module.js";
import { AiAssistantController } from "./ai-assistant.controller.js";
import { AiAssistantService } from "./ai-assistant.service.js";
import { AiJobQueueService } from "./ai-job-queue.service.js";
import { AiGatewayController } from "./ai-gateway.controller.js";
import { AiGatewayService } from "./ai-gateway.service.js";
import { AiProviderClient } from "./ai-provider.client.js";
import { AiUserThrottlerGuard } from "./ai-user-throttler.guard.js";

@Module({
  imports: [CommonModule],
  controllers: [AiGatewayController, AiAssistantController],
  providers: [
    AiGatewayService,
    AiProviderClient,
    AiJobQueueService,
    AiUserThrottlerGuard,
    AiAssistantService,
  ],
  exports: [AiGatewayService, AiProviderClient, AiJobQueueService, AiAssistantService],
})
export class AiGatewayModule {}
