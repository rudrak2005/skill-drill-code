import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { Public } from "../../common/decorators/public.decorator.js";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import {
  SystemDesignService,
  type UpsertCanvasInput,
} from "./system-design.service.js";

@Controller("system-design")
@UseGuards(AuthOriginGuard, AuthenticationGuard)
export class SystemDesignController {
  constructor(
    @Inject(SystemDesignService)
    private readonly systemDesignService: SystemDesignService,
  ) {}

  @Get("palette")
  getPalette(@Req() request: AuthenticatedRequest) {
    if (!request.user?.id) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.systemDesignService.getPalette();
  }

  @Get("canvases")
  listCanvases(@Req() request: AuthenticatedRequest) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.systemDesignService.listCanvases(userId);
  }

  @Post("canvases")
  createCanvas(
    @Req() request: AuthenticatedRequest,
    @Body() body: UpsertCanvasInput,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.systemDesignService.createCanvas(userId, body);
  }

  @Get("canvases/:id")
  getCanvas(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.systemDesignService.getCanvas(id, userId);
  }

  @Patch("canvases/:id")
  updateCanvas(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: Partial<UpsertCanvasInput>,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.systemDesignService.updateCanvas(id, userId, body ?? {});
  }

  @Delete("canvases/:id")
  deleteCanvas(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.systemDesignService.deleteCanvas(id, userId);
  }

  // --- Day 57: Versions ---

  @Post("canvases/:id/versions")
  saveVersion(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { label?: string },
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.systemDesignService.saveVersion(id, userId, body?.label);
  }

  @Get("canvases/:id/versions")
  listVersions(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.systemDesignService.listVersions(id, userId);
  }

  @Post("canvases/:id/versions/:versionId/restore")
  restoreVersion(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Param("versionId") versionId: string,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.systemDesignService.restoreVersion(id, versionId, userId);
  }

  // --- Day 58: System Design Scoring ---

  @Post("canvases/:id/score")
  scoreCanvas(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { designBrief?: string },
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.systemDesignService.scoreCanvas(id, userId, body?.designBrief);
  }

  @Get("canvases/:id/evaluations")
  listEvaluations(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.systemDesignService.listEvaluations(id, userId);
  }

  @Post("assistant")
  assistDiagram(
    @Req() request: AuthenticatedRequest,
    @Body()
    body: {
      prompt?: string;
      currentNodes?: any[];
      currentEdges?: any[];
      currentGroups?: any[];
      notesText?: string;
    },
  ) {
    if (!request.user?.id) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.systemDesignService.assistDiagram({
      prompt: body?.prompt ?? "",
      currentNodes: body?.currentNodes,
      currentEdges: body?.currentEdges,
      currentGroups: body?.currentGroups,
      notesText: body?.notesText,
    });
  }
}

@Controller("public/system-design")
@Public()
export class PublicSystemDesignController {
  constructor(
    @Inject(SystemDesignService)
    private readonly systemDesignService: SystemDesignService,
  ) {}

  @Get(":slug")
  getPublicCanvas(@Param("slug") slug: string) {
    return this.systemDesignService.getPublicCanvasBySlug(slug);
  }
}
