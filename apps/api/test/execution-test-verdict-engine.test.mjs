import assert from "node:assert/strict";
import test from "node:test";

import { TestCaseEngineService } from "../dist/modules/execution/test-case-engine.service.js";
import { VerdictEngineService } from "../dist/modules/execution/verdict-engine.service.js";
import { AaeiWorkerProcessor } from "../dist/modules/execution/aaei-worker.service.js";
import { AAEI_QUEUE_NAMES } from "../dist/modules/execution/execution-queue.topology.js";

test("TestCaseEngineService normalizes LeetCode-style stdin and evaluates comparators accurately", () => {
  const engine = new TestCaseEngineService();

  const normalized = engine.normalizeCompetitiveStdin(
    "nums = [2, 7, 11, 15], target = 9",
  );
  assert.equal(normalized, "4 9\n2 7 11 15\n");

  // Raw stdin passes through untouched
  assert.equal(engine.normalizeCompetitiveStdin("3\n1 2 3\n"), "3\n1 2 3\n");

  // Comparators
  assert.equal(engine.compareOutputs("1 2\r\n", "1 2\n", "EXACT"), true);
  assert.equal(engine.compareOutputs("1  2\n", "1 2\n", "EXACT"), false);
  assert.equal(
    engine.compareOutputs("  1   2 \n 3 ", "1 2 3", "WHITESPACE_NORMALIZED"),
    true,
  );
  assert.equal(
    engine.compareOutputs("3.1415926", "3.1415929", "FLOAT_TOLERANCE", 1e-6),
    true,
  );
  assert.equal(
    engine.compareOutputs("3.14", "3.15", "FLOAT_TOLERANCE", 1e-6),
    false,
  );
});

test("VerdictEngineService aggregates verdicts, computes partial vs all-or-nothing scores, and strips hidden outputs", () => {
  const verdictEngine = new VerdictEngineService();

  const runnerResponse = {
    protocolVersion: "aaei/v1",
    executionId: "exec-900",
    runnerId: "runner-1",
    status: "COMPLETED",
    verdict: "WRONG_ANSWER",
    compile: { succeeded: true, durationMs: 75, output: "" },
    testResults: [
      {
        id: "tc-1",
        sortOrder: 1,
        visibility: "SAMPLE",
        verdict: "ACCEPTED",
        executionTimeMs: 4,
        memoryUsedKb: 1024,
        exitCode: 0,
        signal: null,
        stdout: "5",
        stderr: "",
      },
      {
        id: "tc-2",
        sortOrder: 2,
        visibility: "HIDDEN",
        verdict: "WRONG_ANSWER",
        executionTimeMs: 6,
        memoryUsedKb: 2048,
        exitCode: 0,
        signal: null,
        stdout: "HIDDEN_ACTUAL_SECRET",
        stderr: "",
      },
    ],
    aggregate: {
      passedTests: 1,
      totalTests: 2,
      executionTimeMs: 10,
      peakMemoryKb: 2048,
    },
  };

  const strictResult = verdictEngine.buildNormalizedResult(
    "exec-900",
    "SUBMISSION",
    runnerResponse,
    { partialScoring: false },
  );
  assert.equal(strictResult.verdict, "WRONG_ANSWER");
  assert.equal(strictResult.shortVerdict, "WA");
  assert.equal(strictResult.score, 0);
  assert.equal(strictResult.passedTests, 1);
  assert.equal(strictResult.totalTests, 2);
  assert.equal(strictResult.testCases[0].stdoutPreview, "5");
  assert.equal("stdoutPreview" in strictResult.testCases[1], false);

  const partialResult = verdictEngine.buildNormalizedResult(
    "exec-900",
    "SIMULATION_SUBMISSION",
    runnerResponse,
    { partialScoring: true },
  );
  assert.equal(partialResult.score, 50);
  assert.equal(partialResult.maxScore, 100);
});

test("AaeiWorkerProcessor persists ProblemSubmission idempotently on SUBMISSION completion", async () => {
  const createdSubmissions = [];
  const executions = new Map([
    [
      "exec-sub-99",
      {
        id: "exec-sub-99",
        userId: "user-1",
        problemId: "prob-1",
        problemVersionId: "ver-1",
        simulationProblemId: null,
        mode: "SUBMISSION",
        language: "PYTHON",
        status: "QUEUED",
        phase: "QUEUED",
        sourceCode: "print(int(input()) + 1)",
        stdin: "",
        attempts: 0,
        maxAttempts: 3,
        result: null,
      },
    ],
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
          if (!cur) return { count: 0 };
          executions.set(where.id, { ...cur, ...data });
          return { count: 1 };
        },
      },
      problemVersion: {
        async findUnique() {
          return {
            timeLimitMs: 2000,
            memoryLimitMb: 256,
            testCases: [
              {
                id: "tc-1",
                sortOrder: 1,
                visibility: "SAMPLE",
                input: "4",
                expectedOutput: "5",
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
      problemSubmission: {
        async findUnique() {
          return null;
        },
        async create({ data }) {
          const row = { id: "sub-created-01", ...data };
          createdSubmissions.push(row);
          return row;
        },
      },
    },
    redis: {
      async set() { return "OK"; },
      async get() { return null; },
      async del() { return 1; },
      async srem() { return 1; },
      async publish() { return 1; },
    },
    runnerClient: {
      async execute(req) {
        return {
          protocolVersion: "aaei/v1",
          executionId: req.executionId,
          runnerId: "runner-1",
          status: "COMPLETED",
          verdict: "ACCEPTED",
          compile: { succeeded: true, durationMs: 0, output: "" },
          testResults: [
            {
              id: "tc-1",
              sortOrder: 1,
              visibility: "SAMPLE",
              verdict: "ACCEPTED",
              executionTimeMs: 12,
              memoryUsedKb: 4096,
              exitCode: 0,
              signal: null,
              stdout: "5",
              stderr: "",
            },
          ],
          aggregate: {
            passedTests: 1,
            totalTests: 1,
            executionTimeMs: 12,
            peakMemoryKb: 4096,
          },
        };
      },
      async getHealth() {
        return { status: "ok", languages: [] };
      },
      async cancel() {
        return { terminated: true };
      },
    },
    deadLetter: {
      async sendToDeadLetter() { return true; },
    },
  });

  const out = await worker.processJob({
    executionId: "exec-sub-99",
    queueName: AAEI_QUEUE_NAMES.SUBMISSION,
    attemptsMade: 0,
  });

  assert.equal(out.verdict, "ACCEPTED");
  assert.equal(out.submissionId, "sub-created-01");
  assert.equal(createdSubmissions.length, 1);
  assert.equal(createdSubmissions[0].idempotencyKey, "aaei-exec-exec-sub-99");
  assert.equal(executions.get("exec-sub-99").submissionId, "sub-created-01");
});
