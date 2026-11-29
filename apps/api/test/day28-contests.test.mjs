import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";

const root = resolve(import.meta.dirname, "../../..");
const read = (path) => readFile(resolve(root, path), "utf8");

test("contest schema persists contests, pinned public problems, registrations and queued attempts", async () => {
  const schema = await read("database/schema.prisma");
  assert.match(schema, /enum ContestStatus\s*\{/);
  assert.match(schema, /model Contest\s*\{/);
  assert.match(schema, /model ContestProblem\s*\{/);
  assert.match(schema, /model ContestRegistration\s*\{/);
  assert.match(schema, /model ContestSubmission\s*\{/);
  assert.match(schema, /@@unique\(\[contestId,\s*userId\]\)/);
  assert.match(schema, /executionJobId\s+String\s+@unique/);
});

test("contest endpoints guard join/submissions and restrict contest creation by permission", async () => {
  const controller = await read("apps/api/src/modules/contests/contests.controller.ts");
  assert.match(controller, /@Controller\("contests"\)/);
  assert.match(controller, /@Get\(\)/);
  assert.match(controller, /@Get\(":slug"\)/);
  assert.match(controller, /@Post\(":slug\/join"\)/);
  assert.match(controller, /@Post\(":slug\/problems\/:problemSlug\/jobs"\)/);
  assert.match(controller, /@RequirePermissions\("contest\.create"\)/);
  assert.match(controller, /ExecutionRateLimitGuard/);
});

test("contest service validates contest windows, registration and public assigned problems, and uses existing job queue", async () => {
  const service = await read("apps/api/src/modules/contests/contests.service.ts");
  assert.match(service, /status:\s*"PUBLISHED"/);
  assert.match(service, /visibility:\s*"PUBLIC"/);
  assert.match(service, /now < contest\.startsAt \|\| now >= contest\.endsAt/);
  assert.match(service, /contestRegistration\.upsert/);
  assert.match(service, /executionJobsService\.enqueue/);
  assert.match(service, /contestSubmission\.upsert/);
  assert.match(service, /verdict === "ACCEPTED"/);
  assert.match(service, /awardedPoints/);
});

test("contest frontend exposes contest listing, detail, join and contest-aware workspace jobs", async () => {
  const listing = await read("apps/web/app/contests/contests-client.tsx");
  const detail = await read("apps/web/app/contests/[slug]/contest-detail-client.tsx");
  const workspace = await read("apps/web/app/problems/[slug]/problem-workspace.tsx");
  assert.match(listing, /\/contests/);
  assert.match(detail, /\/join/);
  assert.match(detail, /problemSlug/);
  assert.match(workspace, /URLSearchParams\(window\.location\.search\)/);
  assert.match(workspace, /\/contests\//);
});
