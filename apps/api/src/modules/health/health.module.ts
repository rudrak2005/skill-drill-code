import { Module } from "@nestjs/common";

import { DatabaseModule } from "../../database/database.module.js";
import { ProblemsModule } from "../problems/problems.module.js";
import { HealthController } from "./health.controller.js";

@Module({
  imports: [DatabaseModule, ProblemsModule],
  controllers: [HealthController],
})
export class HealthModule {}
