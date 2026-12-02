import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { OopService, type RequestOopSolutionInput } from "./oop.service.js";

@Controller("oop")
@UseGuards(AuthOriginGuard, AuthenticationGuard)
export class OopController {
  constructor(
    @Inject(OopService)
    private readonly oopService: OopService,
  ) {}

  @Get("solution-requests")
  listRequests(@Req() request: AuthenticatedRequest) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.oopService.listRequests(userId);
  }

  @Get("solution-requests/:challengeId")
  getStatus(
    @Req() request: AuthenticatedRequest,
    @Param("challengeId") challengeId: string,
    @Query("language") language = "Java",
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.oopService.getRequestStatus(userId, challengeId, language);
  }

  @Post("solution-requests")
  requestSolution(
    @Req() request: AuthenticatedRequest,
    @Body() body: RequestOopSolutionInput,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.oopService.requestSolution(userId, body);
  }
}
