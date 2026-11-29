import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { SqlWorkspaceService } from "./sql-workspace.service.js";

@Controller("sql-workspace")
@UseGuards(AuthOriginGuard, AuthenticationGuard)
export class SqlWorkspaceController {
  constructor(
    @Inject(SqlWorkspaceService)
    private readonly sqlWorkspaceService: SqlWorkspaceService,
  ) {}

  @Get("challenges")
  listChallenges(@Req() request: AuthenticatedRequest) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.sqlWorkspaceService.listChallenges(userId);
  }

  @Get("challenges/:slug")
  getChallenge(
    @Req() request: AuthenticatedRequest,
    @Param("slug") slug: string,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.sqlWorkspaceService.getChallengeBySlug(slug, userId);
  }

  @Post("challenges/:slug/run")
  runQuery(
    @Req() request: AuthenticatedRequest,
    @Param("slug") slug: string,
    @Body() body: { querySql?: string },
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.sqlWorkspaceService.runQuery(userId, slug, body?.querySql ?? "");
  }

  @Post("challenges/:slug/submit")
  submitQuery(
    @Req() request: AuthenticatedRequest,
    @Param("slug") slug: string,
    @Body() body: { querySql?: string },
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.sqlWorkspaceService.submitQuery(userId, slug, body?.querySql ?? "");
  }
}
