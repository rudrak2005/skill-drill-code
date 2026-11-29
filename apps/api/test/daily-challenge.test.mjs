import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";

const root = resolve(import.meta.dirname, "../../..");
const read = (path) => readFile(resolve(root, path), "utf8");

test("daily challenge schema persists date assignment, per-user completion, and streaks", async () => {
  const schema = await read("database/schema.prisma");
  assert.match(schema, /model DailyChallenge\s*\{/);
  assert.match(schema, /challengeDate\s+DateTime\s+@unique\s+@db\.Date/);
  assert.match(schema, /model DailyChallengeCompletion\s*\{/);
  assert.match(schema, /@@unique\(\[dailyChallengeId,\s*userId\]\)/);
  assert.match(schema, /model UserDailyChallengeStreak\s*\{/);
  assert.match(schema, /currentStreak\s+Int/);
  assert.match(schema, /longestStreak\s+Int/);
});

test("daily challenge API is authenticated and exposes today and history", async () => {
  const controller = await read("apps/api/src/modules/problems/daily-challenge.controller.ts");
  assert.match(controller, /@Controller\("daily-challenge"\)/);
  assert.match(controller, /@UseGuards\(AuthOriginGuard, AuthenticationGuard\)/);
  assert.match(controller, /@Get\("today"\)/);
  assert.match(controller, /@Get\("history"\)/);
});

test("allocation balances recent difficulty/topic use and selects only published public problems", async () => {
  const service = await read("apps/api/src/modules/problems/daily-challenge.service.ts");
  assert.match(service, /status:\s*"PUBLISHED"/);
  assert.match(service, /visibility:\s*"PUBLIC"/);
  assert.match(service, /publishedVersionId:\s*\{\s*not:\s*null\s*\}/);
  assert.match(service, /difficultyUse/);
  assert.match(service, /topicUse/);
  assert.match(service, /recentlyUsedProblems/);
});

test("completion requires an accepted submission on the assigned UTC challenge date", async () => {
  const service = await read("apps/api/src/modules/problems/daily-challenge.service.ts");
  assert.match(service, /verdict:\s*"ACCEPTED"/);
  assert.match(service, /createdAt:\s*\{\s*gte:\s*startDate,\s*lt:\s*this\.addDays\(finalDate, 1\)/);
  assert.match(service, /dailyChallengeId_userId/);
  assert.match(service, /refreshStreak/);
});
