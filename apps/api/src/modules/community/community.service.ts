import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import {
  COMMUNITY_VERSION,
  computeGroupLeaderboard,
  extractMentions,
  generateGroupInviteCode,
  toggleReaction,
  type ForumReactions,
  type ForumReply,
  type StudyGroupChallenge,
  type StudyGroupMember,
} from "./community.utils.js";

const DEFAULT_ROADMAP = [
  "Week 1: Arrays, Sliding Window & Hash Maps",
  "Week 2: Trees, Tries & Graph Traversals",
  "Week 3: System Design & Applied DSA Project",
];

const DEFAULT_CHALLENGES: StudyGroupChallenge[] = [
  { id: "ch-1", title: "Build LRU Cache Engine", points: 100, topic: "Hash Map" },
  { id: "ch-2", title: "Implement Sliding Window Limiter", points: 120, topic: "Queue" },
  { id: "ch-3", title: "Graph Shortest Path Sprint", points: 150, topic: "Graphs" },
];

@Injectable()
export class CommunityService {
  private readonly prisma = getPrismaClient();

  // Day 72: Study Groups
  async listStudyGroups(userId: string) {
    const groups = await this.prisma.studyGroup.findMany({
      orderBy: { updatedAt: "desc" },
    });
    return {
      version: COMMUNITY_VERSION,
      groups: groups.map((g) => {
        const members = (g.membersJson as unknown as StudyGroupMember[]) ?? [];
        return {
          ...g,
          leaderboard: computeGroupLeaderboard(members),
          isMember: members.some((m) => m.userId === userId),
        };
      }),
    };
  }

  async createStudyGroup(
    userId: string,
    displayName: string,
    input: { name: string; description?: string; roadmap?: string[] },
  ) {
    const name = input.name?.trim();
    if (!name) throw new BadRequestException("Group name is required.");

    const ownerMember: StudyGroupMember = {
      userId,
      displayName,
      role: "OWNER",
      points: 0,
      completedChallenges: [],
      joinedAt: new Date().toISOString(),
    };

    const group = await this.prisma.studyGroup.create({
      data: {
        ownerId: userId,
        name,
        description:
          input.description?.trim() || "Collaborative DSA & System Design study pod.",
        inviteCode: generateGroupInviteCode(),
        roadmapJson:
          (Array.isArray(input.roadmap) && input.roadmap.length > 0
            ? input.roadmap
            : DEFAULT_ROADMAP) as any,
        challengesJson: DEFAULT_CHALLENGES as any,
        membersJson: [ownerMember] as any,
      },
    });

    return {
      version: COMMUNITY_VERSION,
      group: {
        ...group,
        leaderboard: [ownerMember],
        isMember: true,
      },
    };
  }

  async joinStudyGroup(
    inviteCode: string,
    userId: string,
    displayName: string,
  ) {
    const cleanCode = inviteCode.trim().toUpperCase();
    const group = await this.prisma.studyGroup.findUnique({
      where: { inviteCode: cleanCode },
    });
    if (!group) {
      throw new NotFoundException(`Study group "${cleanCode}" not found.`);
    }

    const members = (group.membersJson as unknown as StudyGroupMember[]) ?? [];
    if (!members.some((m) => m.userId === userId)) {
      members.push({
        userId,
        displayName,
        role: "MEMBER",
        points: 0,
        completedChallenges: [],
        joinedAt: new Date().toISOString(),
      });
    }

    const updated = await this.prisma.studyGroup.update({
      where: { id: group.id },
      data: { membersJson: members as any },
    });

    return {
      version: COMMUNITY_VERSION,
      group: {
        ...updated,
        leaderboard: computeGroupLeaderboard(members),
        isMember: true,
      },
    };
  }

  async completeGroupChallenge(
    groupId: string,
    userId: string,
    challengeId: string,
  ) {
    const group = await this.prisma.studyGroup.findUnique({
      where: { id: groupId },
    });
    if (!group) throw new NotFoundException("Study group not found.");

    const challenges =
      (group.challengesJson as unknown as StudyGroupChallenge[]) ?? [];
    const target = challenges.find((c) => c.id === challengeId);
    if (!target) throw new NotFoundException("Challenge not found.");

    const members = (group.membersJson as unknown as StudyGroupMember[]) ?? [];
    const nextMembers = members.map((m) => {
      if (m.userId !== userId) return m;
      if (m.completedChallenges.includes(challengeId)) return m;
      return {
        ...m,
        points: m.points + target.points,
        completedChallenges: [...m.completedChallenges, challengeId],
      };
    });

    const updated = await this.prisma.studyGroup.update({
      where: { id: group.id },
      data: { membersJson: nextMembers as any },
    });

    return {
      version: COMMUNITY_VERSION,
      group: {
        ...updated,
        leaderboard: computeGroupLeaderboard(nextMembers),
        isMember: true,
      },
    };
  }

