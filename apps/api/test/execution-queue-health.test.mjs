import assert from "node:assert/strict";
import test from "node:test";

import { ExecutionQueueService } from "../dist/modules/problems/execution-queue.service.js";

function makeService({ workerKeys = ["algoarenaai:worker:code-execution:heartbeat:host-123"], pingError } = {}) {
  const connection = {
    async ping() {
      if (pingError) throw pingError;
      return "PONG";
    },
    async scan(cursor) {
      if (cursor === "0") return ["0", workerKeys];
      return ["0", []];
    },
    async mget(...keys) {
      return keys.map((key) => `heartbeat:${key}`);
    },
  };

  const queue = {
    async waitUntilReady() {
      return queue;
    },
    async getJobCounts() {
      return {
        waiting: 2,
        active: 1,
        delayed: 0,
        failed: 3,
        completed: 12,
        paused: 0,
      };
    },
  };

  const service = Object.create(ExecutionQueueService.prototype);
  Object.assign(service, { connection, queue });
  return service;
}

test("queue health returns job counts only when Redis and a worker heartbeat are available", async () => {
  const service = makeService();
  const health = await service.getHealth();

  assert.equal(health.status, "ok");
  assert.equal(health.queueName, "code-execution");
  assert.equal(health.workers, 1);
  assert.equal(health.jobs.waiting, 2);
  assert.equal(health.jobs.active, 1);
  assert.equal(health.jobs.failed, 3);
});

test("queue readiness returns HTTP 503 when no worker heartbeat is present", async () => {
  const service = makeService({ workerKeys: [] });

  await assert.rejects(
    service.getHealth(),
    (error) => typeof error?.getStatus === "function" && error.getStatus() === 503,
  );
});

test("queue readiness returns HTTP 503 when Redis cannot be pinged", async () => {
  const service = makeService({ pingError: new Error("Redis unavailable") });

  await assert.rejects(
    service.getHealth(),
    (error) => typeof error?.getStatus === "function" && error.getStatus() === 503,
  );
});
