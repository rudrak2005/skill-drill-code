import {
  Controller,
  Get,
  Inject,
  ServiceUnavailableException,
} from "@nestjs/common";
import { DatabaseService } from "../../database/database.service.js";

@Controller("health")
export class HealthController {
constructor(
  @Inject(DatabaseService)
  private readonly database: DatabaseService,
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

      return {
        service: "api",
        status: "ok",
        dependencies: {
          database: "ok",
        },
      };
    } catch (error) {
      if (process.env.NODE_ENV !== "production") {
        console.error("[health] Readiness database check failed:", {
          name: error instanceof Error ? error.name : "UnknownError",
          message:
            error instanceof Error
              ? error.message
              : "Unknown database readiness error",
        });
      }

      throw new ServiceUnavailableException(
        "The service is temporarily unavailable.",
      );
    }
  }
}