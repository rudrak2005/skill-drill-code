import assert from "node:assert/strict";
import test from "node:test";
import { Test } from "@nestjs/testing";

import {
  ContestLeaderboardRedisService,
  encodeCompositeScore,
} from "../dist/modules/contests/contest-leaderboard-redis.service.js";
import { ContestsController } from "../dist/modules/contests/contests.controller.js";
import { AaeiWorkerProcessor } from "../dist/modules/execution/aaei-worker.service.js";
import { DriverCodeInjectorService } from "../dist/modules/execution/driver-code-injector.service.js";
import { ExecutionApiModule } from "../dist/modules/execution/execution-api.module.js";
import { ExecutionApiService } from "../dist/modules/execution/execution-api.service.js";
import { EXECUTION_DISPATCH_PORT } from "../dist/modules/execution/execution-dispatch.port.js";
import { FallbackRunnerService } from "../dist/modules/execution/fallback-runner.service.js";
import { RunnerIpcClient } from "../dist/modules/execution/runner-ipc.client.js";
import {
  RUN_CACHE_TTL_SECONDS,
  RunResultCacheService,
} from "../dist/modules/execution/run-result-cache.service.js";
import { ProblemsModule } from "../dist/modules/problems/problems.module.js";

function createFakeRedis() {
  const kv = new Map();
  const zsets = new Map();
  const hashes = new Map();
  const setCalls = [];

  return {
    setCalls,
    async get(key) {
      return kv.get(key) ?? null;
    },
    async set(key, value, mode, ttlSeconds) {
      setCalls.push({ key, mode, ttlSeconds });
      kv.set(key, value);
      return "OK";
    },
    async zadd(key, score, member) {
      let map = zsets.get(key);
      if (!map) {
        map = new Map();
        zsets.set(key, map);
      }
      map.set(member, Number(score));
      return 1;
    },
    async zcard(key) {
      return zsets.get(key)?.size ?? 0;
    },
    async zrevrange(key, start, stop, withScores) {
      const map = zsets.get(key);
      if (!map) return [];
      const sorted = [...map.entries()].sort((a, b) => b[1] - a[1]);
      const sliced = sorted.slice(start, stop + 1);
      const out = [];
      for (const [member, score] of sliced) {
        out.push(member);
        if (withScores === "WITHSCORES") {
          out.push(String(score));
        }
      }
      return out;
    },
    async hget(key, field) {
      return hashes.get(key)?.get(field) ?? null;
    },
    async hset(key, field, value) {
      let h = hashes.get(key);
      if (!h) {
        h = new Map();
        hashes.set(key, h);
      }
      h.set(field, value);
      return 1;
    },
    async hmget(key, ...fields) {
      const h = hashes.get(key);
      return fields.map((f) => h?.get(f) ?? null);
    },
  };
}

test("RunResultCacheService caches QUICK_RUN for 300s and skips SUBMISSION / INTERNAL_ERROR", async () => {
  const fakeRedis = createFakeRedis();
  const cache = new RunResultCacheService(fakeRedis);

  const sampleResult = {
    executionId: "11111111-1111-4111-8111-111111111111",
    mode: "QUICK_RUN",
    status: "COMPLETED",
    verdict: "ACCEPTED",
    shortVerdict: "AC",
    passedTests: 1,
    totalTests: 1,
    executionTimeMs: 4,
    compileTimeMs: 0,
    memoryUsedKb: 2048,
    stdout: "42\n",
    stderr: "",
    compileOutput: "",
    testCases: [],
    completedAt: new Date().toISOString(),
  };

  const keyInput = {
    mode: "QUICK_RUN",
    language: "PYTHON",
    problemSlug: "two-sum",
    sourceCode: "print(42)",
    stdin: "",
  };

  await cache.setCachedRun(keyInput, sampleResult);
  assert.equal(fakeRedis.setCalls.length, 1);
  assert.equal(fakeRedis.setCalls[0].ttlSeconds, RUN_CACHE_TTL_SECONDS);

  const hit = await cache.getCachedRun(keyInput);
  assert.ok(hit);
  assert.equal(hit.result.stdout, "42\n");

  await cache.setCachedRun(
    { ...keyInput, mode: "SUBMISSION" },
    { ...sampleResult, mode: "SUBMISSION" },
  );
  assert.equal(fakeRedis.setCalls.length, 1);

  await cache.setCachedRun(
    { ...keyInput, sourceCode: "print(99)" },
    { ...sampleResult, verdict: "INTERNAL_ERROR" },
  );
  assert.equal(fakeRedis.setCalls.length, 1);
});

