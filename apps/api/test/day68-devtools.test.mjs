import test from "node:test";
import assert from "node:assert/strict";
import {
  WORKSPACE_DEVTOOLS_VERSION,
  createWorkspaceCommit,
  executeApiTesterRequest,
  installWorkspacePackage,
  removeWorkspacePackage,
} from "../dist/modules/workspace/workspace-devtools.utils.js";
import { WORKSPACE_TEMPLATES } from "../dist/modules/workspace/workspace.utils.js";
import { WorkspaceService } from "../dist/modules/workspace/workspace.service.js";

test("Day 68: package manager installs and removes dependencies in package.json", () => {
  assert.equal(WORKSPACE_DEVTOOLS_VERSION, "day68-devtools-v1");
  const baseFiles = WORKSPACE_TEMPLATES[0].files;
  const installed = installWorkspacePackage(baseFiles, "zod", "^3.23.8");
  assert.equal(installed.dependencies.zod, "^3.23.8");

  const removed = removeWorkspacePackage(installed.files, "zod");
  assert.equal(removed.dependencies.zod, undefined);
});

test("Day 68: createWorkspaceCommit and executeApiTesterRequest work cleanly", async () => {
  const history = createWorkspaceCommit(
    WORKSPACE_TEMPLATES[0].files,
    [],
    "feat: initial commit",
  );
  assert.equal(history.length, 1);
  assert.equal(history[0].hash.length, 7);

  const mockRes = await executeApiTesterRequest({
    method: "POST",
    url: "mock://workspace/ping",
    body: '{"ping":true}',
  });
  assert.equal(mockRes.status, 200);
  assert.ok(mockRes.body.includes("mock://workspace/ping"));
});

test("Day 68: WorkspaceService saves envVars, commits git, exports/imports bundle", async () => {
  const service = new WorkspaceService();
  const ws = {
    id: "ws-1",
    userId: "user-1",
    name: "DevTools WS",
    template: "dsa-ts",
    filesJson: WORKSPACE_TEMPLATES[0].files,
    activeFilePath: "src/index.js",
    envVarsJson: [],
    gitHistoryJson: [],
  };

  service.prisma = {
    browserWorkspace: {
      findFirst: async () => ws,
      update: async ({ data }) => Object.assign(ws, data),
    },
  };

  const envRes = await service.saveEnvVars("ws-1", "user-1", [
    { key: "NODE_ENV", value: "development" },
  ]);
  assert.equal(envRes.envVars[0].key, "NODE_ENV");

  const gitRes = await service.commitGitChanges("ws-1", "user-1", "chore: snapshot");
  assert.equal(gitRes.gitHistory.length, 1);

  const exp = await service.exportWorkspace("ws-1", "user-1");
  assert.equal(exp.bundle.name, "DevTools WS");
});
