import { Module } from "@nestjs/common";
import { AiGatewayModule } from "../ai-gateway/ai-gateway.module.js";
import { PlatformUxController } from "./platform-ux.controller.js";
import { PlatformUxService } from "./platform-ux.service.js";

@Module({
  imports: [AiGatewayModule],
  controllers: [PlatformUxController],
  providers: [PlatformUxService],
  exports: [PlatformUxService],
})
export class PlatformUxModule {}
