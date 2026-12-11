import { Module } from "@nestjs/common";

import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";

import {
  ExecutionHealthController,
  ExecutionsController,
  SubmissionsController,
} from "./execution-api.controller.js";
import { ExecutionApiService } from "./execution-api.service.js";
import { EXECUTION_DISPATCH_PORT } from "./execution-dispatch.port.js";
import { ExecutionMetricsService } from "./execution-metrics.service.js";
import { ExecutionQueueAdapterService } from "./execution-queue-adapter.service.js";
import { RedisExecutionRateLimitGuard } from "./execution-rate-limit.guard.js";
import { ExecutionSchedulerService } from "./execution-scheduler.service.js";
import { DriverCodeInjectorService } from "./driver-code-injector.service.js";
import { EmbeddedAaeiWorkerService } from "./embedded-worker.service.js";
import { FallbackRunnerService } from "./fallback-runner.service.js";
import { RunResultCacheService } from "./run-result-cache.service.js";
import { TestCaseEngineService } from "./test-case-engine.service.js";
import { VerdictEngineService } from "./verdict-engine.service.js";

@Module({
  controllers: [
    ExecutionsController,
    SubmissionsController,
    ExecutionHealthController,
  ],
  providers: [
    AuthenticationGuard,
    AuthOriginGuard,
    RedisExecutionRateLimitGuard,
    ExecutionSchedulerService,
    DriverCodeInjectorService,
    FallbackRunnerService,
    EmbeddedAaeiWorkerService,
    RunResultCacheService,
    TestCaseEngineService,
    VerdictEngineService,
    ExecutionMetricsService,
    ExecutionQueueAdapterService,
    {
      provide: EXECUTION_DISPATCH_PORT,
      useExisting: ExecutionQueueAdapterService,
    },
    ExecutionApiService,
  ],
  exports: [
    ExecutionApiService,
    ExecutionSchedulerService,
    DriverCodeInjectorService,
    FallbackRunnerService,
    RunResultCacheService,
    TestCaseEngineService,
    VerdictEngineService,
    ExecutionMetricsService,
    EXECUTION_DISPATCH_PORT,
  ],
})
export class ExecutionApiModule {}
