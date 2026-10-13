
import { Module } from "@nestjs/common";

import { CommonModule } from "../../common/common.module.js";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";

import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { EmailDeliveryService } from "./email-delivery.service.js";
import { AuthOriginGuard } from "./auth-origin.guard.js";

@Module({
  imports: [CommonModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    EmailDeliveryService,
    AuthenticationGuard,
    AuthOriginGuard,
  ],
  exports: [AuthService, AuthenticationGuard],
})
export class AuthModule {}