  // Day 73: Forums
  async listForumPosts(userId: string, tag?: string) {
    const blocks = await this.prisma.userBlock.findMany({
      where: { blockerId: userId },
    });
    const blockedSet = new Set(blocks.map((b) => b.blockedUserId));

    const posts = await this.prisma.forumPost.findMany({
      where: { moderationStatus: { not: "HIDDEN" } },
      orderBy: { createdAt: "desc" },
    });

    const filtered = posts
      .filter((p) => !blockedSet.has(p.authorId))
      .filter((p) => {
        if (!tag?.trim()) return true;
        const tags = (p.tagsJson as string[]) ?? [];
        return tags.some((t) => t.toLowerCase() === tag.trim().toLowerCase());
      })
      .map((p) => ({
        ...p,
        repliesJson: ((p.repliesJson as unknown as ForumReply[]) ?? []).filter(
          (r) => !blockedSet.has(r.authorId),
        ),
      }));

    return {
      version: COMMUNITY_VERSION,
      blockedUserIds: Array.from(blockedSet),
      posts: filtered,
    };
  }

  async createForumPost(
    userId: string,
    authorName: string,
    input: { title: string; body: string; tags?: string[] },
  ) {
    const title = input.title?.trim();
    const body = input.body?.trim();
    if (!title || !body) {
      throw new BadRequestException("Title and body are required.");
    }

    const tags = (Array.isArray(input.tags) ? input.tags : ["general"])
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    const post = await this.prisma.forumPost.create({
      data: {
        authorId: userId,
        authorName,
        title,
        body,
        tagsJson: tags as any,
        reactionsJson: { like: [], helpful: [] } as any,
        repliesJson: [] as any,
        reportsJson: [] as any,
        moderationStatus: "ACTIVE",
      },
    });

    return {
      version: COMMUNITY_VERSION,
      post,
    };
  }

  async addForumReply(
    postId: string,
    userId: string,
    authorName: string,
    body: string,
  ) {
    const post = await this.prisma.forumPost.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException("Discussion not found.");
    const cleanBody = body?.trim();
    if (!cleanBody) throw new BadRequestException("Reply cannot be empty.");

    const replies = (post.repliesJson as unknown as ForumReply[]) ?? [];
    const reply: ForumReply = {
      id: `rep-${Date.now()}`,
      authorId: userId,
      authorName,
      body: cleanBody,
      mentions: extractMentions(cleanBody),
      createdAt: new Date().toISOString(),
    };

    const updated = await this.prisma.forumPost.update({
      where: { id: post.id },
      data: { repliesJson: [...replies, reply] as any },
    });
    return {
      version: COMMUNITY_VERSION,
      reply,
      post: updated,
    };
  }

  async reactToPost(postId: string, userId: string, type: "like" | "helpful") {
    const post = await this.prisma.forumPost.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException("Discussion not found.");
    const current = (post.reactionsJson as unknown as ForumReactions) ?? {
      like: [],
      helpful: [],
    };
    const next = toggleReaction(current, type, userId);
    const updated = await this.prisma.forumPost.update({
      where: { id: post.id },
      data: { reactionsJson: next as any },
    });
    return {
      version: COMMUNITY_VERSION,
      post: updated,
    };
  }

  async acceptReply(postId: string, replyId: string, userId: string) {
    const post = await this.prisma.forumPost.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException("Discussion not found.");
    if (post.authorId !== userId) {
      throw new ForbiddenException("Only the post author can accept an answer.");
    }
    const updated = await this.prisma.forumPost.update({
      where: { id: post.id },
      data: { acceptedReplyId: replyId },
    });
    return {
      version: COMMUNITY_VERSION,
      post: updated,
    };
  }

  async reportPost(postId: string, userId: string, reason: string) {
    const post = await this.prisma.forumPost.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException("Discussion not found.");
    const reports = (post.reportsJson as Array<{ reporterId: string; reason: string; createdAt: string }>) ?? [];
    reports.push({
      reporterId: userId,
      reason: reason?.trim() || "Spam or off-topic",
      createdAt: new Date().toISOString(),
    });
    const updated = await this.prisma.forumPost.update({
      where: { id: post.id },
      data: {
        reportsJson: reports as any,
        moderationStatus: reports.length >= 2 ? "FLAGGED" : post.moderationStatus,
      },
    });
    return {
      version: COMMUNITY_VERSION,
      post: updated,
    };
  }

  async moderatePost(postId: string, status: "ACTIVE" | "FLAGGED" | "HIDDEN") {
    const updated = await this.prisma.forumPost.update({
      where: { id: postId },
      data: { moderationStatus: status },
    });
    return {
      version: COMMUNITY_VERSION,
      post: updated,
    };
  }

  async blockUser(blockerId: string, blockedUserId: string) {
    if (blockerId === blockedUserId) {
      throw new BadRequestException("Cannot block yourself.");
    }
    await this.prisma.userBlock.upsert({
      where: { blockerId_blockedUserId: { blockerId, blockedUserId } },
      update: {},
      create: { blockerId, blockedUserId },
    });
    return {
      version: COMMUNITY_VERSION,
      blockedUserId,
    };
  }
}
