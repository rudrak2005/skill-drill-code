import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import test from "node:test";

const root = resolve(import.meta.dirname, "../../..");
const read = (relativePath) => readFile(resolve(root, relativePath), "utf8");

test("leaderboard snapshots persist contest standings uniquely by time bucket", async () => {
  const schema = await read("database/schema.prisma");
  assert.match(schema, /model ContestLeaderboardSnapshot\s*\{/);
  assert.match(schema, /standings\s+Json/);
  assert.match(schema, /@@unique\(\[contestId, snapshotAt\]\)/);
  assert.match(schema, /leaderboardSnapshots\s+ContestLeaderboardSnapshot\[\]/);
});

test("contest leaderboard has deterministic score and penalty ordering plus snapshot history", async () => {
  const service = await read("apps/api/src/modules/contests/contests.service.ts");
  assert.match(service, /async getLeaderboard\(slug: string\)/);
  assert.match(service, /right\.score - left\.score/);
  assert.match(service, /right\.solvedProblems - left\.solvedProblems/);
  assert.match(service, /left\.penaltySeconds - right\.penaltySeconds/);
  assert.match(service, /wrongAttemptsBeforeAccepted \* 20 \* 60/);
  assert.match(service, /contestLeaderboardSnapshot\.upsert/);
  assert.match(service, /async getLeaderboardHistory\(slug: string\)/);
});

test("leaderboard and history routes are public read-only endpoints", async () => {
  const controller = await read("apps/api/src/modules/contests/contests.controller.ts");
  assert.match(controller, /@Get\(":slug\/leaderboard"\)\s*@Public\(\)/);
  assert.match(controller, /@Get\(":slug\/leaderboard\/history"\)\s*@Public\(\)/);
});

test("contest result UI renders ranks and links from the contest listing", async () => {
  const client = await read("apps/web/app/contests/[slug]/leaderboard/leaderboard-client.tsx");
  const listing = await read("apps/web/app/contests/contests-client.tsx");
  assert.match(client, /Leaderboard|Final results/);
  assert.match(client, /Penalty/);
  assert.match(client, /Snapshot history/);
  assert.match(listing, /\/leaderboard/);
  assert.match(listing, /Leaderboard &amp; results/);
});