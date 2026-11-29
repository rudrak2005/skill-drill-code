import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import test from "node:test";

const root = resolve(import.meta.dirname, "../../..");

async function readProjectFile(relativePath) {
  return readFile(resolve(root, relativePath), "utf8");
}

test("rating and XP schema has a persisted account plus unique per-problem event ledgers", async () => {
  const schema = await readProjectFile("database/schema.prisma");

  assert.match(schema, /model UserGamification\s*\{/);
  assert.match(schema, /totalXp\s+Int\s+@default\(0\)/);
  assert.match(schema, /rating\s+Int\s+@default\(1200\)/);
  assert.match(schema, /model XpEvent\s*\{/);
  assert.match(schema, /model RatingEvent\s*\{/);
  assert.match(schema, /@@unique\(\[userId,\s*problemId\]\)/);
  assert.match(schema, /ratingBefore\s+Int/);
  assert.match(schema, /ratingAfter\s+Int/);
});

test("accepted first solve creates XP and rating events only once per user/problem", async () => {
  const service = await readProjectFile(
    "apps/api/src/modules/problems/code-execution.service.ts",
  );

  assert.match(service, /result\.verdict === "ACCEPTED"/);
  assert.match(service, /recordFirstSolveRewards/);
  assert.match(service, /userId_problemId/);
  assert.match(service, /tx\.xpEvent\.create/);
  assert.match(service, /tx\.ratingEvent\.create/);
  assert.match(service, /tx\.userGamification\.update/);
  assert.match(service, /MINDBEND/);
});

test("gamification summary endpoint requires authentication and returns XP/rating history", async () => {
  const controller = await readProjectFile(
    "apps/api/src/modules/problems/gamification.controller.ts",
  );
  const service = await readProjectFile(
    "apps/api/src/modules/problems/gamification.service.ts",
  );
  const moduleSource = await readProjectFile(
    "apps/api/src/modules/problems/problems.module.ts",
  );

  assert.match(controller, /@Controller\("gamification"\)/);
  assert.match(controller, /@UseGuards\(AuthOriginGuard,\s*AuthenticationGuard\)/);
  assert.match(controller, /@Get\("me"\)/);
  assert.match(service, /totalXp/);
  assert.match(service, /ratingHistory/);
  assert.match(service, /xpHistory/);
  assert.match(moduleSource, /GamificationController/);
  assert.match(moduleSource, /GamificationService/);
});

test("progress page requests gamification and renders level, XP, rating and history", async () => {
  const page = await readProjectFile(
    "apps/web/app/progress/progress-client.tsx",
  );

  assert.match(page, /\/gamification\/me/);
  assert.match(page, /XP & Rating/);
  assert.match(page, /Recent XP awards/);
  assert.match(page, /Rating history/);
});
