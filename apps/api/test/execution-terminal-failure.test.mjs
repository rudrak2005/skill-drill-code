import assert from "node:assert/strict";
import test from "node:test";

import { handleTerminalExecutionFailure } from "../dist/modules/problems/execution-terminal-failure.js";

function fixture({ deadLetterError, updateError } = {}) {
  const deadLetters = [];
  const updates = [];

  return {
    deadLetters,
    updates,
    executionJobStore: {
      async updateMany(args) {
        if (updateError) throw updateError;
        updates.push(args);
        return { count: 1 };
      },
    },
    deadLetterQueue: {
      async add(name, payload, options) {
        if (deadLetterError) throw deadLetterError;
        deadLetters.push({ name, payload, options });
        return { id: options.jobId };
      },
    },
  };
}

const base = {
  executionJobId: "execution-job-1",
  originalQueueJobId: "execution-job-1",
  attemptsMade: 3,
  maxAttempts: 3,
  failureType: "RedisError",
  now: () => new Date("2026-10-18T10:00:00.000Z"),
};

test("non-terminal retry failures do not create dead-letter records or mark the DB job failed", async () => {
  const store = fixture();
  const result = await handleTerminalExecutionFailure({
    ...base,
    attemptsMade: 2,
    ...store,
  });

  assert.equal(result.terminal, false);
  assert.equal(store.deadLetters.length, 0);
  assert.equal(store.updates.length, 0);
});

test("retry exhaustion records a dead letter and persists FAILED without overwriting COMPLETED", async () => {
  const store = fixture();
  const result = await handleTerminalExecutionFailure({ ...base, ...store });

  assert.deepEqual(result, {
    terminal: true,
    deadLetterStored: true,
    databaseUpdated: true,
  });
  assert.equal(store.deadLetters.length, 1);
  assert.equal(store.deadLetters[0].name, "failed-execution");
  assert.equal(store.deadLetters[0].payload.executionJobId, base.executionJobId);
  assert.equal(store.deadLetters[0].payload.attemptsMade, 3);
  assert.equal(store.deadLetters[0].payload.failureType, "RedisError");
  assert.equal(store.deadLetters[0].payload.message, "Execution job failed after automatic retries.");
  assert.equal(store.deadLetters[0].options.jobId, "dead-execution-job-1");
  assert.equal(store.deadLetters[0].options.removeOnComplete, false);
  assert.equal(store.updates[0].where.status.not, "COMPLETED");
  assert.equal(store.updates[0].data.status, "FAILED");
  assert.equal(store.updates[0].data.completedAt.toISOString(), base.now().toISOString());
  assert.equal("sourceCode" in store.deadLetters[0].payload, false);
});

test("database failure is still persisted when dead-letter enqueue fails", async () => {
  const store = fixture({ deadLetterError: new Error("Redis unavailable") });
  const result = await handleTerminalExecutionFailure({ ...base, ...store });

  assert.equal(result.terminal, true);
  assert.equal(result.deadLetterStored, false);
  assert.equal(result.databaseUpdated, true);
  assert.equal(store.updates.length, 1);
});

test("dead-letter evidence is retained even if the database update fails", async () => {
  const store = fixture({ updateError: new Error("Database unavailable") });
  const result = await handleTerminalExecutionFailure({ ...base, ...store });

  assert.equal(result.terminal, true);
  assert.equal(result.deadLetterStored, true);
  assert.equal(result.databaseUpdated, false);
  assert.equal(store.deadLetters.length, 1);
});
