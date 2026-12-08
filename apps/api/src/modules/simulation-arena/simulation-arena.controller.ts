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
import { Throttle } from "@nestjs/throttler";
import { Public } from "../../common/decorators/public.decorator.js";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AdminRolesGuard } from "../admin/admin.guard.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { CodeExecutionService } from "../problems/code-execution.service.js";
import type { SimulationDiagramSpec } from "./simulation-arena.seed.js";
import { SimulationArenaService } from "./simulation-arena.service.js";

@Controller("simulation-arena")
@UseGuards(AuthenticationGuard, AuthOriginGuard)
export class SimulationArenaController {
  constructor(
    @Inject(SimulationArenaService) private readonly arena: SimulationArenaService,
    @Inject(CodeExecutionService) private readonly codeExecution: CodeExecutionService,
  ) {}

  private getUser(req: AuthenticatedRequest): { id: string; displayName: string } {
    if (!req.user?.id) {
      throw new UnauthorizedException("Authentication is required.");
    }
    return {
      id: req.user.id,
      displayName: req.user.displayName || req.user.email || "Coder",
    };
  }

  @Public()
  @Get("problems")
  async listProblems(
    @Req() req: AuthenticatedRequest,
    @Query("difficulty") difficulty?: string,
    @Query("topic") topic?: string,
    @Query("search") search?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.arena.listProblems({
      difficulty,
      topic,
      search,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 18,
      userId: req.user?.id,
    });
  }

  @Public()
  @Get("problems/:codeOrSlug")
  async getProblem(@Param("codeOrSlug") codeOrSlug: string) {
    return this.arena.getProblem(codeOrSlug);
  }

  @Post("problems/:codeOrSlug/run")
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async runProblemCode(
    @Req() req: AuthenticatedRequest,
    @Body() body: { language: string; code: string; stdin?: string },
  ) {
    this.getUser(req);
    return this.codeExecution.runStandalone({
      language: body?.language ?? "cpp",
      sourceCode: body?.code ?? "",
      stdin: body?.stdin ?? "",
    });
  }

  @Post("problems/:codeOrSlug/submit")
  async submitProblem(
    @Req() req: AuthenticatedRequest,
    @Param("codeOrSlug") codeOrSlug: string,
    @Body() body: { language: string; code: string; verdict?: string },
  ) {
    const user = this.getUser(req);
    return this.arena.submitSolution(user.id, user.displayName, codeOrSlug, body);
  }

  @Public()
  @Get("leaderboard")
  async getLeaderboard() {
    return this.arena.getPublicLeaderboard();
  }

  @Public()
  @Get("contests")
  async listContests(@Req() req: AuthenticatedRequest) {
    return this.arena.listContests(req.user?.id);
  }

  @Public()
  @Get("contests/:slug")
  async getContest(@Param("slug") slug: string) {
    return this.arena.getContestDetail(slug);
  }

  @Post("contests/:slug/register")
  async registerContest(
    @Req() req: AuthenticatedRequest,
    @Param("slug") slug: string,
  ) {
    const user = this.getUser(req);
    return this.arena.registerContest(user.id, user.displayName, slug);
  }

  @UseGuards(AdminRolesGuard)
  @Post("admin/problems")
  async createProblem(
    @Body()
    body: {
      code: string;
      title: string;
      difficulty: string;
      topic: string;
      subtopic?: string;
      pattern?: string;
      dataStructure?: string;
      domain?: string;
      statement: string;
      inputFormat: string;
      outputFormat: string;
      exampleText: string;
      constraintsText: string;
      optimalApproach: string;
      complexity: string;
      diagramSpec?: SimulationDiagramSpec;
    },
  ) {
    return this.arena.createProblem(body);
  }
}
