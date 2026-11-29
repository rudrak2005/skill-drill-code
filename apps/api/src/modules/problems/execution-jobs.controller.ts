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
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";

import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";

import type { CreateExecutionJobBody } from "./execution-jobs.service.js";
import { ExecutionJobsService } from "./execution-jobs.service.js";
import { ExecutionRateLimitGuard } from "./execution-rate-limit.guard.js";

@Controller()
@UseGuards(
  AuthOriginGuard,
  AuthenticationGuard,
  ExecutionRateLimitGuard,
)
export class ExecutionJobsController {
  constructor(
    @Inject(ExecutionJobsService)
    private readonly executionJobsService: ExecutionJobsService,
  ) {}

  @Post("problems/:slug/jobs")
  @HttpCode(HttpStatus.ACCEPTED)
  enqueue(
    @Param("slug") slug: string,
    @Body() body: CreateExecutionJobBody,
    @Req() request: AuthenticatedRequest,
    @Headers("idempotency-key") idempotencyKey?: string,
  ) {
    const userId = request.user?.id;

    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }

    return this.executionJobsService.enqueue(
      slug,
      userId,
      body,
      idempotencyKey,
    );
  }

  @Get("execution-jobs/:jobId")
  getStatus(
    @Param("jobId") jobId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    const userId = request.user?.id;

    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }

    return this.executionJobsService.getStatus(jobId, userId);
  }
}