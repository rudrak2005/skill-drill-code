import assert from "node:assert/strict";
import test from "node:test";

import { HttpStatus } from "@nestjs/common";

import { CodeExecutionService } from "../dist/modules/problems/code-execution.service.js";
import { ExecutionRateLimitGuard } from "../dist/modules/problems/execution-rate-limit.guard.js";

function contextFor(path, userId = "user-1", ip = "127.0.0.1") {
  const request = {
    path,
    ip,
    user: userId ? { id: userId } : undefined,
    socket: { remoteAddress: ip },
  };

  return {
    switchToHttp() {
      return {
        getRequest() {
          return request;
        },
      };
    },
  };
}

function hasStatus(expectedStatus) {
  return (error) =>
    typeof error?.getStatus === "function" &&
    error.getStatus() === expectedStatus;
}

function createBareService() {
  // Skip the real Prisma constructor; these tests use an isolated mock.
  const service = Object.create(CodeExecutionService.prototype);

  Object.assign(service, {
    prisma: {},
    inFlightSubmissions: new Map(),
    localArtifactCache: new Map(),
    executeLocal: async () => null,
  });

  return service;
}

function createSubmissionStore() {
  const records = new Map();
  let createCount = 0;

  const prisma = {
    problemSubmission: {
      async findFirst({ where }) {
        return (
          records.get(`${where.userId}:${where.idempotencyKey}`) ??
          null
        );
      },

      async create({ data }) {
        createCount += 1;

        const record = {
          id: `test-submission-${createCount}`,
          requestHash: data.requestHash,
          language: data.language,
          verdict: data.verdict,
          passedTestCases: data.passedTestCases,
          totalTestCases: data.totalTestCases,
          executionTimeMs: data.executionTimeMs,
          memoryKb: data.memoryKb,
          createdAt: new Date(),
          problem: {
            slug: "sum-two-values",
          },
        };

        if (data.idempotencyKey) {
          records.set(
            `${data.userId}:${data.idempotencyKey}`,
            record,
          );
        }

        return record;
      },
    },
  };

  return {
    prisma,
    records,
    get createCount() {
      return createCount;
    },
  };
}

const SAMPLE_TEST_CASES = [
  {
    input: "2 3",
    expectedOutput: "5",
  },
];

function createMockService({
  store = createSubmissionStore(),
  testCases = SAMPLE_TEST_CASES,
} = {}) {
  const service = createBareService();

  service.prisma = store.prisma;

  service.getPublishedProblem = async (slug) => ({
    id: "test-problem-id",
    slug,
    publishedVersion: {
      id: "test-version-id",
      timeLimitMs: 2000,
      memoryLimitMb: 128,
      testCases,
    },
  });

  service.execute = async () => ({
    token: "mock-token",
    status: {
      id: 3,
      description: "Accepted",
    },
    stdout: "5\n",
    stderr: "",
    compile_output: "",
    message: "",
    time: "0.01",
    memory: 128,
  });

  return { service, store };
}

const VALID_BODY = {
  language: "CPP",
  sourceCode: "int main() { return 0; }",
  stdin: "",
};

const VALID_IDEMPOTENCY_KEY = "day16-key-0001";

// ---------------------------------------------------------
// Rate-limit guard
// ---------------------------------------------------------

test("Run allows 20 requests and blocks the 21st", () => {
  const guard = new ExecutionRateLimitGuard();
  const context = contextFor(
    "/api/v1/problems/sum-two-values/run",
  );

  for (let index = 0; index < 20; index += 1) {
    assert.equal(guard.canActivate(context), true);
  }

  assert.throws(
    () => guard.canActivate(context),
    hasStatus(HttpStatus.TOO_MANY_REQUESTS),
  );
});

test("Submit allows 10 requests and blocks the 11th", () => {
  const guard = new ExecutionRateLimitGuard();
  const context = contextFor(
    "/api/v1/problems/sum-two-values/submit",
  );

  for (let index = 0; index < 10; index += 1) {
    assert.equal(guard.canActivate(context), true);
  }

  assert.throws(
    () => guard.canActivate(context),
    hasStatus(HttpStatus.TOO_MANY_REQUESTS),
  );
});

test("Run and Submit use separate rate-limit buckets", () => {
  const guard = new ExecutionRateLimitGuard();

  const runContext = contextFor(
    "/api/v1/problems/sum-two-values/run",
  );

  const submitContext = contextFor(
    "/api/v1/problems/sum-two-values/submit",
  );

  for (let index = 0; index < 20; index += 1) {
    guard.canActivate(runContext);
  }

  assert.throws(
    () => guard.canActivate(runContext),
    hasStatus(HttpStatus.TOO_MANY_REQUESTS),
  );

  assert.equal(guard.canActivate(submitContext), true);
});

test("different authenticated users have separate rate-limit buckets", () => {
  const guard = new ExecutionRateLimitGuard();

  const firstUser = contextFor(
    "/api/v1/problems/sum-two-values/run",
    "user-1",
  );

  const secondUser = contextFor(
    "/api/v1/problems/sum-two-values/run",
    "user-2",
  );

  for (let index = 0; index < 20; index += 1) {
    guard.canActivate(firstUser);
  }

  assert.throws(
    () => guard.canActivate(firstUser),
    hasStatus(HttpStatus.TOO_MANY_REQUESTS),
  );

  assert.equal(guard.canActivate(secondUser), true);
});

