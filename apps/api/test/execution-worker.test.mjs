import assert from "node:assert/strict";
import test from "node:test";
import { verifyInternalAuthSignature } from "@algoarenaai/execution-protocol/signing";

import { AaeiWorkerProcessor } from "../dist/modules/execution/aaei-worker.service.js";
import {
  RunnerCommunicationError,
  RunnerIpcClient,
} from "../dist/modules/execution/runner-ipc.client.js";
import { AAEI_QUEUE_NAMES } from "../dist/modules/execution/execution-queue.topology.js";

const SECRET = "shared-secret-value-at-least-32-chars-long";

test("RunnerIpcClient signs internal requests with HMAC-SHA256 and classifies auth/timeout errors", async () => {
  let capturedHeaders;
  let capturedBody;

  const client = new RunnerIpcClient({
    baseUrl: "http://127.0.0.1:9090",
    sharedSecret: SECRET,
    fetchFn: async (_url, init) => {
      capturedHeaders = init.headers;
      capturedBody = init.body;
      return new Response(
        JSON.stringify({
          protocolVersion: "aaei/v1",
          executionId: "exec-1",
          runnerId: "runner-1",
          status: "COMPLETED",
          verdict: "ACCEPTED",
          compile: { succeeded: true, durationMs: 25, output: "" },
          testResults: [],
          aggregate: {
            passedTests: 1,
            totalTests: 1,
            executionTimeMs: 4,
            peakMemoryKb: 1024,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    },
  });

  const res = await client.execute({
    protocolVersion: "aaei/v1",
    executionId: "exec-1",
    jobId: "exec-1",
    mode: "QUICK_RUN",
    language: "PYTHON",
    sourceCode: "print(1)",
    stdin: "",
    limits: {
      timeLimitMs: 2000,
      compileTimeoutMs: 10000,
      memoryLimitMb: 256,
      outputLimitBytes: 65536,
      maxProcesses: 32,
    },
    testCases: [],
    failFast: true,
  });

  assert.equal(res.verdict, "ACCEPTED");
  const sigVerify = verifyInternalAuthSignature({
    secret: SECRET,
    authorizationHeader: capturedHeaders.authorization,
    timestampHeader: capturedHeaders["x-aaei-timestamp"],
    signatureHeader: capturedHeaders["x-aaei-signature"],
    rawBody: capturedBody,
  });
  assert.deepEqual(sigVerify, { ok: true });

  const authFailClient = new RunnerIpcClient({
    baseUrl: "http://127.0.0.1:9090",
    sharedSecret: SECRET,
    fetchFn: async () => new Response("Unauthorized", { status: 401 }),
  });

  await assert.rejects(
    authFailClient.getHealth(),
    (err) =>
      err instanceof RunnerCommunicationError &&
      err.code === "RUNNER_AUTH_FAILED" &&
      err.retryable === false,
  );
});

test("AaeiWorkerProcessor executes jobs, publishes SSE phases, and releases user active set", async () => {
  const executions = new Map([
    [
      "exec-1",
      {
        id: "exec-1",
        userId: "user-1",
        problemId: "prob-1",
        problemVersionId: "ver-1",
        simulationProblemId: null,
        mode: "SUBMISSION",
        language: "CPP",
        status: "QUEUED",
        phase: "QUEUED",
        sourceCode: "int main(){}",
        stdin: "",
        attempts: 0,
        maxAttempts: 3,
        result: null,
      },
    ],
  ]);

  const publishedEvents = [];
  const sremCalls = [];
  const redisStore = new Map();

  const prisma = {
    execution: {
      async findUnique({ where }) {
        return executions.get(where.id) ?? null;
      },
      async update({ where, data }) {
        const cur = executions.get(where.id);
        executions.set(where.id, { ...cur, ...data });
        return executions.get(where.id);
      },
      async updateMany({ where, data }) {
        const cur = executions.get(where.id);
        if (!cur) return { count: 0 };
        if (where.status?.notIn?.includes(cur.status)) return { count: 0 };
        executions.set(where.id, { ...cur, ...data });
        return { count: 1 };
      },
    },
    problemVersion: {
      async findUnique() {
        return {
          timeLimitMs: 1500,
          memoryLimitMb: 128,
          testCases: [
            {
              id: "tc-1",
              sortOrder: 1,
              visibility: "HIDDEN",
              input: "secret-in",
              expectedOutput: "secret-out",
            },
          ],
        };
      },
    },
    simulationProblem: {
      async findUnique() {
        return null;
      },
    },
  };

  const redis = {
    async set(k, v) {
      redisStore.set(k, v);
      return "OK";
    },
    async get(k) {
      return redisStore.get(k) ?? null;
    },
    async del(k) {
      redisStore.delete(k);
      return 1;
    },
    async srem(k, m) {
      sremCalls.push([k, m]);
      return 1;
    },
    async publish(channel, payload) {
      publishedEvents.push({ channel, event: JSON.parse(payload) });
      return 1;
    },
  };

  const runnerClient = {
    async getHealth() {
      return {
        protocolVersion: "aaei/v1",
        runnerId: "runner-1",
        status: "ok",
        cgroupV2Enabled: true,
        namespacesEnabled: true,
        seccompEnabled: true,
        activeSandboxes: 0,
        maxConcurrentSandboxes: 4,
        languages: [
          { language: "CPP", compilerVersion: "g++ 13", available: true },
        ],
      };
    },
    async execute(req) {
      assert.equal(req.testCases.length, 1);
      assert.equal(req.limits.timeLimitMs, 1500);
      return {
        protocolVersion: "aaei/v1",
        executionId: req.executionId,
        runnerId: "runner-1",
        status: "COMPLETED",
        verdict: "ACCEPTED",
        compile: { succeeded: true, durationMs: 88, output: "" },
        testResults: [
          {
            id: "tc-1",
            sortOrder: 1,
            visibility: "HIDDEN",
            verdict: "ACCEPTED",
            executionTimeMs: 7,
            memoryUsedKb: 2048,
            exitCode: 0,
            signal: null,
            stdout: "secret-out",
            stderr: "",
          },
        ],
        aggregate: {
          passedTests: 1,
          totalTests: 1,
          executionTimeMs: 7,
          peakMemoryKb: 2048,
        },
      };
    },
    async cancel() {
      return {
        protocolVersion: "aaei/v1",
        executionId: "exec-1",
        found: true,
        terminated: true,
        killedProcesses: 1,
        cgroupDestroyed: true,
      };
    },
  };

  const dlqRecords = [];
  const worker = new AaeiWorkerProcessor({
    prisma,
    redis,
    runnerClient,
    deadLetter: {
      async sendToDeadLetter(p) {
        dlqRecords.push(p);
        return true;
      },
    },
    workerId: "worker-test-01",
    maxConcurrency: 4,
  });

  const hb = await worker.publishHeartbeat();
  assert.equal(hb.runnerStatus, "ok");
  assert.ok(redisStore.has("algoarenaai:worker:code-execution:heartbeat:worker-test-01"));

  const result = await worker.processJob({
    executionId: "exec-1",
    queueName: AAEI_QUEUE_NAMES.SUBMISSION,
    attemptsMade: 0,
  });

  assert.equal(result.verdict, "ACCEPTED");
  assert.equal(executions.get("exec-1").status, "COMPLETED");
  assert.equal("stdoutPreview" in result.testCases[0], false);
  assert.deepEqual(
    publishedEvents.map((e) => e.event.phase),
    ["ASSIGNED", "COMPILING", "COMPLETED"],
  );
  assert.deepEqual(sremCalls, [["aaei:user:active:user-1", "exec-1"]]);
  assert.equal(dlqRecords.length, 0);
});

test("AaeiWorkerProcessor respects cancellation and routes exhausted infra errors to DLQ", async () => {
  const executions = new Map([
    [
      "exec-cancel",
      {
        id: "exec-cancel",
        userId: "user-1",
        problemId: null,
        problemVersionId: null,
        simulationProblemId: null,
        mode: "QUICK_RUN",
        language: "PYTHON",
        status: "QUEUED",
        phase: "QUEUED",
        sourceCode: "print(1)",
        stdin: "",
        attempts: 0,
        maxAttempts: 2,
        result: null,
      },
    ],
    [
      "exec-dlq",
      {
        id: "exec-dlq",
        userId: "user-2",
        problemId: null,
        problemVersionId: null,
        simulationProblemId: null,
        mode: "QUICK_RUN",
        language: "PYTHON",
        status: "QUEUED",
        phase: "QUEUED",
        sourceCode: "print(1)",
        stdin: "",
        attempts: 1,
        maxAttempts: 2,
        result: null,
      },
    ],
  ]);

  const dlqRecords = [];
  const redisStore = new Map([
    ["aaei:cancel:exec-cancel", JSON.stringify({ reason: "USER_REQUESTED" })],
  ]);

  const worker = new AaeiWorkerProcessor({
    prisma: {
      execution: {
        async findUnique({ where }) {
          return executions.get(where.id) ?? null;
        },
        async update({ where, data }) {
          executions.set(where.id, { ...executions.get(where.id), ...data });
        },
        async updateMany({ where, data }) {
          const cur = executions.get(where.id);
          if (!cur || where.status?.notIn?.includes(cur.status)) {
            return { count: 0 };
          }
          executions.set(where.id, { ...cur, ...data });
          return { count: 1 };
        },
      },
      problemVersion: { async findUnique() { return null; } },
      simulationProblem: { async findUnique() { return null; } },
    },
    redis: {
      async set() { return "OK"; },
      async get(k) { return redisStore.get(k) ?? null; },
      async del() { return 1; },
      async srem() { return 1; },
      async publish() { return 1; },
    },
    runnerClient: {
      async execute() {
        throw new RunnerCommunicationError("Connection refused", {
          code: "RUNNER_UNREACHABLE",
          retryable: true,
        });
      },
      async getHealth() {
        throw new Error("offline");
      },
      async cancel() {
        return { terminated: true };
      },
    },
    deadLetter: {
      async sendToDeadLetter(p) {
        dlqRecords.push(p);
        return true;
      },
    },
  });

  const cancelledOut = await worker.processJob({
    executionId: "exec-cancel",
    queueName: AAEI_QUEUE_NAMES.QUICK_RUN,
    attemptsMade: 0,
  });
  assert.equal(cancelledOut.status, "CANCELLED");
  assert.equal(executions.get("exec-cancel").status, "CANCELLED");

  await assert.rejects(
    worker.processJob({
      executionId: "exec-dlq",
      queueName: AAEI_QUEUE_NAMES.QUICK_RUN,
      attemptsMade: 1,
    }),
    /Connection refused/,
  );

  assert.equal(executions.get("exec-dlq").status, "FAILED");
  assert.equal(dlqRecords.length, 1);
  assert.equal(dlqRecords[0].executionId, "exec-dlq");
});
