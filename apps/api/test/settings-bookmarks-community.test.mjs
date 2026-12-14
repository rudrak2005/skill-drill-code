import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { COMMUNITY_TOPICS } from "../dist/modules/community-hub/community-hub.service.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const WEB_APP_ROOT = path.join(REPO_ROOT, "apps/web/app");

test("Settings, Bookmarks, and Community routes exist in Next.js App Router", () => {
  assert.ok(fs.existsSync(path.join(WEB_APP_ROOT, "settings/page.tsx")));
  assert.ok(fs.existsSync(path.join(WEB_APP_ROOT, "bookmarks/page.tsx")));
  assert.ok(fs.existsSync(path.join(WEB_APP_ROOT, "community/page.tsx")));
});

test("Community topic categories include required DSA and programming tracks", () => {
  for (const topic of [
    "Data Structures",
    "Algorithms",
    "Dynamic Programming",
    "Graphs",
    "Competitive Programming",
    "Interview Preparation",
    "C++",
    "Python",
    "Java",
    "System Design",
    "Career and Placement",
  ]) {
    assert.ok(
      COMMUNITY_TOPICS.includes(topic),
      `Missing community topic: ${topic}`,
    );
  }
});
