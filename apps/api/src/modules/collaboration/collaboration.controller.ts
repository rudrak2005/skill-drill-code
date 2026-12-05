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
import { CollaborationService } from "./collaboration.service.js";
import type { ConflictStrategy } from "./collaboration.utils.js";

@Controller("collaboration")
@UseGuards(AuthenticationGuard, AuthOriginGuard)
export class CollaborationController {
  constructor(
    @Inject(CollaborationService)
    private readonly collaborationService: CollaborationService,
  ) {}

  private getUser(req: AuthenticatedRequest) {
    if (!req.user?.id) {
      throw new UnauthorizedException("User session required.");
    }
    return req.user;
  }

  @Post("sessions")
  async createSession(
    @Req() req: AuthenticatedRequest,
    @Body() body: { workspaceId: string },
  ) {
    const user = this.getUser(req);
    return this.collaborationService.createOrResumeSession(
      body.workspaceId,
      user.id,
      user.email ?? "Host",
    );
  }

  @Post("join")
  async joinByCode(
    @Req() req: AuthenticatedRequest,
    @Body() body: { roomCode: string },
  ) {
    const user = this.getUser(req);
    return this.collaborationService.joinByRoomCode(
      body.roomCode,
      user.id,
      user.email ?? "Collaborator",
      user.email,
    );
  }

  @Get("sessions/:id")
  async getSession(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    const user = this.getUser(req);
    return this.collaborationService.getSession(id, user.id, user.email);
  }

  @Post("sessions/:id/sync")
  async syncState(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body()
    body: {
      displayName?: string;
      activeFilePath?: string;
      content?: string;
      cursorLine?: number;
      cursorCol?: number;
      baseRevision?: number;
      conflictStrategy?: ConflictStrategy;
    },
  ) {
    const user = this.getUser(req);
    return this.collaborationService.syncState(id, user.id, {
      ...body,
      displayName: body?.displayName ?? user.email ?? "Peer",
    });
  }

  @Post("sessions/:id/reconnect")
  async reconnect(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { lastKnownRevision?: number },
  ) {
    const user = this.getUser(req);
    return this.collaborationService.reconnectSession(id, user.id, {
      displayName: user.email ?? "Peer",
      lastKnownRevision: body?.lastKnownRevision,
    });
  }

  @Post("sessions/:id/comments")
  async addComment(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { line: number; body: string },
  ) {
    const user = this.getUser(req);
    return this.collaborationService.addComment(id, user.id, {
      line: body?.line ?? 1,
      body: body?.body ?? "",
      author: user.email ?? "Collaborator",
    });
  }

  @Post("sessions/:id/comments/:commentId/resolve")
  async resolveComment(
    @Param("id") id: string,
    @Param("commentId") commentId: string,
  ) {
    return this.collaborationService.toggleResolveComment(id, commentId);
  }

  @Post("sessions/:id/end")
  async endSession(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    const user = this.getUser(req);
    return this.collaborationService.endSession(id, user.id);
  }
}
