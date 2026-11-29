import {
  Body,
  Controller,
  Headers,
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

import type { ExecuteProblemCodeDto } from "./dto/execute-problem-code.dto.js";
import { CodeExecutionService } from "./code-execution.service.js";
import { ExecutionRateLimitGuard } from "./execution-rate-limit.guard.js";

@Controller("problems")
@UseGuards(
  AuthOriginGuard,
  AuthenticationGuard,
  ExecutionRateLimitGuard,
)
export class CodeExecutionController {
  constructor(
    @Inject(CodeExecutionService)
    private readonly codeExecutionService: CodeExecutionService,
  ) {}

  @Post(":slug/run")
  run(
    @Param("slug") slug: string,
    @Body() body: ExecuteProblemCodeDto,
  ) {
    return this.codeExecutionService.run(slug, body);
  }

  @Post(":slug/submit")
  submit(
    @Param("slug") slug: string,
    @Body() body: ExecuteProblemCodeDto,
    @Req() request: AuthenticatedRequest,
    @Headers("idempotency-key") idempotencyKey?: string,
  ) {
    const userId = request.user?.id;

    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }

    return this.codeExecutionService.submit(
      slug,
      userId,
      body,
      idempotencyKey,
    );
  }
}