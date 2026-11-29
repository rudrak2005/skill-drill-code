import { Module } from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { SqlWorkspaceController } from "./sql-workspace.controller.js";
import { SqlWorkspaceService } from "./sql-workspace.service.js";

@Module({
  controllers: [SqlWorkspaceController],
  providers: [SqlWorkspaceService, AuthenticationGuard, AuthOriginGuard],
  exports: [SqlWorkspaceService],
})
export class SqlWorkspaceModule {}