test("unrelated endpoints are not limited by the execution guard", () => {
  const guard = new ExecutionRateLimitGuard();

  const context = contextFor("/api/v1/problems");

  assert.equal(guard.canActivate(context), true);
});

// ---------------------------------------------------------
// Request validation
// ---------------------------------------------------------

test("valid requests normalize problem slugs", () => {
  const service = createBareService();

  const result = service.validateRequest(
    " SUM-TWO-VALUES ",
    VALID_BODY,
    true,
  );

  assert.equal(result.slug, "sum-two-values");
  assert.equal(result.language, "CPP");
  assert.equal(result.sourceCode, VALID_BODY.sourceCode);
  assert.equal(result.stdin, "");
});

test("empty source code is rejected", () => {
  const service = createBareService();

  assert.throws(
    () =>
      service.validateRequest(
        "sum-two-values",
        {
          language: "CPP",
          sourceCode: "",
          stdin: "",
        },
        true,
      ),
    hasStatus(HttpStatus.BAD_REQUEST),
  );
});

test("unsupported languages are rejected", () => {
  const service = createBareService();

  assert.throws(
    () =>
      service.validateRequest(
        "sum-two-values",
        {
          language: "RUBY",
          sourceCode: "puts 5",
          stdin: "",
        },
        true,
      ),
    hasStatus(HttpStatus.BAD_REQUEST),
  );
});

test("oversized source code is rejected", () => {
  const service = createBareService();

  assert.throws(
    () =>
      service.validateRequest(
        "sum-two-values",
        {
          language: "CPP",
          sourceCode: "x".repeat(50_001),
          stdin: "",
        },
        true,
      ),
    hasStatus(HttpStatus.BAD_REQUEST),
  );
});

test("oversized custom input is rejected", () => {
  const service = createBareService();

  assert.throws(
    () =>
      service.validateRequest(
        "sum-two-values",
        {
          language: "CPP",
          sourceCode: VALID_BODY.sourceCode,
          stdin: "x".repeat(20_001),
        },
        true,
      ),
    hasStatus(HttpStatus.BAD_REQUEST),
  );
});

test("invalid idempotency keys are rejected", async () => {
  const service = createBareService();

  await assert.rejects(
    service.submit(
      "sum-two-values",
      "user-1",
      VALID_BODY,
      "short",
    ),
    hasStatus(HttpStatus.BAD_REQUEST),
  );
});

// ---------------------------------------------------------
// Judge0 timeout/error handling
// ---------------------------------------------------------

test("an expired execution deadline returns HTTP 504", async () => {
  const service = createBareService();

  await assert.rejects(
    service.execute(
      "CPP",
      VALID_BODY.sourceCode,
      "",
      2000,
      128,
      Date.now() - 1,
    ),
    hasStatus(HttpStatus.GATEWAY_TIMEOUT),
  );
});

// ---------------------------------------------------------
// Submission idempotency
// ---------------------------------------------------------

test("same idempotency key replays the existing submission", async () => {
  const store = createSubmissionStore();

  const firstService = createMockService({ store }).service;

  const first = await firstService.submit(
    "sum-two-values",
    "user-1",
    VALID_BODY,
    VALID_IDEMPOTENCY_KEY,
  );

  // A new service instance simulates a retry after a process restart.
  const restartedService = createMockService({ store }).service;

  const second = await restartedService.submit(
    "sum-two-values",
    "user-1",
    VALID_BODY,
    VALID_IDEMPOTENCY_KEY,
  );

  assert.equal(second.submissionId, first.submissionId);
  assert.equal(second.idempotentReplay, true);
  assert.equal(store.createCount, 1);
});

test("reusing an idempotency key with different code returns HTTP 409", async () => {
  const store = createSubmissionStore();
  const service = createMockService({ store }).service;

  await service.submit(
    "sum-two-values",
    "user-1",
    VALID_BODY,
    VALID_IDEMPOTENCY_KEY,
  );

  await assert.rejects(
    service.submit(
      "sum-two-values",
      "user-1",
      {
        ...VALID_BODY,
        sourceCode: "int main() { return 1; }",
      },
      VALID_IDEMPOTENCY_KEY,
    ),
    hasStatus(HttpStatus.CONFLICT),
  );

  assert.equal(store.createCount, 1);
});

test("concurrent identical Submit requests create one submission", async () => {
  const store = createSubmissionStore();
  const service = createMockService({ store }).service;

  const [first, second] = await Promise.all([
    service.submit(
      "sum-two-values",
      "user-1",
      VALID_BODY,
      "day16-concurrent-01",
    ),
    service.submit(
      "sum-two-values",
      "user-1",
      VALID_BODY,
      "day16-concurrent-01",
    ),
  ]);

  assert.equal(first.submissionId, second.submissionId);
  assert.equal(store.createCount, 1);
});

test("submissions exceeding 50 test cases are rejected", async () => {
  const testCases = Array.from({ length: 51 }, (_, index) => ({
    input: String(index),
    expectedOutput: String(index),
  }));

  const { service, store } = createMockService({ testCases });

  await assert.rejects(
    service.submit(
      "sum-two-values",
      "user-1",
      VALID_BODY,
    ),
    hasStatus(HttpStatus.BAD_REQUEST),
  );

  assert.equal(store.createCount, 0);
});