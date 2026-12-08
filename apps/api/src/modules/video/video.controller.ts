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
import { Throttle } from "@nestjs/throttler";
import {
  IsBoolean,
  IsDefined,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import {
  VideoService,
  type VideoSignalType,
} from "./video.service.js";

class VideoMediaStateDto {
  @IsOptional()
  @IsBoolean()
  audioEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  videoEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  screenSharing?: boolean;
}

class JoinVideoRoomDto extends VideoMediaStateDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  displayName?: string;
}

class SendVideoSignalDto {
  @IsString()
  @MaxLength(120)
  toUserId!: string;

  @IsIn(["offer", "answer", "ice-candidate", "media-state"])
  type!: VideoSignalType;

  @IsDefined()
  payload!: unknown;
}

class PollVideoRoomDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000_000)
  sinceSeq?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => VideoMediaStateDto)
  media?: VideoMediaStateDto;
}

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
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  joinRoom(
    @Req() req: AuthenticatedRequest,
    @Param("roomId") roomId: string,
    @Body() body: JoinVideoRoomDto,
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
  @Throttle({ default: { limit: 180, ttl: 60_000 } })
  sendSignal(
    @Req() req: AuthenticatedRequest,
    @Param("roomId") roomId: string,
    @Body() body: SendVideoSignalDto,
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
  @Throttle({ default: { limit: 180, ttl: 60_000 } })
  pollRoom(
    @Req() req: AuthenticatedRequest,
    @Param("roomId") roomId: string,
    @Body() body: PollVideoRoomDto,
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
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  leaveRoom(
    @Req() req: AuthenticatedRequest,
    @Param("roomId") roomId: string,
  ) {
    const user = this.getUser(req);
    return this.videoService.leaveRoom(roomId, user.id);
  }
}
