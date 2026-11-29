import test from "node:test";
import assert from "node:assert/strict";
import { buildHardeningChecks } from "../dist/modules/hardening/hardening.utils.js";

test("Day 89: 17-point production hardening checklist covers all domains", () => {
  const result = buildHardeningChecks({
    dbConnected: true,
    dbLatencyMs: 24,
    migrationsCount: 52,
    hasDatabaseUrl: true,
    hasSessionSecret: true,
    hasAiApiKey: true,
    nodeVersion: "v22.0.0",
    memoryRssMb: 128,
    uptimeSec: 3600,
    lockfilePresent: true,
  });

  assert.equal(result.totalChecks, 17);
  assert.equal(result.passedChecks, 17);
  assert.equal(result.overallScore, 100);

  const ids = new Set(result.checks.map((c) => c.id));
  for (const requiredId of [
    "auth",
    "rbac",
    "input-validation",
    "rate-limits",
    "secret-management",
    "sandbox",
    "dependency-audit",
    "backups",
    "restore-test",
    "query-profiling",
    "caching",
    "worker-scaling",
    "ai-cost",
    "logs-metrics-traces",
    "error-tracking",
    "queue-health",
    "runner-health",
  ]) {
    assert.ok(ids.has(requiredId), `Missing hardening check: ${requiredId}`);
  }
});

test("Day 89: Degraded DB or missing secret lowers score cleanly", () => {
  const result = buildHardeningChecks({
    dbConnected: false,
    dbLatencyMs: 800,
    migrationsCount: 0,
    hasDatabaseUrl: false,
    hasSessionSecret: false,
    hasAiApiKey: false,
    nodeVersion: "v22.0.0",
    memoryRssMb: 256,
    uptimeSec: 120,
    lockfilePresent: false,
  });

  assert.ok(result.overallScore < 100);
  assert.ok(result.passedChecks < result.totalChecks);
});
