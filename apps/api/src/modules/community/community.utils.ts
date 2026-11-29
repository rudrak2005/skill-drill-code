import crypto from "node:crypto";

export const COMMUNITY_VERSION = "day72-73-community-v1";

export interface StudyGroupMember {
  userId: string;
  displayName: string;
  role: "OWNER" | "MEMBER";
  points: number;
  completedChallenges: string[];
  joinedAt: string;
}

export interface StudyGroupChallenge {
  id: string;
  title: string;
  points: number;
  topic: string;
}

export interface ForumReply {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  mentions: string[];
  createdAt: string;
}

export interface ForumReactions {
  like: string[];
  helpful: string[];
}

export function generateGroupInviteCode(): string {
  return `SG-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export function computeGroupLeaderboard(members: StudyGroupMember[]) {
  return [...members].sort((a, b) => b.points - a.points);
}

export function extractMentions(text: string): string[] {
  const matches = text.match(/@([a-zA-Z0-9_.-]+)/g) ?? [];
  return Array.from(new Set(matches.map((m) => m.slice(1))));
}

export function toggleReaction(
  reactions: ForumReactions,
  type: "like" | "helpful",
  userId: string,
): ForumReactions {
  const current = new Set(reactions[type] ?? []);
  if (current.has(userId)) current.delete(userId);
  else current.add(userId);
  return {
    ...reactions,
    [type]: Array.from(current),
  };
}