test("ExecutionApiService.run serves cached result immediately without DB or queue write", async () => {
  const fakeRedis = createFakeRedis();
  const cache = new RunResultCacheService(fakeRedis);

  await cache.setCachedRun(
    {
      mode: "QUICK_RUN",
      language: "PYTHON",
      problemSlug: null,
      sourceCode: "print('fast')",
      stdin: "1 2",
    },
    {
      executionId: "11111111-1111-4111-8111-111111111111",
      mode: "QUICK_RUN",
      status: "COMPLETED",
      verdict: "ACCEPTED",
      shortVerdict: "AC",
      passedTests: 1,
      totalTests: 1,
      executionTimeMs: 3,
      compileTimeMs: 0,
      memoryUsedKb: 1024,
      stdout: "fast\n",
      stderr: "",
      compileOutput: "",
      testCases: [],
      completedAt: new Date().toISOString(),
    },
  );

  let dbWriteCalled = false;
  let enqueueCalled = false;

  const service = new ExecutionApiService(
    {
      async enqueue() {
        enqueueCalled = true;
        return { queueName: "aaei-quick-run", jobId: "j1" };
      },
      async requestCancellation() {
        return { cancelled: true };
      },
      async subscribeExecutionEvents() {
        return { unsubscribe: async () => {} };
      },
      async getHealth() {
        return { redisReachable: true, runnerHealthy: true };
      },
    },
    undefined,
    cache,
  );

  service.prisma = {
    execution: {
      async findFirst() {
        return null;
      },
      async create() {
        dbWriteCalled = true;
        throw new Error("Should not hit DB on cache hit");
      },
    },
  };

  const userId = "22222222-2222-4222-8222-222222222222";
  const res = await service.run(userId, {
    mode: "QUICK_RUN",
    language: "PYTHON",
    sourceCode: "print('fast')",
    stdin: "1 2",
  });

  assert.equal(dbWriteCalled, false);
  assert.equal(enqueueCalled, false);
  assert.equal(res.status, "COMPLETED");
  assert.equal(res.cacheHit, true);
  assert.equal(res.result.stdout, "fast\n");

  const status = await service.getStatus(res.executionId, userId);
  assert.equal(status.status, "COMPLETED");
  assert.equal(status.result.stdout, "fast\n");
});

