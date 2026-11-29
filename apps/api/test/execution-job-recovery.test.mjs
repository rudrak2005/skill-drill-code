import assert from "node:assert/strict";
import test from "node:test";

import { ExecutionJobsService } from "../dist/modules/problems/execution-jobs.service.js";

test("a queue-delivery failure with no worker attempts can safely be re-enqueued", async () => {
  const enqueueCalls = [];
  const updates = [];
  const job = {
    id: "execution-job-id",
    kind: "RUN",
    status: "FAILED",
    language: "JAVASCRIPT",
    attempts: 0,
    maxAttempts: 3,
    result: null,
    errorMessage: "Execution queue is temporarily unavailable.",
    createdAt: new Date("2026-10-18T10:00:00.000Z"),
    startedAt: null,
    completedAt: new Date("2026-10-18T10:00:01.000Z"),
    idempotencyKey: "recovery-test-key",
    requestHash: "recovery-hash",
    problem: { slug: "sum-two-values" },
  };

  const service = Object.create(ExecutionJobsService.prototype);
  Object.assign(service, {
    prisma: {
      executionJob: {
        async update({ where, data }) {
          assert.equal(where.id, job.id);
          updates.push(data);
          return { ...job, ...data };
        },
      },
    },
    executionQueueService: {
      async enqueue(executionJobId) {
        enqueueCalls.push(executionJobId);
        return executionJobId;
      },
    },
  });

  const result = await service.handleExistingJob(job, "recovery-hash");

  assert.equal(result.status, "QUEUED");
  assert.equal(result.idempotentReplay, true);
  assert.deepEqual(enqueueCalls, [job.id]);
  assert.equal(updates.length, 1);
  assert.equal(updates[0].status, "QUEUED");
  assert.equal(updates[0].errorMessage, null);
  assert.equal(updates[0].completedAt, null);
});
