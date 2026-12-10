import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import type { Request, Response } from "express";
import {
  formatSseFrame,
  isNewerEventSequence,
  isTerminalPhase,
} from "@algoarenaai/execution-protocol";

import { Public } from "../../common/decorators/public.decorator.js";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";

import { ExecutionApiService } from "./execution-api.service.js";
import { ExecutionMetricsService } from "./execution-metrics.service.js";
import { RedisExecutionRateLimitGuard } from "./execution-rate-limit.guard.js";

@Controller("executions")
@UseGuards(
  AuthOriginGuard,
  AuthenticationGuard,
  RedisExecutionRateLimitGuard,
)
export class ExecutionsController {
  constructor(
    @Inject(ExecutionApiService)
    private readonly executionApiService: ExecutionApiService,
  ) {}

  private requireUserId(request: AuthenticatedRequest): string {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication is required.");
    }
    return userId;
  }

  @Post("run")
  @HttpCode(HttpStatus.ACCEPTED)
  run(
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
    @Headers("idempotency-key") idempotencyKey?: string,
  ) {
    const userId = this.requireUserId(request);
    return this.executionApiService.run(userId, body, idempotencyKey);
  }

  @Post("submit")
  @HttpCode(HttpStatus.ACCEPTED)
  submit(
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
    @Headers("idempotency-key") idempotencyKey?: string,
  ) {
    const userId = this.requireUserId(request);
    return this.executionApiService.submit(userId, body, idempotencyKey);
  }

  @Get(":executionId")
  getStatus(
    @Param("executionId") executionId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    const userId = this.requireUserId(request);
    return this.executionApiService.getStatus(executionId, userId);
  }

  @Get(":executionId/events")
  async streamEvents(
    @Param("executionId") executionId: string,
    @Req() request: AuthenticatedRequest & Request,
    @Res() response: Response,
  ): Promise<void> {
    const userId = this.requireUserId(request);
    const stream = await this.executionApiService.openEventStream(
      executionId,
      userId,
    );

    response.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    response.setHeader("Cache-Control", "no-cache, no-transform");
    response.setHeader("Connection", "keep-alive");
    response.setHeader("X-Accel-Buffering", "no");
    if (typeof response.flushHeaders === "function") {
      response.flushHeaders();
    }

    let lastSequence = stream.initialEvent.sequence;
    response.write(formatSseFrame(stream.initialEvent));

    if (stream.isTerminal) {
      response.end();
      return;
    }

    let closed = false;
    let keepAliveTimer: NodeJS.Timeout | undefined;
    let subscription: { unsubscribe: () => Promise<void> } | undefined;

    const cleanup = async () => {
      if (closed) return;
      closed = true;
      if (keepAliveTimer) {
        clearInterval(keepAliveTimer);
        keepAliveTimer = undefined;
      }
      if (subscription) {
        await subscription.unsubscribe().catch(() => undefined);
      }
      if (!response.writableEnded) {
        response.end();
      }
    };

    request.once("close", () => {
      void cleanup();
    });

    subscription = await stream.subscribe((event) => {
      if (closed || !isNewerEventSequence(lastSequence, event.sequence)) {
        return;
      }
      lastSequence = event.sequence;
      response.write(formatSseFrame(event));
      if (isTerminalPhase(event.phase)) {
        void cleanup();
      }
    });

    keepAliveTimer = setInterval(() => {
      if (!closed && !response.writableEnded) {
        response.write(": ping\n\n");
      }
    }, 15_000);
    keepAliveTimer.unref();
  }

  @Post(":executionId/cancel")
  @HttpCode(HttpStatus.OK)
  cancel(
    @Param("executionId") executionId: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const userId = this.requireUserId(request);
    return this.executionApiService.cancel(executionId, userId, body);
  }
}

@Controller("submissions")
@UseGuards(
  AuthOriginGuard,
  AuthenticationGuard,
  RedisExecutionRateLimitGuard,
)
export class SubmissionsController {
  constructor(
    @Inject(ExecutionApiService)
    private readonly executionApiService: ExecutionApiService,
  ) {}

  @Get(":submissionId")
  getSubmission(
    @Param("submissionId") submissionId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication is required.");
    }
    return this.executionApiService.getSubmission(submissionId, userId);
  }
}

@Controller("execution")
@Public()
export class ExecutionHealthController {
  constructor(
    @Inject(ExecutionApiService)
    private readonly executionApiService: ExecutionApiService,
    @Inject(ExecutionMetricsService)
    private readonly metricsService: ExecutionMetricsService,
  ) {}

  @Get("health")
  getHealth() {
    return this.executionApiService.getHealth();
  }

  @Get("metrics")
  async getMetrics(@Res() response: Response): Promise<void> {
    const health = await this.executionApiService.getHealth();
    const payload = this.metricsService.renderPrometheus(health);
    response.setHeader(
      "Content-Type",
      "text/plain; version=0.0.4; charset=utf-8",
    );
    response.send(payload);
  }
}
