import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DBMS_LEARNING_VERSION,
  DEFAULT_DBMS_SCENARIOS,
  simulateDbmsScenario,
} from "../dist/modules/dbms/dbms.utils.js";
import { DbmsService } from "../dist/modules/dbms/dbms.service.js";

test("Day 50 DBMS Learning is versioned and covers all 5 core DBMS pillars", () => {
  assert.equal(DBMS_LEARNING_VERSION, "day50-dbms-learning-v1");
  const categories = new Set(DEFAULT_DBMS_SCENARIOS.map((s) => s.category));
  assert.ok(categories.has("TRANSACTIONS"));
  assert.ok(categories.has("INDEXING"));
  assert.ok(categories.has("NORMALIZATION"));
  assert.ok(categories.has("ISOLATION"));
  assert.ok(categories.has("LOCKS"));
});

test("simulateDbmsScenario models transaction crash recovery with and without transactions", () => {
  const withTx = simulateDbmsScenario("TRANSACTIONS", { useTransaction: true, crashAtStep: "AFTER_DEBIT" });
  const withoutTx = simulateDbmsScenario("TRANSACTIONS", { useTransaction: false, crashAtStep: "AFTER_DEBIT" });

  assert.ok(withTx.summary.includes("rolled back"));
  assert.ok(withoutTx.summary.includes("atomicity violated"));
});

test("simulateDbmsScenario compares B-Tree index seek vs full table scan", () => {
  const indexed = simulateDbmsScenario("INDEXING", { tableRows: 1_000_000, hasIndex: true, isCoveringIndex: true });
  const unindexed = simulateDbmsScenario("INDEXING", { tableRows: 1_000_000, hasIndex: false });

  assert.ok(indexed.summary.includes("Covering B-Tree"));
  assert.ok(unindexed.summary.includes("Full Table Scan"));
});

test("simulateDbmsScenario accurately reports isolation level anomaly matrix", () => {
  const readUncommitted = simulateDbmsScenario("ISOLATION", { isolationLevel: "READ_UNCOMMITTED" });
  const serializable = simulateDbmsScenario("ISOLATION", { isolationLevel: "SERIALIZABLE" });

  assert.equal(readUncommitted.metrics[0].value, "Possible");
  assert.equal(serializable.metrics[0].value, "Prevented");
  assert.equal(serializable.metrics[2].value, "Prevented");
});

test("simulateDbmsScenario detects deadlocks and lock compatibility", () => {
  const deadlock = simulateDbmsScenario("LOCKS", { reverseOrderDeadlock: true });
  const shared = simulateDbmsScenario("LOCKS", { txALock: "SHARED", txBLock: "SHARED" });

  assert.equal(deadlock.metrics[0].value, "DEADLOCK");
  assert.equal(shared.metrics[2].value, "Granted concurrently");
});

test("simulateDbmsScenario decomposes schema across 1NF, 2NF, and 3NF", () => {
  const nf3 = simulateDbmsScenario("NORMALIZATION", { targetForm: "3NF" });
  assert.equal(nf3.metrics[0].value, "3NF");
  assert.equal(nf3.metrics[2].value, "Eliminated");
});

test("DbmsService submitScenarioAnswer validates choice and persists attempt", async () => {
  const scenario = DEFAULT_DBMS_SCENARIOS[0];
  const service = new DbmsService();
  const attempts = [];

  service.prisma = {
    dbmsScenario: {
      async count() {
        return 1;
      },
      async findUnique() {
        return { id: "scen-1", ...scenario, isPublished: true };
      },
    },
    dbmsScenarioAttempt: {
      async create({ data }) {
        const rec = { id: `att-${attempts.length + 1}`, ...data };
        attempts.push(rec);
        return rec;
      },
    },
  };

  const correct = await service.submitScenarioAnswer(
    "user-1",
    scenario.slug,
    scenario.questionsJson.correctOptionId,
  );
  assert.equal(correct.isCorrect, true);
  assert.equal(correct.scorePercent, 100);

  const wrong = await service.submitScenarioAnswer(
    "user-1",
    scenario.slug,
    "opt-auto-rollback",
  );
  assert.equal(wrong.isCorrect, false);
  assert.equal(wrong.scorePercent, 0);
  assert.equal(attempts.length, 2);
});
