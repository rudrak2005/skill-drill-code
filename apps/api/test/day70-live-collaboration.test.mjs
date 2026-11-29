import test from "node:test";
import assert from "node:assert/strict";
import {
  LIVE_COLLABORATION_VERSION,
  generateRoomCode,
  upsertParticipantPresence,
} from "../dist/modules/collaboration/collaboration.utils.js";
import { CollaborationService } from "../dist/modules/collaboration/collaboration.service.js";

test("Day 70: generateRoomCode and upsertParticipantPresence track cursors and prune stale users", () => {
  assert.equal(LIVE_COLLABORATION_VERSION, "day70-live-collaboration-v1");
  const code = generateRoomCode();
  assert.match(code, /^AA-[A-F0-9]{6}$/);

  const now = Date.now();
  const updated = upsertParticipantPresence(
    [
      {
        userId: "stale-user",
        displayName: "Old",
        role: "VIEWER",
        cursorLine: 1,
        cursorCol: 1,
        activeFilePath: "src/index.js",
        lastSeenAt: new Date(now - 300_000).toISOString(),
      },
    ],
    {
      userId: "u1",
      displayName: "Alice",
      role: "HOST",
      cursorLine: 12,
      cursorCol: 5,
      activeFilePath: "src/index.js",
    },
    now,
  );
  assert.equal(updated.length, 1);
  assert.equal(updated[0].cursorLine, 12);
});

test("Day 70: CollaborationService creates room, joins peer, and syncs shared content + revision", async () => {
  const service = new CollaborationService();
  const ws = {
    id: "ws-1",
    userId: "host-1",
    activeFilePath: "src/index.js",
    visibility: "COLLABORATIVE",
    collaboratorsJson: [],
    filesJson: [{ path: "src/index.js", content: "console.log('init');" }],
  };
  let sessionRec = null;

  service.prisma = {
    browserWorkspace: { findFirst: async () => ws },
    collaborationSession: {
      findFirst: async () => sessionRec,
      create: async ({ data }) => {
        sessionRec = { id: "sess-1", ...data };
        return sessionRec;
      },
      findUnique: async () => (sessionRec ? { ...sessionRec, workspace: ws } : null),
      update: async ({ data }) => {
        sessionRec = { ...sessionRec, ...data };
        return sessionRec;
      },
    },
  };

  const created = await service.createOrResumeSession("ws-1", "host-1", "Host");
  assert.equal(created.session.revision, 1);

  const joined = await service.joinByRoomCode(
    created.session.roomCode,
    "peer-2",
    "Bob",
    "bob@example.com",
  );
  assert.equal(joined.role, "EDITOR");
  assert.equal(joined.session.participantsJson.length, 2);

  const synced = await service.syncState("sess-1", "peer-2", {
    content: "console.log('updated by Bob');",
    cursorLine: 1,
    cursorCol: 30,
  });
  assert.equal(synced.session.revision, 2);
  assert.equal(synced.session.sharedContent, "console.log('updated by Bob');");
});
