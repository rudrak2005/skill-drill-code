import { Module } from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import {
  PassportController,
  PublicPassportController,
} from "./passport.controller.js";
import { PassportService } from "./passport.service.js";

@Module({
  controllers: [PassportController, PublicPassportController],
  providers: [PassportService, AuthenticationGuard, AuthOriginGuard],
  exports: [PassportService],
})
export class PassportModule {}
