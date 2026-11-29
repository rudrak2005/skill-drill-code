import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";

const root = resolve(import.meta.dirname, "../../..");
const read = (path) => readFile(resolve(root, path), "utf8");

test("progress engine persists problem solve sessions and accepted completion timing", async () => {
  const schema = await read("database/schema.prisma");
  assert.match(schema, /model ProblemSolveSession\s*\{/);
  assert.match(schema, /startedAt\s+DateTime\s+@default\(now\(\)\)/);
  assert.match(schema, /solveTimeSeconds\s+Int\?/);
  assert.match(schema, /completedBySubmissionId\s+String\?\s+@unique/);
});

test("progress solve session endpoints require authentication", async () => {
  const controller = await read("apps/api/src/modules/problems/problem-progress.controller.ts");
  assert.match(controller, /@UseGuards\(AuthOriginGuard, AuthenticationGuard\)/);
  assert.match(controller, /@Post\(":slug\/solve-sessions"\)/);
  assert.match(controller, /@Post\(":slug\/solve-sessions\/:sessionId\/complete"\)/);
});

test("progress analytics expose topic, difficulty, accuracy, retries and tracked solve time", async () => {
  const service = await read("apps/api/src/modules/problems/problem-progress.service.ts");
  for (const metric of [
    "topicStatistics",
    "difficultyStatistics",
    "accuracyPercent",
    "retryAttempts",
    "averageSolveTimeSeconds",
    "problemSolveSession.findMany",
  ]) {
    assert.ok(service.includes(metric), `Missing progress metric: ${metric}`);
  }
  assert.match(service, /verdict:\s*"ACCEPTED"/);
});

test("problem workspace starts and completes tracking only with an accepted submission", async () => {
  const workspace = await read("apps/web/app/problems/[slug]/problem-workspace.tsx");
  assert.match(workspace, /\/solve-sessions/);
  assert.match(workspace, /\/complete/);
  assert.match(workspace, /successful\s*&&\s*submitResult\.submissionId\s*&&\s*solveSessionId/);
});
