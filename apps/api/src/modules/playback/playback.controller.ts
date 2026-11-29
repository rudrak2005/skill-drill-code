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
import { PlaybackService } from "./playback.service.js";

@Controller("playback")
@UseGuards(AuthenticationGuard, AuthOriginGuard)
export class PlaybackController {
  constructor(@Inject(PlaybackService) private readonly playbackService: PlaybackService) {}

  private getUserId(req: AuthenticatedRequest): string {
    if (!req.user?.id) {
      throw new UnauthorizedException("User session required.");
    }
    return req.user.id;
  }

  @Get("traces")
  async listTraces(@Req() req: AuthenticatedRequest) {
    return this.playbackService.listTraces(this.getUserId(req));
  }

  @Post("generate")
  async generateTrace(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      algorithmKey?: string;
      title?: string;
      code?: string;
      inputData?: { array?: number[]; target?: number; windowSize?: number };
    },
  ) {
    return this.playbackService.generateAndSaveTrace(this.getUserId(req), body ?? {});
  }

  @Get("traces/:id")
  async getTrace(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    return this.playbackService.getTrace(id, this.getUserId(req));
  }
}
