
import { Module } from "@nestjs/common";

import { AuthenticationGuard } from "./guards/authentication.guard.js";
import { PermissionsGuard } from "./guards/permissions.guard.js";

@Module({
  providers: [AuthenticationGuard, PermissionsGuard],
  exports: [AuthenticationGuard, PermissionsGuard],
})
export class CommonModule {}
