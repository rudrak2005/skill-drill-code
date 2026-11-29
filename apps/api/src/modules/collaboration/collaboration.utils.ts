import crypto from "node:crypto";

export const LIVE_COLLABORATION_VERSION = "day70-live-collaboration-v1";
export const COLLABORATION_RELIABILITY_VERSION = "day71-collaboration-reliability-v1";

export type CollaborationRole = "HOST" | "EDITOR" | "VIEWER";
export type ConflictStrategy = "REJECT_ON_CONFLICT" | "FORCE_OVERWRITE" | "KEEP_REMOTE";

export interface CollaborationHistoryEntry {
  revision: number;
  author: string;
  summary: string;
  contentSnapshot: string;
  createdAt: string;
}

export interface CollaborationComment {
  id: string;
  line: number;
  author: string;
  body: string;
  resolved: boolean;
  createdAt: string;
}

export interface CollaborationParticipant {
  userId: string;
  displayName: string;
  role: CollaborationRole;
  cursorLine: number;
  cursorCol: number;
  activeFilePath: string;
  lastSeenAt: string;
}

export function generateRoomCode(): string {
  const token = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `AA-${token}`;
}

export function upsertParticipantPresence(
  existing: CollaborationParticipant[],
  incoming: Omit<CollaborationParticipant, "lastSeenAt">,
  nowMs = Date.now(),
): CollaborationParticipant[] {
  const staleCutoff = nowMs - 120_000;
  const filtered = existing.filter((p) => {
    if (p.userId === incoming.userId) return false;
    const t = Date.parse(p.lastSeenAt);
    return Number.isNaN(t) || t >= staleCutoff;
  });

  return [
    {
      ...incoming,
      lastSeenAt: new Date(nowMs).toISOString(),
    },
    ...filtered,
  ];
}

export function detectAndResolveSyncConflict(input: {
  baseRevision?: number;
  currentRevision: number;
  incomingContent?: string;
  currentContent: string;
  strategy?: ConflictStrategy;
}): {
  conflict: boolean;
  shouldApplyIncoming: boolean;
  resolvedContent: string;
  reason?: string;
} {
  const hasIncoming = typeof input.incomingContent === "string";
  if (!hasIncoming || input.incomingContent === input.currentContent) {
    return {
      conflict: false,
      shouldApplyIncoming: false,
      resolvedContent: input.currentContent,
    };
  }

  const staleBase =
    typeof input.baseRevision === "number" &&
    input.baseRevision < input.currentRevision;

  if (!staleBase) {
    return {
      conflict: false,
      shouldApplyIncoming: true,
      resolvedContent: input.incomingContent!,
    };
  }

  const strategy = input.strategy ?? "REJECT_ON_CONFLICT";
  if (strategy === "FORCE_OVERWRITE") {
    return {
      conflict: false,
      shouldApplyIncoming: true,
      resolvedContent: input.incomingContent!,
      reason: "Force-overwrote newer server revision.",
    };
  }

  if (strategy === "KEEP_REMOTE") {
    return {
      conflict: false,
      shouldApplyIncoming: false,
      resolvedContent: input.currentContent,
      reason: "Kept remote server revision.",
    };
  }

  return {
    conflict: true,
    shouldApplyIncoming: false,
    resolvedContent: input.currentContent,
    reason: `Revision conflict: client base ${input.baseRevision} is behind server revision ${input.currentRevision}.`,
  };
}
