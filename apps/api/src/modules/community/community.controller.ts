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
import { CommunityService } from "./community.service.js";

@Controller("community")
@UseGuards(AuthenticationGuard, AuthOriginGuard)
export class CommunityController {
  constructor(
    @Inject(CommunityService) private readonly communityService: CommunityService,
  ) {}

  private getUser(req: AuthenticatedRequest) {
    if (!req.user?.id) {
      throw new UnauthorizedException("User session required.");
    }
    return req.user;
  }

  // Day 72: Study Groups
  @Get("study-groups")
  async listGroups(@Req() req: AuthenticatedRequest) {
    return this.communityService.listStudyGroups(this.getUser(req).id);
  }

  @Post("study-groups")
  async createGroup(
    @Req() req: AuthenticatedRequest,
    @Body() body: { name: string; description?: string; roadmap?: string[] },
  ) {
    const u = this.getUser(req);
    return this.communityService.createStudyGroup(u.id, u.email ?? "Member", body);
  }

  @Post("study-groups/join")
  async joinGroup(
    @Req() req: AuthenticatedRequest,
    @Body() body: { inviteCode: string },
  ) {
    const u = this.getUser(req);
    return this.communityService.joinStudyGroup(
      body.inviteCode,
      u.id,
      u.email ?? "Member",
    );
  }

  @Post("study-groups/:id/progress")
  async completeChallenge(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { challengeId: string },
  ) {
    return this.communityService.completeGroupChallenge(
      id,
      this.getUser(req).id,
      body.challengeId,
    );
  }

  // Day 73: Forums
  @Get("forums")
  async listForums(
    @Req() req: AuthenticatedRequest,
    @Query("tag") tag?: string,
  ) {
    return this.communityService.listForumPosts(this.getUser(req).id, tag);
  }

  @Post("forums")
  async createPost(
    @Req() req: AuthenticatedRequest,
    @Body() body: { title: string; body: string; tags?: string[] },
  ) {
    const u = this.getUser(req);
    return this.communityService.createForumPost(u.id, u.email ?? "Member", body);
  }

  @Post("forums/:id/reply")
  async addReply(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { body: string },
  ) {
    const u = this.getUser(req);
    return this.communityService.addForumReply(
      id,
      u.id,
      u.email ?? "Member",
      body.body,
    );
  }

  @Post("forums/:id/react")
  async react(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { type: "like" | "helpful" },
  ) {
    return this.communityService.reactToPost(
      id,
      this.getUser(req).id,
      body.type === "helpful" ? "helpful" : "like",
    );
  }

  @Post("forums/:id/accept/:replyId")
  async acceptReply(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Param("replyId") replyId: string,
  ) {
    return this.communityService.acceptReply(id, replyId, this.getUser(req).id);
  }

  @Post("forums/:id/report")
  async reportPost(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { reason: string },
  ) {
    return this.communityService.reportPost(
      id,
      this.getUser(req).id,
      body?.reason ?? "",
    );
  }

  @Post("forums/:id/moderate")
  async moderatePost(
    @Param("id") id: string,
    @Body() body: { status: "ACTIVE" | "FLAGGED" | "HIDDEN" },
  ) {
    return this.communityService.moderatePost(id, body.status);
  }

  @Post("users/block")
  async blockUser(
    @Req() req: AuthenticatedRequest,
    @Body() body: { blockedUserId: string },
  ) {
    return this.communityService.blockUser(
      this.getUser(req).id,
      body.blockedUserId,
    );
  }
}
