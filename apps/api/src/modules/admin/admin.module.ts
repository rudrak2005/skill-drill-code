import { Module } from "@nestjs/common";
import { AdminController } from "./admin.controller.js";
import { AdminRolesGuard } from "./admin.guard.js";
import { AdminService } from "./admin.service.js";

@Module({
  controllers: [AdminController],
  providers: [AdminService, AdminRolesGuard],
  exports: [AdminService, AdminRolesGuard],
})
export class AdminModule {}
