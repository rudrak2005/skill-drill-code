import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PRODUCT_LOOP_STAGES,
  evaluateReleaseGates,
} from "../dist/modules/hardening/hardening.utils.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const WEB_APP_ROOT = path.join(REPO_ROOT, "apps/web/app");

test("Day 90: Complete 30-stage end-to-end product loop is defined", () => {
  assert.equal(PRODUCT_LOOP_STAGES.length, 30);
  assert.equal(PRODUCT_LOOP_STAGES[0].name, "Landing");
  assert.equal(PRODUCT_LOOP_STAGES[29].name, "Recruiter Workflow");
});

test("Day 90: All 4 release gates pass when system checks are healthy", () => {
  const result = evaluateReleaseGates({
    dbConnected: true,
    migrationsCount: 52,
    hardeningScore: 100,
    hasLockfile: true,
  });

  assert.equal(result.releaseVersion, "v1.0.0-day90");
  assert.equal(result.allPassed, true);
  assert.equal(result.gates.length, 4);
});

test("Day 90: Release Center page exists in Next.js app router", () => {
  assert.ok(fs.existsSync(path.join(WEB_APP_ROOT, "release/page.tsx")));
  assert.ok(fs.existsSync(path.join(WEB_APP_ROOT, "release/release-client.tsx")));
});
