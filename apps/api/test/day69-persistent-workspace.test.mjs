import test from "node:test";
import assert from "node:assert/strict";
import { WORKSPACE_TEMPLATES } from "../dist/modules/workspace/workspace.utils.js";
import { WorkspaceService } from "../dist/modules/workspace/workspace.service.js";

test("Day 69: WorkspaceService creates snapshots, restores state, and updates permissions", async () => {
  const service = new WorkspaceService();
  const ws = {
    id: "ws-1",
    userId: "user-1",
    name: "Persistent WS",
    template: "dsa-ts",
    filesJson: WORKSPACE_TEMPLATES[0].files,
    envVarsJson: [{ key: "PORT", value: "4000" }],
    activeFilePath: "src/index.js",
    visibility: "PRIVATE",
    collaboratorsJson: [],
  };
  const snapshots = [];

  service.prisma = {
    browserWorkspace: {
      findFirst: async () => ws,
      update: async ({ data }) => Object.assign(ws, data),
    },
    workspaceSnapshot: {
      create: async ({ data }) => {
        const snap = { id: `snap-${snapshots.length + 1}`, ...data, createdAt: new Date() };
        snapshots.push(snap);
        return snap;
      },
      findMany: async () => snapshots,
      findFirst: async ({ where }) => snapshots.find((s) => s.id === where.id) ?? null,
    },
  };

  const snap = await service.createSnapshot("ws-1", "user-1", "Before refactor");
  assert.equal(snap.snapshot.label, "Before refactor");

  ws.filesJson = [{ path: "src/index.js", language: "javascript", content: "// broken" }];
  const restored = await service.restoreSnapshot("ws-1", "snap-1", "user-1");
  assert.equal(restored.workspace.filesJson.length, 4);

  const perms = await service.updatePermissions("ws-1", "user-1", {
    visibility: "COLLABORATIVE",
    collaborators: [{ email: "Peer@Example.com", role: "EDITOR" }],
  });
  assert.equal(perms.visibility, "COLLABORATIVE");
  assert.equal(perms.collaborators[0].email, "peer@example.com");
});
