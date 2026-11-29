import { Module } from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { AiGatewayModule } from "../ai-gateway/ai-gateway.module.js";
import {
  PublicSystemDesignController,
  SystemDesignController,
} from "./system-design.controller.js";
import { SystemDesignService } from "./system-design.service.js";

@Module({
  imports: [AiGatewayModule],
  controllers: [SystemDesignController, PublicSystemDesignController],
  providers: [SystemDesignService, AuthenticationGuard, AuthOriginGuard],
  exports: [SystemDesignService],
})
export class SystemDesignModule {}
