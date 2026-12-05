import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import {
  COLLABORATION_RELIABILITY_VERSION,
  LIVE_COLLABORATION_VERSION,
  detectAndResolveSyncConflict,
  generateRoomCode,
  upsertParticipantPresence,
  type CollaborationComment,
  type CollaborationHistoryEntry,
  type CollaborationParticipant,
  type CollaborationRole,
  type ConflictStrategy,
} from "./collaboration.utils.js";

@Injectable()
export class CollaborationService {
  private readonly prisma = getPrismaClient();

  async createOrResumeSession(
    workspaceId: string,
    userId: string,
    displayName = "Host",
  ) {
    const workspace = await this.prisma.browserWorkspace.findFirst({
      where: { id: workspaceId, userId },
    });
    if (!workspace) {
      throw new NotFoundException(`Workspace "${workspaceId}" not found.`);
    }

    const existing = await this.prisma.collaborationSession.findFirst({
      where: { workspaceId: workspace.id, status: "ACTIVE" },
      orderBy: { updatedAt: "desc" },
    });
    if (existing) {
      return {
        version: LIVE_COLLABORATION_VERSION,
        session: existing,
      };
    }

    const files = (workspace.filesJson as Array<{ path: string; content: string }>) ?? [];
    const activeFile =
      files.find((f) => f.path === workspace.activeFilePath) ?? files[0];

    const hostParticipant: CollaborationParticipant = {
      userId,
      displayName,
      role: "HOST",
      cursorLine: 1,
      cursorCol: 1,
      activeFilePath: activeFile?.path ?? workspace.activeFilePath,
      lastSeenAt: new Date().toISOString(),
    };

    const session = await this.prisma.collaborationSession.create({
      data: {
        workspaceId: workspace.id,
        hostUserId: userId,
        roomCode: generateRoomCode(),
        activeFilePath: activeFile?.path ?? workspace.activeFilePath,
        sharedContent: activeFile?.content ?? "",
        revision: 1,
        participantsJson: [hostParticipant] as any,
        status: "ACTIVE",
      },
    });

    return {
      version: LIVE_COLLABORATION_VERSION,
      session,
    };
  }

  async joinByRoomCode(
    roomCode: string,
    userId: string,
    displayName = "Collaborator",
    userEmail?: string,
  ) {
    const cleanCode = roomCode.trim().toUpperCase();
    const session = await this.prisma.collaborationSession.findUnique({
      where: { roomCode: cleanCode },
      include: { workspace: true },
    });
    if (!session || session.status !== "ACTIVE") {
      throw new NotFoundException(`Active room "${cleanCode}" not found.`);
    }

    let role: CollaborationRole = "VIEWER";
    if (session.hostUserId === userId) {
      role = "HOST";
    } else if (session.workspace.visibility === "COLLABORATIVE") {
      role = "EDITOR";
    } else {
      const collabs =
        (session.workspace.collaboratorsJson as Array<{
          email: string;
          role: "VIEWER" | "EDITOR";
        }>) ?? [];
      const match = userEmail
        ? collabs.find((c) => c.email === userEmail.toLowerCase())
        : undefined;
      if (match) role = match.role;
      else if (session.workspace.visibility === "PRIVATE") {
        throw new ForbiddenException("Workspace is private.");
      }
    }

    const existingParticipants =
      (session.participantsJson as unknown as CollaborationParticipant[]) ?? [];
    const nextParticipants = upsertParticipantPresence(existingParticipants, {
      userId,
      displayName,
      role,
      cursorLine: 1,
      cursorCol: 1,
      activeFilePath: session.activeFilePath,
    });

    const updated = await this.prisma.collaborationSession.update({
      where: { id: session.id },
      data: { participantsJson: nextParticipants as any },
    });

    return {
      version: LIVE_COLLABORATION_VERSION,
      role,
      session: updated,
    };
  }

