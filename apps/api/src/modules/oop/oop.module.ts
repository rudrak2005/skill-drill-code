import { Module } from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { AiGatewayModule } from "../ai-gateway/ai-gateway.module.js";
import { OopController } from "./oop.controller.js";
import { OopService } from "./oop.service.js";

@Module({
  imports: [AiGatewayModule],
  controllers: [OopController],
  providers: [OopService, AuthenticationGuard, AuthOriginGuard],
  exports: [OopService],
})
export class OopModule {}
