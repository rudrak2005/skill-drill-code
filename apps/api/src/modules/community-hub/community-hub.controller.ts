import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { CommunityHubService } from "./community-hub.service.js";

@Controller("community-hub")
@UseGuards(AuthOriginGuard, AuthenticationGuard)
export class CommunityHubController {
  constructor(
    @Inject(CommunityHubService)
    private readonly service: CommunityHubService,
  ) {}

  private getUser(req: AuthenticatedRequest) {
    if (!req.user?.id) {
      throw new UnauthorizedException("Authentication required.");
    }
    return req.user;
  }

  @Get("feed")
  getFeed(
    @Req() req: AuthenticatedRequest,
    @Query("tab") tab?: string,
    @Query("topic") topic?: string,
    @Query("search") search?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.service.getFeed(this.getUser(req).id, {
      tab,
      topic,
      search,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 15,
    });
  }

  @Post("posts")
  createPost(
    @Req() req: AuthenticatedRequest,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createPost(this.getUser(req).id, body as never);
  }

  @Delete("posts/:id")
  deletePost(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    const u = this.getUser(req);
    return this.service.deletePost(u.id, id, u.roles);
  }

  @Post("posts/:id/like")
  togglePostLike(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    return this.service.togglePostLike(this.getUser(req).id, id);
  }

  @Get("posts/:id/comments")
  getComments(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    return this.service.getComments(this.getUser(req).id, id);
  }

  @Post("posts/:id/comments")
  addComment(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { content?: string; parentId?: string },
  ) {
    return this.service.addComment(this.getUser(req).id, id, body ?? {});
  }

  @Patch("comments/:id")
  updateComment(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { content?: string },
  ) {
    return this.service.updateComment(
      this.getUser(req).id,
      id,
      body?.content ?? "",
    );
  }

  @Delete("comments/:id")
  deleteComment(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    const u = this.getUser(req);
    return this.service.deleteComment(u.id, id, u.roles);
  }

  @Post("comments/:id/like")
  toggleCommentLike(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    return this.service.toggleCommentLike(this.getUser(req).id, id);
  }

  @Post("comments/:id/accept")
  acceptAnswer(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    return this.service.acceptAnswer(this.getUser(req).id, id);
  }

  @Get("network")
  getNetwork(@Req() req: AuthenticatedRequest) {
    return this.service.getNetwork(this.getUser(req).id);
  }

  @Post("follow/:userId")
  toggleFollow(
    @Req() req: AuthenticatedRequest,
    @Param("userId") targetUserId: string,
  ) {
    return this.service.toggleFollowById(this.getUser(req).id, targetUserId);
  }

  @Post("reports")
  reportContent(
    @Req() req: AuthenticatedRequest,
    @Body() body: { targetType?: string; targetId?: string; reason?: string },
  ) {
    return this.service.reportContent(this.getUser(req).id, body ?? {});
  }

  @Get("reports")
  listReports(@Req() req: AuthenticatedRequest) {
    return this.service.listReports(this.getUser(req).roles);
  }

  @Post("moderation/reports/:id")
  resolveReport(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { action?: "DISMISSED" | "HIDE_CONTENT" },
  ) {
    const u = this.getUser(req);
    return this.service.resolveReport(
      u.id,
      u.roles,
      id,
      body?.action === "HIDE_CONTENT" ? "HIDE_CONTENT" : "DISMISSED",
    );
  }
}