  async getSession(sessionId: string, userId: string, userEmail?: string) {
    const session = await this.prisma.collaborationSession.findUnique({
      where: { id: sessionId },
      include: { workspace: true },
    });
    if (!session) {
      throw new NotFoundException(`Collaboration session "${sessionId}" not found.`);
    }

    const participants =
      (session.participantsJson as unknown as CollaborationParticipant[]) ?? [];
    const isParticipant = participants.some((p) => p.userId === userId);
    const collabs =
      (session.workspace.collaboratorsJson as Array<{ email: string }>) ?? [];
    const isInvited = userEmail
      ? collabs.some((c) => c.email === userEmail.toLowerCase())
      : false;

    if (
      session.workspace.visibility === "PRIVATE" &&
      session.hostUserId !== userId &&
      !isParticipant &&
      !isInvited
    ) {
      throw new ForbiddenException(
        "You do not have access to this collaboration session.",
      );
    }

    return {
      version: LIVE_COLLABORATION_VERSION,
      session,
    };
  }

  async syncState(
    sessionId: string,
    userId: string,
    input: {
      displayName?: string;
      activeFilePath?: string;
      content?: string;
      cursorLine?: number;
      cursorCol?: number;
      baseRevision?: number;
      conflictStrategy?: ConflictStrategy;
    },
  ) {
    const session = await this.prisma.collaborationSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) {
      throw new NotFoundException(`Collaboration session "${sessionId}" not found.`);
    }
    if (session.status !== "ACTIVE") {
      throw new ForbiddenException("Collaboration session has ended.");
    }

    const existingParticipants =
      (session.participantsJson as unknown as CollaborationParticipant[]) ?? [];
    const currentMe = existingParticipants.find((p) => p.userId === userId);
    const role: CollaborationRole =
      session.hostUserId === userId ? "HOST" : currentMe?.role ?? "EDITOR";
    const actorName = input.displayName?.trim() || currentMe?.displayName || "Peer";

    const nextParticipants = upsertParticipantPresence(existingParticipants, {
      userId,
      displayName: actorName,
      role,
      cursorLine: input.cursorLine ?? currentMe?.cursorLine ?? 1,
      cursorCol: input.cursorCol ?? currentMe?.cursorCol ?? 1,
      activeFilePath: input.activeFilePath ?? session.activeFilePath,
    });

    const canEdit = role === "HOST" || role === "EDITOR";
    const conflictCheck = canEdit
      ? detectAndResolveSyncConflict({
          baseRevision: input.baseRevision,
          currentRevision: session.revision,
          incomingContent: input.content,
          currentContent: session.sharedContent,
          strategy: input.conflictStrategy,
        })
      : {
          conflict: false,
          shouldApplyIncoming: false,
          resolvedContent: session.sharedContent,
        };

    if (conflictCheck.conflict) {
      const updatedPresenceOnly = await this.prisma.collaborationSession.update({
        where: { id: session.id },
        data: { participantsJson: nextParticipants as any },
      });
      return {
        version: COLLABORATION_RELIABILITY_VERSION,
        conflict: true,
        conflictReason: conflictCheck.reason,
        serverRevision: session.revision,
        serverContent: session.sharedContent,
        session: updatedPresenceOnly,
      };
    }

    const nextHistory =
      (session.historyJson as unknown as CollaborationHistoryEntry[]) ?? [];
    let historyPayload = nextHistory;
    if (conflictCheck.shouldApplyIncoming) {
      historyPayload = [
        {
          revision: session.revision + 1,
          author: actorName,
          summary: conflictCheck.reason ?? "Synced editor changes",
          contentSnapshot: conflictCheck.resolvedContent,
          createdAt: new Date().toISOString(),
        },
        ...nextHistory,
      ].slice(0, 30);
    }

    const updated = await this.prisma.collaborationSession.update({
      where: { id: session.id },
      data: {
        participantsJson: nextParticipants as any,
        ...(conflictCheck.shouldApplyIncoming
          ? {
              sharedContent: conflictCheck.resolvedContent,
              revision: session.revision + 1,
              historyJson: historyPayload as any,
            }
          : {}),
        ...(canEdit && input.activeFilePath
          ? { activeFilePath: input.activeFilePath }
          : {}),
      },
    });

