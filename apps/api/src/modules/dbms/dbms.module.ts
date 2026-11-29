import { Module } from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { DbmsController } from "./dbms.controller.js";
import { DbmsService } from "./dbms.service.js";

@Module({
  controllers: [DbmsController],
  providers: [DbmsService, AuthenticationGuard, AuthOriginGuard],
  exports: [DbmsService],
})
export class DbmsModule {}
