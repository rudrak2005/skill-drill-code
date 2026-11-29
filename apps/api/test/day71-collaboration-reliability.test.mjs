import test from "node:test";
import assert from "node:assert/strict";
import {
  COLLABORATION_RELIABILITY_VERSION,
  detectAndResolveSyncConflict,
} from "../dist/modules/collaboration/collaboration.utils.js";
import { CollaborationService } from "../dist/modules/collaboration/collaboration.service.js";

test("Day 71: detectAndResolveSyncConflict detects stale revisions and resolves strategies", () => {
  assert.equal(COLLABORATION_RELIABILITY_VERSION, "day71-collaboration-reliability-v1");

  const conflict = detectAndResolveSyncConflict({
    baseRevision: 1,
    currentRevision: 3,
    incomingContent: "local edit",
    currentContent: "server edit",
    strategy: "REJECT_ON_CONFLICT",
  });
  assert.equal(conflict.conflict, true);
  assert.equal(conflict.shouldApplyIncoming, false);

  const forced = detectAndResolveSyncConflict({
    baseRevision: 1,
    currentRevision: 3,
    incomingContent: "local edit",
    currentContent: "server edit",
    strategy: "FORCE_OVERWRITE",
  });
  assert.equal(forced.conflict, false);
  assert.equal(forced.shouldApplyIncoming, true);
  assert.equal(forced.resolvedContent, "local edit");
});

test("Day 71: CollaborationService handles reconnect, conflict, history, and line comments", async () => {
  const service = new CollaborationService();
  let sessionRec = {
    id: "sess-1",
    workspaceId: "ws-1",
    hostUserId: "host-1",
    roomCode: "AA-123456",
    activeFilePath: "src/index.js",
    sharedContent: "v2 server code",
    revision: 2,
    participantsJson: [],
    historyJson: [],
    commentsJson: [],
    status: "ACTIVE",
  };

  service.prisma = {
    collaborationSession: {
      findUnique: async () => sessionRec,
      update: async ({ data }) => {
        sessionRec = { ...sessionRec, ...data };
        return sessionRec;
      },
    },
  };

  const conflictRes = await service.syncState("sess-1", "host-1", {
    content: "stale draft",
    baseRevision: 1,
  });
  assert.equal(conflictRes.conflict, true);
  assert.equal(conflictRes.serverRevision, 2);

  const okRes = await service.syncState("sess-1", "host-1", {
    content: "v3 clean code",
    baseRevision: 2,
  });
  assert.equal(okRes.conflict, false);
  assert.equal(okRes.session.revision, 3);
  assert.equal(okRes.session.historyJson.length, 1);

  const reconn = await service.reconnectSession("sess-1", "host-1", {
    lastKnownRevision: 1,
  });
  assert.equal(reconn.resynced, true);

  const cmt = await service.addComment("sess-1", "host-1", {
    line: 4,
    body: "Check edge case here",
    author: "Host",
  });
  assert.equal(cmt.comments.length, 1);

  const resolved = await service.toggleResolveComment("sess-1", cmt.comment.id);
  assert.equal(resolved.comments[0].resolved, true);
});
