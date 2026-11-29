import assert from "node:assert/strict";
import test from "node:test";

import {
  ExecutionJobsService,
} from "../dist/modules/problems/execution-jobs.service.js";

function makeFixture() {
  const rows = new Map();
  const queueCalls = [];
  let createCount = 0;

  const prisma = {
    problem: {
      async findFirst({ where }) {
        return {
          id: "test-problem-id",
          slug: where.slug,
          publishedVersion: {
            id: "test-version-id",
          },
        };
      },
    },

    executionJob: {
      async findFirst({ where }) {
        return (
          [...rows.values()].find(
            (row) =>
              row.userId === where.userId &&
              row.idempotencyKey === where.idempotencyKey,
          ) ?? null
        );
      },

      async create({ data }) {
        createCount += 1;

        const row = {
          ...data,
          status: "QUEUED",
          attempts: 0,
          maxAttempts: 3,
          result: null,
          errorMessage: null,
          createdAt: new Date(),
          startedAt: null,
          completedAt: null,
          problem: {
            slug: "sum-two-values",
          },
        };

        rows.set(row.id, row);

        return row;
      },

      async update({ where, data }) {
        const existing = rows.get(where.id);

        assert.ok(existing, "expected the job to exist");

        const updated = {
          ...existing,
          ...data,
          updatedAt: new Date(),
        };

        rows.set(where.id, updated);

        return updated;
      },

      async updateMany() {
        return { count: 0 };
      },
    },
  };

  const executionQueueService = {
    async enqueue(id) {
      queueCalls.push(id);
      return id;
    },
  };

  // Bypass the Prisma constructor for an isolated service unit test.
  const service = Object.create(ExecutionJobsService.prototype);

  Object.assign(service, {
    prisma,
    executionQueueService,
  });

  return {
    service,
    rows,
    queueCalls,
    get createCount() {
      return createCount;
    },
  };
}

const requestBody = {
  kind: "RUN",
  language: "JAVASCRIPT",
  sourceCode: 'console.log(2 + 3);',
  stdin: "",
};

const idempotencyKey = "day18-test-key-001";

test("a valid job is persisted and enqueued", async () => {
  const fixture = makeFixture();

  const result = await fixture.service.enqueue(
    "sum-two-values",
    "test-user-id",
    requestBody,
    idempotencyKey,
  );

  assert.equal(result.kind, "RUN");
  assert.equal(result.status, "QUEUED");
  assert.equal(result.problemSlug, "sum-two-values");
  assert.equal(result.attempts, 0);
  assert.ok(result.jobId);
  assert.equal(result.statusUrl, `/api/v1/execution-jobs/${result.jobId}`);

  assert.equal(fixture.rows.size, 1);
  assert.deepEqual(fixture.queueCalls, [result.jobId]);

  // Public responses must never disclose submitted source code.
  assert.equal("sourceCode" in result, false);
});

test("same idempotency key reuses the existing job", async () => {
  const fixture = makeFixture();

  const first = await fixture.service.enqueue(
    "sum-two-values",
    "test-user-id",
    requestBody,
    idempotencyKey,
  );

  const second = await fixture.service.enqueue(
    "sum-two-values",
    "test-user-id",
    requestBody,
    idempotencyKey,
  );

  assert.equal(second.jobId, first.jobId);
  assert.equal(second.idempotentReplay, true);
  assert.equal(fixture.createCount, 1);
  assert.equal(fixture.rows.size, 1);
});

test("reusing a key for different code returns HTTP 409", async () => {
  const fixture = makeFixture();

  await fixture.service.enqueue(
    "sum-two-values",
    "test-user-id",
    requestBody,
    idempotencyKey,
  );

  await assert.rejects(
    fixture.service.enqueue(
      "sum-two-values",
      "test-user-id",
      {
        ...requestBody,
        sourceCode: 'console.log("different");',
      },
      idempotencyKey,
    ),
    (error) =>
      typeof error?.getStatus === "function" &&
      error.getStatus() === 409,
  );

  assert.equal(fixture.createCount, 1);
});

test("invalid job kinds are rejected before enqueueing", async () => {
  const fixture = makeFixture();

  await assert.rejects(
    fixture.service.enqueue(
      "sum-two-values",
      "test-user-id",
      {
        ...requestBody,
        kind: "DELETE",
      },
      idempotencyKey,
    ),
    (error) =>
      typeof error?.getStatus === "function" &&
      error.getStatus() === 400,
  );

  assert.equal(fixture.rows.size, 0);
  assert.equal(fixture.queueCalls.length, 0);
});