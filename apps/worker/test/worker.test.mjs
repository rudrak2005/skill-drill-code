import assert from "node:assert/strict";
import { test } from "node:test";
import { createWorker } from "../dist/index.js";

test("worker lifecycle starts and stops cleanly", () => {
  const worker = createWorker("test-worker");

  assert.equal(worker.info().state, "stopped");
  assert.equal(worker.start().state, "running");
  assert.equal(worker.info().name, "test-worker");
  assert.equal(worker.stop().state, "stopped");
});
