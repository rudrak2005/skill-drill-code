import { Module } from "@nestjs/common";
import { CommonModule } from "../../common/common.module.js";
import { DatabaseModule } from "../../database/database.module.js";
import { ProblemsModule } from "../problems/problems.module.js";
import { SimulationArenaController } from "./simulation-arena.controller.js";
import { SimulationArenaService } from "./simulation-arena.service.js";

@Module({
  imports: [CommonModule, DatabaseModule, ProblemsModule],
  controllers: [SimulationArenaController],
  providers: [SimulationArenaService],
  exports: [SimulationArenaService],
})
export class SimulationArenaModule {}
