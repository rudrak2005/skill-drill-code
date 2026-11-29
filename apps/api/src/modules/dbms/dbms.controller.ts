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
import { DbmsService } from "./dbms.service.js";
import type { SimulationRequestParams } from "./dbms.utils.js";

@Controller("dbms")
@UseGuards(AuthOriginGuard, AuthenticationGuard)
export class DbmsController {
  constructor(
    @Inject(DbmsService)
    private readonly dbmsService: DbmsService,
  ) {}

  @Get("scenarios")
  listScenarios(
    @Req() request: AuthenticatedRequest,
    @Query("category") category?: string,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.dbmsService.listScenarios(userId, category);
  }

  @Get("scenarios/:slug")
  getScenario(
    @Req() request: AuthenticatedRequest,
    @Param("slug") slug: string,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.dbmsService.getScenarioBySlug(slug, userId);
  }

  @Post("scenarios/:slug/simulate")
  runSimulation(
    @Req() request: AuthenticatedRequest,
    @Param("slug") slug: string,
    @Body() body: SimulationRequestParams,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.dbmsService.runSimulation(slug, body ?? {});
  }

  @Post("scenarios/:slug/submit")
  submitAnswer(
    @Req() request: AuthenticatedRequest,
    @Param("slug") slug: string,
    @Body() body: { selectedOptionId?: string },
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.dbmsService.submitScenarioAnswer(
      userId,
      slug,
      body?.selectedOptionId ?? "",
    );
  }
}