test("DriverCodeInjectorService injects hidden harness for snippets and preserves full mains", () => {
  const injector = new DriverCodeInjectorService();

  const pySnippet = injector.injectIfNeeded("PYTHON", "def solve(x):\n    return x + 1");
  assert.equal(pySnippet.injected, true);
  assert.match(pySnippet.sourceCode, /if __name__ == "__main__":/);

  const pyFull = injector.injectIfNeeded(
    "PYTHON",
    "import sys\nprint(sys.stdin.read())",
  );
  assert.equal(pyFull.injected, false);

  const cppSnippet = injector.injectIfNeeded(
    "CPP",
    "class Solution {\npublic:\n  int add(int a, int b) { return a + b; }\n};",
  );
  assert.equal(cppSnippet.injected, true);
  assert.match(cppSnippet.sourceCode, /int main\(\)/);

  const cppFull = injector.injectIfNeeded(
    "CPP20",
    "#include <bits/stdc++.h>\nint main() { return 0; }",
  );
  assert.equal(cppFull.injected, false);

  const javaSnippet = injector.injectIfNeeded(
    "JAVA",
    "class Solution { int solve(int x) { return x; } }",
  );
  assert.equal(javaSnippet.injected, true);
  assert.match(javaSnippet.sourceCode, /public class Main/);

  const jsSnippet = injector.injectIfNeeded(
    "JAVASCRIPT",
    "function twoSum(nums, target) { return [0, 1]; }",
  );
  assert.equal(jsSnippet.injected, true);
  assert.match(jsSnippet.sourceCode, /fs\.readFileSync\(0/);
});

test("ContestLeaderboardRedisService ranks via ICPC/LeetCode points + 5-min wrong-attempt penalty", async () => {
  const fakeRedis = createFakeRedis();
  const lb = new ContestLeaderboardRedisService(fakeRedis);
  const contestStart = new Date("2026-12-11T10:00:00Z");

  // User A solves 1 problem in 10 mins after 2 wrong attempts => 100 pts, penalty = 10 + 2*5 = 20m
  await lb.recordContestAttempt({
    contestSlug: "weekly-101",
    userId: "user-a",
    problemSlug: "p1",
    verdict: "WRONG_ANSWER",
    points: 100,
    contestStartAt: contestStart,
    submittedAt: new Date("2026-12-11T10:04:00Z"),
  });
  await lb.recordContestAttempt({
    contestSlug: "weekly-101",
    userId: "user-a",
    problemSlug: "p1",
    verdict: "TIME_LIMIT_EXCEEDED",
    points: 100,
    contestStartAt: contestStart,
    submittedAt: new Date("2026-12-11T10:07:00Z"),
  });
  await lb.recordContestAttempt({
    contestSlug: "weekly-101",
    userId: "user-a",
    problemSlug: "p1",
    verdict: "ACCEPTED",
    points: 100,
    contestStartAt: contestStart,
    submittedAt: new Date("2026-12-11T10:10:00Z"),
  });

  // User B solves 1 problem cleanly in 15 mins => 100 pts, penalty = 15m (beats User A!)
  await lb.recordContestAttempt({
    contestSlug: "weekly-101",
    userId: "user-b",
    problemSlug: "p1",
    verdict: "ACCEPTED",
    points: 100,
    contestStartAt: contestStart,
    submittedAt: new Date("2026-12-11T10:15:00Z"),
  });

  const board = await lb.getLiveLeaderboard("weekly-101", 50);
  assert.equal(board.source, "redis");
  assert.equal(board.totalParticipants, 2);
  assert.equal(board.entries[0].userId, "user-b");
  assert.equal(board.entries[0].rank, 1);
  assert.equal(board.entries[0].penaltyMinutes, 15);
  assert.equal(board.entries[1].userId, "user-a");
  assert.equal(board.entries[1].rank, 2);
  assert.equal(board.entries[1].penaltyMinutes, 20);
  assert.ok(
    encodeCompositeScore(100, 15) > encodeCompositeScore(100, 20),
  );
});

test("ExecutionApiModule and ProblemsModule compile cleanly with NestJS DI", async () => {
  const execMod = await Test.createTestingModule({
    imports: [ExecutionApiModule],
  })
    .overrideProvider(EXECUTION_DISPATCH_PORT)
    .useValue({
      enqueue: async () => ({ queueName: "aaei-quick-run", jobId: "x" }),
      requestCancellation: async () => ({ cancelled: true }),
      subscribeExecutionEvents: async () => ({ unsubscribe: async () => {} }),
      getHealth: async () => ({ redisReachable: true, runnerHealthy: true }),
    })
    .compile();

  assert.ok(execMod.get(RunResultCacheService));
  assert.ok(execMod.get(DriverCodeInjectorService));
  await execMod.close();

  const probMod = await Test.createTestingModule({
    imports: [ProblemsModule],
  }).compile();

  assert.ok(probMod.get(ContestLeaderboardRedisService));
  assert.ok(probMod.get(ContestsController));
  await probMod.close();
});

test("RunnerIpcClient falls back to FallbackRunnerService when remote runner is unreachable and executes real code fast", async () => {
  const fallback = new FallbackRunnerService();
  const ipcClient = new RunnerIpcClient({
    baseUrl: "http://127.0.0.1:1",
    sharedSecret: "test-secret",
    fallbackExecutor: fallback,
    fetchFn: async () => {
      throw new Error("ECONNREFUSED");
    },
  });

  const health = await ipcClient.getHealth();
  assert.equal(health.status, "ok");
  assert.equal(health.runnerId, "local-fallback");

  const jsRes = await ipcClient.execute({
    protocolVersion: "aaei.v1",
    executionId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    jobId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    mode: "QUICK_RUN",
    language: "JAVASCRIPT",
    sourceCode:
      "const fs = require('fs'); console.log(Number(fs.readFileSync(0,'utf8').trim()) * 2);",
    stdin: "21",
    limits: {
      timeLimitMs: 2000,
      compileTimeoutMs: 10000,
      memoryLimitMb: 256,
      outputLimitBytes: 65536,
      maxProcesses: 16,
    },
    testCases: [],
    failFast: true,
  });

  assert.equal(jsRes.status, "COMPLETED");
  assert.equal(jsRes.verdict, "ACCEPTED");
  assert.equal(jsRes.testResults[0].stdout.trim(), "42");

  const submitRes = await ipcClient.execute({
    protocolVersion: "aaei.v1",
    executionId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    jobId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    mode: "SUBMISSION",
    language: "JAVASCRIPT",
    sourceCode:
      "const fs = require('fs'); const x = Number(fs.readFileSync(0,'utf8').trim()); console.log(x + 1);",
    limits: {
      timeLimitMs: 2000,
      compileTimeoutMs: 10000,
      memoryLimitMb: 256,
      outputLimitBytes: 65536,
      maxProcesses: 16,
    },
    testCases: [
      {
        id: "t1",
        sortOrder: 1,
        visibility: "SAMPLE",
        input: "4",
        expectedOutput: "5",
        comparator: "WHITESPACE_NORMALIZED",
      },
      {
        id: "t2",
        sortOrder: 2,
        visibility: "HIDDEN",
        input: "9",
        expectedOutput: "10",
        comparator: "WHITESPACE_NORMALIZED",
      },
    ],
    failFast: true,
  });

  assert.equal(submitRes.status, "COMPLETED");
  assert.equal(submitRes.verdict, "ACCEPTED");
  assert.equal(submitRes.aggregate.passedTests, 2);
  assert.equal(submitRes.aggregate.totalTests, 2);
});

test("FallbackRunnerService compiles and executes C++ bits/stdc++.h removeElement with PCH without timeout", async () => {
  const { spawnSync } = await import("node:child_process");
  const probe = spawnSync("g++", ["--version"], { windowsHide: true });
  if (probe.error || probe.status !== 0) {
    return;
  }

  const fallback = new FallbackRunnerService();
  const cppSource = `#include <bits/stdc++.h>
using namespace std;

int removeElement(vector<long long>& nums, long long val) {
    int write = 0;
    for (int read = 0; read < (int)nums.size(); ++read) {
        if (nums[read] != val) {
            nums[write++] = nums[read];
        }
    }
    return write;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    string line, fullInput;
    while (getline(cin, line)) {
        fullInput += line + " ";
    }

    size_t lbracket = fullInput.find('[');
    size_t rbracket = fullInput.find(']');
    if (lbracket == string::npos || rbracket == string::npos) return 0;

    vector<long long> nums;
    string arrayPart = fullInput.substr(lbracket + 1, rbracket - lbracket - 1);
    stringstream ss(arrayPart);
    string token;
    while (getline(ss, token, ',')) {
        if (!token.empty()) {
            nums.push_back(stoll(token));
        }
    }

    size_t valPos = fullInput.find("val", rbracket);
    size_t eqPos = fullInput.find('=', valPos);
    long long val = stoll(fullInput.substr(eqPos + 1));

    int k = removeElement(nums, val);
    cout << k << ", nums = [";
    for (int i = 0; i < k; ++i) {
        cout << nums[i] << (i + 1 < k ? "," : "");
    }
    cout << "]\\n";
    return 0;
}`;

  const res = await fallback.execute({
    protocolVersion: "aaei/v1",
    executionId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    jobId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    mode: "QUICK_RUN",
    language: "CPP",
    sourceCode: cppSource,
    stdin: "nums = [2,7,8,20,14,14], val = 14",
    limits: {
      timeLimitMs: 2000,
      compileTimeoutMs: 10000,
      memoryLimitMb: 256,
      outputLimitBytes: 65536,
      maxProcesses: 16,
    },
    testCases: [],
    failFast: true,
  });

  assert.equal(res.status, "COMPLETED");
  assert.equal(res.verdict, "ACCEPTED", res.compile.output || res.testResults?.[0]?.stderr);
  assert.equal(res.testResults[0].stdout.trim(), "4, nums = [2,7,8,20]");
});

test("AaeiWorkerProcessor passes custom stdin (testCases=[]) on QUICK_RUN even when problemVersion has DB testCases", async () => {
  let capturedRequest = null;

  const execRecord = {
    id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    userId: "11111111-1111-4111-8111-111111111111",
    problemId: "22222222-2222-4222-8222-222222222222",
    problemVersionId: "33333333-3333-4333-8333-333333333333",
    simulationProblemId: null,
    problemSlug: "lc-0027-gate-log-purge",
    contestSlug: null,
    mode: "QUICK_RUN",
    language: "JAVASCRIPT",
    status: "QUEUED",
    phase: "QUEUED",
    sourceCode: "const fs = require('fs'); console.log(fs.readFileSync(0,'utf8').trim());",
    stdin: "nums = [2,7,8,20,14,14], val = 14",
    attempts: 0,
    maxAttempts: 2,
    result: null,
  };

  const processor = new AaeiWorkerProcessor({
    prisma: {
      execution: {
        async findUnique() {
          return execRecord;
        },
        async update() {
          return execRecord;
        },
        async updateMany() {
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
                id: "tc1",
                sortOrder: 0,
                visibility: "HIDDEN",
                input: "6 14\n2 7 8 20 14 14",
                expectedOutput: "4",
              },
            ],
          };
        },
      },
    },
    redis: {
      async set() {},
      async get() { return null; },
      async del() {},
      async srem() {},
      async publish() {},
    },
    runnerClient: {
      async execute(req) {
        capturedRequest = req;
        return {
          protocolVersion: "aaei/v1",
          executionId: req.executionId,
          runnerId: "mock-runner",
          status: "COMPLETED",
          verdict: "ACCEPTED",
          compile: { succeeded: true, durationMs: 0, output: "" },
          testResults: [
            {
              id: "run-stdin",
              sortOrder: 1,
              visibility: "SAMPLE",
              verdict: "ACCEPTED",
              executionTimeMs: 5,
              memoryUsedKb: 1024,
              exitCode: 0,
              signal: null,
              stdout: req.stdin ?? "",
              stderr: "",
            },
          ],
          aggregate: { passedTests: 1, totalTests: 1, executionTimeMs: 5, peakMemoryKb: 1024 },
        };
      },
      async getHealth() {
        return { status: "ok", languages: [] };
      },
      async cancel() {
        return { cancelled: true };
      },
    },
    deadLetter: {
      async sendToDeadLetter() {
        return true;
      },
    },
  });

  const out = await processor.processJob({
    executionId: execRecord.id,
    queueName: "aaei-quick-run",
    attemptsMade: 0,
  });

  assert.ok(capturedRequest);
  assert.equal(capturedRequest.testCases.length, 0);
  assert.equal(capturedRequest.stdin, "nums = [2,7,8,20,14,14], val = 14");
  assert.equal(out.verdict, "ACCEPTED");
  assert.equal(out.stdout, "nums = [2,7,8,20,14,14], val = 14");
});
