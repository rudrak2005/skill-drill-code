import test from "node:test";
import assert from "node:assert/strict";
import {
  BROWSER_WORKSPACE_VERSION,
  WORKSPACE_TEMPLATES,
  executeTerminalCommand,
  executeWorkspaceBuildAndRun,
} from "../dist/modules/workspace/workspace.utils.js";
import { WorkspaceService } from "../dist/modules/workspace/workspace.service.js";

test("Day 66/67: executeWorkspaceBuildAndRun resolves multi-file imports and captures logs", () => {
  const tpl = WORKSPACE_TEMPLATES[0];
  const res = executeWorkspaceBuildAndRun(tpl.files, "src/index.js");
  assert.equal(res.status, "SUCCESS");
  assert.ok(res.logs.some((l) => l.message.includes("get(a): 10")));
  assert.ok(res.previewHtml.includes("Runtime Output (SUCCESS)"));

  const htmlTpl = WORKSPACE_TEMPLATES[1];
  const htmlRes = executeWorkspaceBuildAndRun(htmlTpl.files, "index.html");
  assert.equal(htmlRes.status, "SUCCESS");
  assert.ok(htmlRes.previewHtml.includes("SkillDrillCode Live Preview"));
});

test("Day 66/67: executeTerminalCommand runs ls, npm test, and node commands", () => {
  const tpl = WORKSPACE_TEMPLATES[0];
  const lsRes = executeTerminalCommand(tpl.files, "ls");
  assert.equal(lsRes.exitCode, 0);
  assert.ok(lsRes.output.includes("src/index.js"));

  const testRes = executeTerminalCommand(tpl.files, "npm test");
  assert.equal(testRes.exitCode, 0);
  assert.ok(testRes.output.includes("All workspace tests passed!"));
});

test("Day 66/67: WorkspaceService creates, saves files, runs build, and executes terminal", async () => {
  const service = new WorkspaceService();
  const store = new Map();

  service.prisma = {
    browserWorkspace: {
      findMany: async ({ where }) =>
        Array.from(store.values()).filter((w) => w.userId === where.userId),
      create: async ({ data }) => {
        const rec = { id: "ws-1", ...data, updatedAt: new Date() };
        store.set(rec.id, rec);
        return rec;
      },
      findFirst: async ({ where }) => {
        const rec = store.get(where.id);
        return rec && rec.userId === where.userId ? rec : null;
      },
      update: async ({ where, data }) => {
        const updated = { ...store.get(where.id), ...data, updatedAt: new Date() };
        store.set(where.id, updated);
        return updated;
      },
    },
  };

  const created = await service.createWorkspace("user-1", {
    name: "DSA Lab",
    template: "dsa-ts",
  });
  assert.equal(created.version, BROWSER_WORKSPACE_VERSION);
  assert.equal(created.workspace.filesJson.length, 4);

  const built = await service.runBuild("ws-1", "user-1", {});
  assert.equal(built.result.status, "SUCCESS");

  const term = await service.runTerminal("ws-1", "user-1", "npm test");
  assert.equal(term.entry.exitCode, 0);
});
