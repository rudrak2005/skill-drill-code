import test from "node:test";
import assert from "node:assert/strict";
import {
  INTEGRITY_VERSION,
  analyzeAntiCheatSignals,
  computeTokenSimilarity,
} from "../dist/modules/integrity/integrity.utils.js";
import { IntegrityService } from "../dist/modules/integrity/integrity.service.js";

test("Day 83/84: computeTokenSimilarity and analyzeAntiCheatSignals detect similarity, timing, and multi-account signals", () => {
  assert.equal(INTEGRITY_VERSION, "day83-84-integrity-v1");

  const sim = computeTokenSimilarity(
    "function twoSum(nums, target) { return [0, 1]; }",
    "function twoSum(arr, target) { return [0, 1]; }",
  );
  assert.ok(sim >= 60);

  const signals = analyzeAntiCheatSignals({
    code: "function solve(x) { const m = new Map(); for (let i = 0; i < x.length; i++) { m.set(x[i], i); } return m; }",
    compareCode:
      "function solve(x) { const m = new Map(); for (let i = 0; i < x.length; i++) { m.set(x[i], i); } return m; }",
    solveSeconds: 8,
    tabSwitches: 6,
    pasteEvents: 2,
    sharedIpAccounts: 3,
  });

  const types = new Set(signals.map((s) => s.signalType));
  assert.ok(types.has("CODE_SIMILARITY"));
  assert.ok(types.has("TIMING_ANOMALY"));
  assert.ok(types.has("MULTI_ACCOUNT_SIGNAL"));
  assert.ok(types.has("SUSPICIOUS_PATTERN"));
});

test("Day 83/84: IntegrityService manages policies, audit events, flags, and reviews", async () => {
  const service = new IntegrityService();
  const policies = [
    {
      id: "p1",
      scope: "ASSESSMENT",
      allowCopy: false,
      allowPaste: false,
      blockExternalPaste: true,
      visibleNotice: "Restricted",
    },
  ];
  const events = [];
  const flags = [];

  service.prisma = {
    integrityPolicy: {
      count: async () => policies.length,
      findMany: async () => policies,
      findUnique: async ({ where }) =>
        policies.find((p) => p.scope === where.scope) ?? null,
      update: async ({ where, data }) => {
        const idx = policies.findIndex((p) => p.scope === where.scope);
        policies[idx] = { ...policies[idx], ...data };
        return policies[idx];
      },
    },
    integrityAuditEvent: {
      create: async ({ data }) => {
        const rec = { id: `ev-${events.length + 1}`, ...data, createdAt: new Date() };
        events.push(rec);
        return rec;
      },
      findMany: async () => events,
    },
    antiCheatFlag: {
      create: async ({ data }) => {
        const rec = { id: `flg-${flags.length + 1}`, ...data, createdAt: new Date() };
        flags.push(rec);
        return rec;
      },
      findMany: async () => flags,
      findUnique: async ({ where }) => flags.find((f) => f.id === where.id) ?? null,
      update: async ({ where, data }) => {
        const idx = flags.findIndex((f) => f.id === where.id);
        flags[idx] = { ...flags[idx], ...data };
        return flags[idx];
      },
    },
  };

  const ev = await service.logAuditEvent("u1", {
    scope: "ASSESSMENT",
    eventType: "PASTE_BLOCKED",
    severity: "HIGH",
  });
  assert.equal(ev.event.eventType, "PASTE_BLOCKED");

  const scan = await service.analyzeSubmission("u1", {
    code: "function a() { return 1 + 2 + 3 + 4 + 5 + 6 + 7 + 8 + 9 + 10 + 11 + 12 + 13 + 14 + 15 + 16; }",
    solveSeconds: 5,
    sharedIpAccounts: 2,
  });
  assert.ok(scan.detectedCount >= 2);

  const reviewed = await service.reviewFlag("flg-1", {
    status: "CONFIRMED",
    reviewerNotes: "Verified anomaly",
  });
  assert.equal(reviewed.flag.status, "CONFIRMED");
});