    return {
      version: COLLABORATION_RELIABILITY_VERSION,
      conflict: false,
      session: updated,
    };
  }

  async reconnectSession(
    sessionId: string,
    userId: string,
    input: { displayName?: string; lastKnownRevision?: number },
  ) {
    const session = await this.prisma.collaborationSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) {
      throw new NotFoundException(`Collaboration session "${sessionId}" not found.`);
    }

    const existingParticipants =
      (session.participantsJson as unknown as CollaborationParticipant[]) ?? [];
    const currentMe = existingParticipants.find((p) => p.userId === userId);
    const role: CollaborationRole =
      session.hostUserId === userId ? "HOST" : currentMe?.role ?? "VIEWER";

    const nextParticipants = upsertParticipantPresence(existingParticipants, {
      userId,
      displayName: input.displayName?.trim() || currentMe?.displayName || "Reconnected Peer",
      role,
      cursorLine: currentMe?.cursorLine ?? 1,
      cursorCol: currentMe?.cursorCol ?? 1,
      activeFilePath: session.activeFilePath,
    });

    const updated = await this.prisma.collaborationSession.update({
      where: { id: session.id },
      data: { participantsJson: nextParticipants as any },
    });

    return {
      version: COLLABORATION_RELIABILITY_VERSION,
      resynced:
        typeof input.lastKnownRevision === "number"
          ? input.lastKnownRevision < updated.revision
          : true,
      session: updated,
    };
  }

  async addComment(
    sessionId: string,
    userId: string,
    input: { line: number; body: string; author?: string },
  ) {
    const session = await this.prisma.collaborationSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) {
      throw new NotFoundException(`Collaboration session "${sessionId}" not found.`);
    }
    const cleanBody = input.body?.trim();
    if (!cleanBody) {
      throw new ForbiddenException("Comment body cannot be empty.");
    }

    const existing =
      (session.commentsJson as unknown as CollaborationComment[]) ?? [];
    const comment: CollaborationComment = {
      id: `cmt-${Date.now()}`,
      line: Math.max(1, Number(input.line) || 1),
      author: input.author?.trim() || userId,
      body: cleanBody,
      resolved: false,
      createdAt: new Date().toISOString(),
    };
    const nextComments = [comment, ...existing].slice(0, 50);

    const updated = await this.prisma.collaborationSession.update({
      where: { id: session.id },
      data: { commentsJson: nextComments as any },
    });

    return {
      version: COLLABORATION_RELIABILITY_VERSION,
      comment,
      comments: nextComments,
      session: updated,
    };
  }

  async toggleResolveComment(sessionId: string, commentId: string) {
    const session = await this.prisma.collaborationSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) {
      throw new NotFoundException(`Collaboration session "${sessionId}" not found.`);
    }
    const existing =
      (session.commentsJson as unknown as CollaborationComment[]) ?? [];
    const nextComments = existing.map((c) =>
      c.id === commentId ? { ...c, resolved: !c.resolved } : c,
    );
    const updated = await this.prisma.collaborationSession.update({
      where: { id: session.id },
      data: { commentsJson: nextComments as any },
    });
    return {
      version: COLLABORATION_RELIABILITY_VERSION,
      comments: nextComments,
      session: updated,
    };
  }

  async endSession(sessionId: string, userId: string) {
    const session = await this.prisma.collaborationSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) {
      throw new NotFoundException(`Collaboration session "${sessionId}" not found.`);
    }
    if (session.hostUserId !== userId) {
      throw new ForbiddenException("Only the host can end this session.");
    }
    const updated = await this.prisma.collaborationSession.update({
      where: { id: session.id },
      data: { status: "ENDED" },
    });
    return {
      version: LIVE_COLLABORATION_VERSION,
      session: updated,
    };
  }
}
