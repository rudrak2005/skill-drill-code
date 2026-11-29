import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";

export const COMMUNITY_TOPICS = [
  "Data Structures",
  "Algorithms",
  "Dynamic Programming",
  "Graphs",
  "Competitive Programming",
  "Interview Preparation",
  "C++",
  "Python",
  "Java",
  "System Design",
  "Career and Placement",
] as const;

@Injectable()
export class CommunityHubService {
  private readonly prisma = getPrismaClient();

  private async notifyUser(params: {
    userId: string;
    actorId: string;
    category: string;
    title: string;
    message: string;
    prefField: "commentAlerts" | "replyMentionAlerts" | "followAlerts";
  }) {
    if (params.userId === params.actorId) return;
    try {
      const pref = await this.prisma.notificationPreference.findUnique({
        where: { userId: params.userId },
      });
      if (pref && (!pref.inAppEnabled || !pref[params.prefField])) return;

      await this.prisma.userNotification.create({
        data: {
          userId: params.userId,
          channel: "in_app",
          category: params.category,
          title: params.title.slice(0, 180),
          message: params.message.slice(0, 600),
        },
      });
    } catch {
      // Non-blocking notification
    }
  }

  private async getAuthorMap(userIds: string[]) {
    if (userIds.length === 0) return new Map();
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(userIds)] } },
      select: {
        id: true,
        displayName: true,
        profile: { select: { username: true, avatarUrl: true } },
      },
    });
    return new Map(
      users.map((u) => [
        u.id,
        {
          id: u.id,
          displayName: u.displayName,
          username:
            u.profile?.username ??
            `${u.displayName.toLowerCase().replace(/[^a-z0-9]/g, "-")}-${u.id.slice(0, 6)}`,
          avatarUrl: u.profile?.avatarUrl ?? null,
        },
      ]),
    );
  }

  async getFeed(
    viewerUserId: string,
    query: {
      tab?: string;
      topic?: string;
      search?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const tab = query.tab || "latest";
    const page = Math.max(1, Number(query.page ?? 1));
    const limit = Math.min(30, Math.max(1, Number(query.limit ?? 15)));

    let followingIds: string[] = [];
    if (tab === "following") {
      const follows = await this.prisma.socialFollow.findMany({
        where: { followerId: viewerUserId, targetType: "USER" },
        select: { targetId: true },
      });
      followingIds = follows.map((f) => f.targetId);
      if (followingIds.length === 0) {
        return { posts: [], total: 0, page, limit, topics: COMMUNITY_TOPICS };
      }
    }

    const where: Record<string, unknown> = { status: "ACTIVE" };
    if (tab === "following") {
      where.authorId = { in: followingIds };
    } else if (tab === "problem_discussion") {
      where.postType = "PROBLEM_DISCUSSION";
    } else if (tab === "contest") {
      where.OR = [
        { postType: "CONTEST_EXPERIENCE" },
        { topicCategory: "Competitive Programming" },
      ];
    }

    if (query.topic && query.topic !== "All") {
      where.topicCategory = query.topic;
    }

    if (query.search?.trim()) {
      const q = query.search.trim();
      where.AND = [
        {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { content: { contains: q, mode: "insensitive" } },
          ],
        },
      ];
    }

    const orderBy =
      tab === "trending"
        ? [{ likesCount: "desc" as const }, { commentsCount: "desc" as const }, { createdAt: "desc" as const }]
        : [{ createdAt: "desc" as const }];

    const [total, posts] = await Promise.all([
      this.prisma.communityPost.count({ where }),
      this.prisma.communityPost.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    const postIds = posts.map((p) => p.id);
    const [authorMap, myLikes] = await Promise.all([
      this.getAuthorMap(posts.map((p) => p.authorId)),
      postIds.length > 0
        ? this.prisma.communityLike.findMany({
            where: { userId: viewerUserId, postId: { in: postIds } },
            select: { postId: true },
          })
        : Promise.resolve([]),
    ]);

    const likedSet = new Set(myLikes.map((l) => l.postId));

    return {
      posts: posts.map((p) => ({
        ...p,
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
        author: authorMap.get(p.authorId) ?? {
          id: p.authorId,
          displayName: "SkillDrillCode Coder",
          username: "coder",
          avatarUrl: null,
        },
        likedByMe: likedSet.has(p.id),
        isOwner: p.authorId === viewerUserId,
      })),
      total,
      page,
      limit,
      topics: COMMUNITY_TOPICS,
    };
  }

  async createPost(
    userId: string,
    body: {
      postType?: string;
      title?: string;
      content?: string;
      topicCategory?: string;
      tags?: string[];
      difficulty?: string;
      problemSlug?: string;
      codeSnippet?: string;
      codeLanguage?: string;
      bruteApproach?: string;
      optimizedApproach?: string;
      timeComplexity?: string;
      spaceComplexity?: string;
      edgeCases?: string;
    },
  ) {
    const title = (body.title ?? "").trim();
    const content = (body.content ?? "").trim();
    if (title.length < 3 || content.length < 10) {
      throw new BadRequestException(
        "Title (min 3 chars) and content (min 10 chars) are required.",
      );
    }

    // Spam protection: max 5 posts per 5 minutes
    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
    const recentCount = await this.prisma.communityPost.count({
      where: { authorId: userId, createdAt: { gte: fiveMinAgo } },
    });
    if (recentCount >= 5) {
      throw new BadRequestException(
        "Posting rate limit reached. Please wait a few minutes before posting again.",
      );
    }

    const post = await this.prisma.communityPost.create({
      data: {
        authorId: userId,
        postType: (body.postType || "TEXT").slice(0, 32),
        title: title.slice(0, 180),
        content: content.slice(0, 8000),
        topicCategory: (body.topicCategory || "Algorithms").slice(0, 60),
        tags: Array.isArray(body.tags)
          ? body.tags.map((t) => t.trim()).filter(Boolean).slice(0, 6)
          : [],
        difficulty: body.difficulty?.trim().slice(0, 24) || null,
        problemSlug: body.problemSlug?.trim().slice(0, 120) || null,
        codeSnippet: body.codeSnippet?.slice(0, 8000) || null,
        codeLanguage: body.codeLanguage?.trim().slice(0, 32) || null,
        bruteApproach: body.bruteApproach?.trim().slice(0, 3000) || null,
        optimizedApproach: body.optimizedApproach?.trim().slice(0, 3000) || null,
        timeComplexity: body.timeComplexity?.trim().slice(0, 60) || null,
        spaceComplexity: body.spaceComplexity?.trim().slice(0, 60) || null,
        edgeCases: body.edgeCases?.trim().slice(0, 1500) || null,
      },
    });

    return post;
  }

  async deletePost(userId: string, postId: string, roles: string[] = []) {
    const post = await this.prisma.communityPost.findUnique({
      where: { id: postId },
    });
    if (!post) throw new NotFoundException("Post not found.");

    const isMod = roles.includes("ADMIN") || roles.includes("MODERATOR");
    if (post.authorId !== userId && !isMod) {
      throw new ForbiddenException("You can only delete your own posts.");
    }

    await this.prisma.communityPost.delete({ where: { id: postId } });
    return { deleted: true };
  }

  async togglePostLike(userId: string, postId: string) {
    const post = await this.prisma.communityPost.findUnique({
      where: { id: postId },
    });
    if (!post) throw new NotFoundException("Post not found.");

    const existing = await this.prisma.communityLike.findFirst({
      where: { userId, postId },
    });

    let liked = false;
    let likesCount = post.likesCount;

    if (existing) {
      await this.prisma.$transaction([
        this.prisma.communityLike.delete({ where: { id: existing.id } }),
        this.prisma.communityPost.update({
          where: { id: postId },
          data: { likesCount: { decrement: 1 } },
        }),
      ]);
      likesCount = Math.max(0, post.likesCount - 1);
      liked = false;
    } else {
      await this.prisma.$transaction([
        this.prisma.communityLike.create({
          data: { userId, postId },
        }),
        this.prisma.communityPost.update({
          where: { id: postId },
          data: { likesCount: { increment: 1 } },
        }),
      ]);
      likesCount = post.likesCount + 1;
      liked = true;

      await this.notifyUser({
        userId: post.authorId,
        actorId: userId,
        category: "community_like",
        title: "New like on your community post",
        message: `Someone liked your post: "${post.title}"`,
        prefField: "commentAlerts",
      });
    }

    return { liked, likesCount };
  }

  async getComments(viewerUserId: string, postId: string) {
    const comments = await this.prisma.communityComment.findMany({
      where: { postId },
      orderBy: { createdAt: "asc" },
    });
    const authorMap = await this.getAuthorMap(comments.map((c) => c.authorId));
    const commentIds = comments.map((c) => c.id);
    const myLikes =
      commentIds.length > 0
        ? await this.prisma.communityLike.findMany({
            where: { userId: viewerUserId, commentId: { in: commentIds } },
            select: { commentId: true },
          })
        : [];
    const likedSet = new Set(myLikes.map((l) => l.commentId));

    return comments.map((c) => ({
      ...c,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
      author: authorMap.get(c.authorId) ?? {
        id: c.authorId,
        displayName: "SkillDrillCode Coder",
        username: "coder",
        avatarUrl: null,
      },
      likedByMe: likedSet.has(c.id),
      isOwner: c.authorId === viewerUserId,
    }));
  }

  async addComment(
    userId: string,
    postId: string,
    body: { content?: string; parentId?: string },
  ) {
    const content = (body.content ?? "").trim();
    if (content.length < 2) {
      throw new BadRequestException("Comment cannot be empty.");
    }

    const post = await this.prisma.communityPost.findUnique({
      where: { id: postId },
    });
    if (!post) throw new NotFoundException("Post not found.");

    const comment = await this.prisma.$transaction(async (tx) => {
      const created = await tx.communityComment.create({
        data: {
          postId,
          authorId: userId,
          parentId: body.parentId || null,
          content: content.slice(0, 3000),
        },
      });
      await tx.communityPost.update({
        where: { id: postId },
        data: { commentsCount: { increment: 1 } },
      });
      return created;
    });

    await this.notifyUser({
      userId: post.authorId,
      actorId: userId,
      category: "community_comment",
      title: "New comment on your post",
      message: `New comment on "${post.title}": ${content.slice(0, 100)}`,
      prefField: "commentAlerts",
    });

    if (body.parentId) {
      const parent = await this.prisma.communityComment.findUnique({
        where: { id: body.parentId },
      });
      if (parent && parent.authorId !== post.authorId) {
        await this.notifyUser({
          userId: parent.authorId,
          actorId: userId,
          category: "community_reply",
          title: "New reply to your comment",
          message: content.slice(0, 120),
          prefField: "replyMentionAlerts",
        });
      }
    }

    return comment;
  }

  async updateComment(userId: string, commentId: string, content: string) {
    const clean = (content ?? "").trim();
    if (clean.length < 2) {
      throw new BadRequestException("Comment cannot be empty.");
    }
    const existing = await this.prisma.communityComment.findUnique({
      where: { id: commentId },
    });
    if (!existing) throw new NotFoundException("Comment not found.");
    if (existing.authorId !== userId) {
      throw new ForbiddenException("You can only edit your own comments.");
    }
    return this.prisma.communityComment.update({
      where: { id: commentId },
      data: { content: clean.slice(0, 3000) },
    });
  }

  async deleteComment(userId: string, commentId: string, roles: string[] = []) {
    const existing = await this.prisma.communityComment.findUnique({
      where: { id: commentId },
    });
    if (!existing) throw new NotFoundException("Comment not found.");
    const isMod = roles.includes("ADMIN") || roles.includes("MODERATOR");
    if (existing.authorId !== userId && !isMod) {
      throw new ForbiddenException("You can only delete your own comments.");
    }

    await this.prisma.$transaction([
      this.prisma.communityComment.delete({ where: { id: commentId } }),
      this.prisma.communityPost.update({
        where: { id: existing.postId },
        data: { commentsCount: { decrement: 1 } },
      }),
    ]);
    return { deleted: true };
  }

  async toggleCommentLike(userId: string, commentId: string) {
    const comment = await this.prisma.communityComment.findUnique({
      where: { id: commentId },
    });
    if (!comment) throw new NotFoundException("Comment not found.");

    const existing = await this.prisma.communityLike.findFirst({
      where: { userId, commentId },
    });

    if (existing) {
      await this.prisma.$transaction([
        this.prisma.communityLike.delete({ where: { id: existing.id } }),
        this.prisma.communityComment.update({
          where: { id: commentId },
          data: { likesCount: { decrement: 1 } },
        }),
      ]);
      return { liked: false, likesCount: Math.max(0, comment.likesCount - 1) };
    }

    await this.prisma.$transaction([
      this.prisma.communityLike.create({ data: { userId, commentId } }),
      this.prisma.communityComment.update({
        where: { id: commentId },
        data: { likesCount: { increment: 1 } },
      }),
    ]);
    return { liked: true, likesCount: comment.likesCount + 1 };
  }

  async acceptAnswer(userId: string, commentId: string) {
    const comment = await this.prisma.communityComment.findUnique({
      where: { id: commentId },
      include: { post: true },
    });
    if (!comment) throw new NotFoundException("Comment not found.");
    if (comment.post.authorId !== userId) {
      throw new ForbiddenException(
        "Only the post author can mark an accepted explanation.",
      );
    }

    await this.prisma.$transaction([
      this.prisma.communityComment.updateMany({
        where: { postId: comment.postId },
        data: { isAccepted: false },
      }),
      this.prisma.communityComment.update({
        where: { id: commentId },
        data: { isAccepted: true },
      }),
    ]);
    return { accepted: true };
  }

  async getNetwork(userId: string) {
    const [followingRows, followerRows, otherProfiles] = await Promise.all([
      this.prisma.socialFollow.findMany({
        where: { followerId: userId, targetType: "USER" },
      }),
      this.prisma.socialFollow.findMany({
        where: { targetId: userId, targetType: "USER" },
      }),
      this.prisma.user.findMany({
        where: { id: { not: userId } },
        take: 12,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          displayName: true,
          profile: {
            select: { username: true, avatarUrl: true, headlineRole: true },
          },
        },
      }),
    ]);

    const followingIds = new Set(followingRows.map((f) => f.targetId));
    const userMap = await this.getAuthorMap([
      ...followingRows.map((f) => f.targetId),
      ...followerRows.map((f) => f.followerId),
    ]);

    return {
      following: followingRows.map(
        (f) => userMap.get(f.targetId) ?? { id: f.targetId, displayName: f.targetName, username: "coder" },
      ),
      followers: followerRows.map(
        (f) => userMap.get(f.followerId) ?? { id: f.followerId, displayName: "Coder", username: "coder" },
      ),
      discover: otherProfiles.map((u) => ({
        id: u.id,
        displayName: u.displayName,
        username:
          u.profile?.username ??
          `${u.displayName.toLowerCase().replace(/[^a-z0-9]/g, "-")}-${u.id.slice(0, 6)}`,
        avatarUrl: u.profile?.avatarUrl ?? null,
        headlineRole: u.profile?.headlineRole ?? null,
        isFollowing: followingIds.has(u.id),
      })),
    };
  }

  async toggleFollowById(viewerId: string, targetUserId: string) {
    if (viewerId === targetUserId) {
      throw new BadRequestException("You cannot follow yourself.");
    }
    const targetUser = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, displayName: true },
    });
    if (!targetUser) throw new NotFoundException("User not found.");

    const existing = await this.prisma.socialFollow.findFirst({
      where: { followerId: viewerId, targetType: "USER", targetId: targetUserId },
    });

    if (existing) {
      await this.prisma.socialFollow.delete({ where: { id: existing.id } });
      return { following: false };
    }

    await this.prisma.socialFollow.create({
      data: {
        followerId: viewerId,
        targetType: "USER",
        targetId: targetUserId,
        targetName: targetUser.displayName,
      },
    });

    await this.notifyUser({
      userId: targetUserId,
      actorId: viewerId,
      category: "community_follow",
      title: "New follower",
      message: "Someone started following your coding journey.",
      prefField: "followAlerts",
    });

    return { following: true };
  }

  async reportContent(
    reporterId: string,
    body: { targetType?: string; targetId?: string; reason?: string },
  ) {
    const reason = (body.reason ?? "").trim();
    if (!body.targetId || reason.length < 5) {
      throw new BadRequestException(
        "Target ID and a clear reason (min 5 chars) are required.",
      );
    }

    const report = await this.prisma.communityReport.create({
      data: {
        reporterId,
        targetType: (body.targetType || "POST").slice(0, 20),
        targetId: body.targetId,
        reason: reason.slice(0, 300),
      },
    });

    return { reported: true, reportId: report.id };
  }

  async listReports(roles: string[]) {
    if (!roles.includes("ADMIN") && !roles.includes("MODERATOR")) {
      throw new ForbiddenException("Moderator or Admin role required.");
    }
    return this.prisma.communityReport.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
    });
  }

  async resolveReport(
    moderatorId: string,
    roles: string[],
    reportId: string,
    action: "DISMISSED" | "HIDE_CONTENT",
  ) {
    if (!roles.includes("ADMIN") && !roles.includes("MODERATOR")) {
      throw new ForbiddenException("Moderator or Admin role required.");
    }

    const report = await this.prisma.communityReport.findUnique({
      where: { id: reportId },
    });
    if (!report) throw new NotFoundException("Report not found.");

    if (action === "HIDE_CONTENT" && report.targetType === "POST") {
      await this.prisma.communityPost.updateMany({
        where: { id: report.targetId },
        data: { status: "HIDDEN" },
      });
    }

    return this.prisma.communityReport.update({
      where: { id: reportId },
      data: {
        status: action === "HIDE_CONTENT" ? "RESOLVED_HIDDEN" : "DISMISSED",
        reviewedBy: moderatorId,
      },
    });
  }
}
