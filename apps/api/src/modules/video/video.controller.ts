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
import {
  VideoService,
  type VideoMediaState,
  type VideoSignalType,
} from "./video.service.js";

@Controller("video")
@UseGuards(AuthenticationGuard, AuthOriginGuard)
export class VideoController {
  constructor(
    @Inject(VideoService)
    private readonly videoService: VideoService,
  ) {}

  private getUser(req: AuthenticatedRequest) {
    if (!req.user?.id) {
      throw new UnauthorizedException("User session required.");
    }
    return req.user;
  }

  @Get("config")
  getConfig() {
    return this.videoService.getEngineConfig();
  }

  @Post("rooms/:roomId/join")
  joinRoom(
    @Req() req: AuthenticatedRequest,
    @Param("roomId") roomId: string,
    @Body()
    body: {
      displayName?: string;
      audioEnabled?: boolean;
      videoEnabled?: boolean;
      screenSharing?: boolean;
    },
  ) {
    const user = this.getUser(req);
    return this.videoService.joinRoom(
      roomId,
      user.id,
      body?.displayName ?? user.displayName ?? user.email ?? "Participant",
      body,
    );
  }

  @Post("rooms/:roomId/signal")
  sendSignal(
    @Req() req: AuthenticatedRequest,
    @Param("roomId") roomId: string,
    @Body()
    body: {
      toUserId: string;
      type: VideoSignalType;
      payload: unknown;
    },
  ) {
    const user = this.getUser(req);
    return this.videoService.sendSignal(
      roomId,
      user.id,
      body.toUserId,
      body.type,
      body.payload,
    );
  }

  @Post("rooms/:roomId/poll")
  pollRoom(
    @Req() req: AuthenticatedRequest,
    @Param("roomId") roomId: string,
    @Body()
    body: {
      sinceSeq?: number;
      media?: Partial<VideoMediaState>;
    },
  ) {
    const user = this.getUser(req);
    return this.videoService.pollRoom(
      roomId,
      user.id,
      Number(body?.sinceSeq ?? 0),
      body?.media,
    );
  }

  @Post("rooms/:roomId/leave")
  leaveRoom(
    @Req() req: AuthenticatedRequest,
    @Param("roomId") roomId: string,
  ) {
    const user = this.getUser(req);
    return this.videoService.leaveRoom(roomId, user.id);
  }
}
