import {
  Controller,
  Get,
  Inject,
  ServiceUnavailableException,
} from "@nestjs/common";

import { Public } from "../../common/decorators/public.decorator.js";
import { DatabaseService } from "../../database/database.service.js";
import { ExecutionQueueService } from "../problems/execution-queue.service.js";

@Controller("health")
@Public()
export class HealthController {
  constructor(
    @Inject(DatabaseService)
    private readonly database: DatabaseService,
    @Inject(ExecutionQueueService)
    private readonly executionQueue: ExecutionQueueService,
  ) {}

  @Get()
  liveness() {
    return {
      service: "api",
      status: "ok",
    };
  }

  @Get("ready")
  async readiness() {
    try {
      await this.database.checkConnection();
      const executionQueue = await this.executionQueue.getHealth();

      return {
        service: "api",
        status: "ok",
        dependencies: {
          database: "ok",
          executionQueue,
        },
      };
    } catch (error) {
      if (process.env.NODE_ENV !== "production") {
        console.error("[health] Readiness dependency check failed:", {
          name: error instanceof Error ? error.name : "UnknownError",
        });
      }

      throw new ServiceUnavailableException(
        "The service is temporarily unavailable.",
      );
    }
  }
}
