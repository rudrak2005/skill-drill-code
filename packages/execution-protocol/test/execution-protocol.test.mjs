import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  EXECUTION_PROTOCOL_VERSION,
  MAX_SOURCE_CODE_CHARS,
  MAX_STDIN_CHARS,
  SERVER_LIMIT_BOUNDS,
  aggregateVerdictFromOutcomes,
  assertValidPhaseTransition,
  canCancelPhase,
  canTransitionPhase,
  createProtocolError,
  formatSseFrame,
  fromVerdictShortCode,
  getExecutionEventsChannel,
  isNewerEventSequence,
  isRetryableFailureCategory,
  isTerminalDurableStatus,
  isTerminalPhase,
  isUserCodeVerdict,
  mapPhaseToDurableStatus,
  normalizeResourceLimits,
  parseSseFrame,
  sanitizeCompileOutput,
  sanitizePublicTestCaseSummary,
  selectWorstVerdict,
  toVerdictShortCode,
  validateCancellationRequest,
  validateIdempotencyKey,
  validateRunExecutionRequest,
  validateRunnerExecuteRequest,
  validateRunnerExecuteResponse,
  validateSubmitExecutionRequest,
} from "../dist/index.js";

import {
  buildInternalAuthHeaders,
  verifyInternalAuthSignature,
} from "../dist/signing.js";

const testDir = dirname(fileURLToPath(import.meta.url));
const parityFixtures = JSON.parse(
  readFileSync(resolve(testDir, "../fixtures/protocol-parity.json"), "utf8"),
);

test("Execution state machine enforces valid transitions and terminal immutability", () => {
  assert.equal(canTransitionPhase("QUEUED", "ASSIGNED"), true);
  assert.equal(canTransitionPhase("ASSIGNED", "COMPILING"), true);
  assert.equal(canTransitionPhase("COMPILING", "TESTING"), true);
  assert.equal(canTransitionPhase("TESTING", "COMPLETED"), true);

  assert.equal(canTransitionPhase("QUEUED", "COMPLETED"), false);
  assert.equal(canTransitionPhase("COMPLETED", "RUNNING"), false);
  assert.equal(canTransitionPhase("FAILED", "QUEUED"), false);
  assert.equal(canTransitionPhase("CANCELLED", "COMPLETED"), false);

  assert.throws(
    () => assertValidPhaseTransition("COMPLETED", "TESTING"),
    /Invalid execution phase transition/,
  );

  assert.equal(isTerminalPhase("COMPLETED"), true);
  assert.equal(isTerminalPhase("FAILED"), true);
  assert.equal(isTerminalPhase("CANCELLED"), true);
  assert.equal(isTerminalPhase("COMPILING"), false);

  assert.equal(isTerminalDurableStatus("CANCELLED"), true);
  assert.equal(isTerminalDurableStatus("PROCESSING"), false);

  assert.equal(mapPhaseToDurableStatus("QUEUED"), "QUEUED");
  assert.equal(mapPhaseToDurableStatus("ASSIGNED"), "PROCESSING");
  assert.equal(mapPhaseToDurableStatus("COMPILING"), "PROCESSING");
  assert.equal(mapPhaseToDurableStatus("RUNNING"), "PROCESSING");
  assert.equal(mapPhaseToDurableStatus("TESTING"), "PROCESSING");
  assert.equal(mapPhaseToDurableStatus("COMPLETED"), "COMPLETED");
  assert.equal(mapPhaseToDurableStatus("FAILED"), "FAILED");
  assert.equal(mapPhaseToDurableStatus("CANCELLED"), "CANCELLED");
});

test("Verdicts, short codes, and error categories separate infra failures from user outcomes", () => {
  assert.equal(toVerdictShortCode("ACCEPTED"), "AC");
  assert.equal(fromVerdictShortCode("TLE"), "TIME_LIMIT_EXCEEDED");
  assert.equal(isUserCodeVerdict("WRONG_ANSWER"), true);
  assert.equal(isUserCodeVerdict("INTERNAL_ERROR"), false);

  assert.equal(
    selectWorstVerdict(["ACCEPTED", "WRONG_ANSWER", "TIME_LIMIT_EXCEEDED"]),
    "TIME_LIMIT_EXCEEDED",
  );
  assert.equal(
    selectWorstVerdict(["WRONG_ANSWER", "INTERNAL_ERROR"]),
    "INTERNAL_ERROR",
  );

  const agg = aggregateVerdictFromOutcomes([
    { verdict: "ACCEPTED" },
    { verdict: "ACCEPTED" },
    { verdict: "WRONG_ANSWER" },
  ]);
  assert.deepEqual(agg, {
    verdict: "WRONG_ANSWER",
    shortVerdict: "WA",
    passedTests: 2,
    totalTests: 3,
  });

  assert.equal(isRetryableFailureCategory("SANDBOX_INFRA_ERROR"), true);
  assert.equal(isRetryableFailureCategory("RUNNER_COMMUNICATION_ERROR"), true);
  assert.equal(isRetryableFailureCategory("TIMEOUT_INFRA_ERROR"), true);
  assert.equal(isRetryableFailureCategory("USER_CODE_VERDICT"), false);
  assert.equal(isRetryableFailureCategory("VALIDATION_ERROR"), false);

  const err = createProtocolError(
    "SANDBOX_INFRA_ERROR",
    "SANDBOX_BOOT_FAILED",
    "Failed to initialize cgroup",
  );
  assert.equal(err.retryable, true);
});

test("Request validation enforces bounds, modes, slugs, and idempotency keys", () => {
  const validRun = validateRunExecutionRequest({
    problemSlug: "Two-Sum",
    language: "CPP",
    sourceCode: "int main() { return 0; }",
    stdin: "1 2\n",
  });
  assert.equal(validRun.ok, true);
  if (validRun.ok) {
    assert.equal(validRun.value.problemSlug, "two-sum");
    assert.equal(validRun.value.mode, "QUICK_RUN");
  }

  const badRunMode = validateRunExecutionRequest({
    mode: "SUBMISSION",
    language: "PYTHON",
    sourceCode: "print(1)",
  });
  assert.equal(badRunMode.ok, false);

  const oversizedCode = validateRunExecutionRequest({
    language: "PYTHON",
    sourceCode: "x".repeat(MAX_SOURCE_CODE_CHARS + 1),
  });
  assert.equal(oversizedCode.ok, false);
  if (!oversizedCode.ok) {
    assert.equal(oversizedCode.error.code, "PAYLOAD_TOO_LARGE");
  }

  const oversizedStdin = validateRunExecutionRequest({
    language: "PYTHON",
    sourceCode: "print(1)",
    stdin: "a".repeat(MAX_STDIN_CHARS + 1),
  });
  assert.equal(oversizedStdin.ok, false);

  const validSubmit = validateSubmitExecutionRequest({
    problemSlug: "gate-log-purge",
    mode: "CONTEST_SUBMISSION",
    contestSlug: "weekly-1",
    language: "JAVA",
    sourceCode: "class Main {}",
  });
  assert.equal(validSubmit.ok, true);

  const contestMissingSlug = validateSubmitExecutionRequest({
    problemSlug: "gate-log-purge",
    mode: "CONTEST_SUBMISSION",
    language: "JAVA",
    sourceCode: "class Main {}",
  });
  assert.equal(contestMissingSlug.ok, false);

  assert.equal(validateIdempotencyKey("key-12345678").ok, true);
  assert.equal(validateIdempotencyKey("short").ok, false);
  assert.equal(validateIdempotencyKey("bad key with spaces").ok, false);
});

test("Server limit normalization clamps untrusted overrides", () => {
  const clamped = normalizeResourceLimits({
    timeLimitMs: 999_999,
    compileTimeoutMs: 100,
    memoryLimitMb: 65_536,
    outputLimitBytes: 10,
    maxProcesses: 999,
  });

  assert.deepEqual(clamped, {
    timeLimitMs: SERVER_LIMIT_BOUNDS.timeLimitMs.max,
    compileTimeoutMs: SERVER_LIMIT_BOUNDS.compileTimeoutMs.min,
    memoryLimitMb: SERVER_LIMIT_BOUNDS.memoryLimitMb.max,
    outputLimitBytes: SERVER_LIMIT_BOUNDS.outputLimitBytes.min,
    maxProcesses: SERVER_LIMIT_BOUNDS.maxProcesses.max,
  });
});

test("Hidden test case sanitizer never exposes hidden outputs", () => {
  const sample = sanitizePublicTestCaseSummary({
    index: 1,
    visibility: "SAMPLE",
    verdict: "WRONG_ANSWER",
    executionTimeMs: 4.8,
    memoryUsedKb: 2048.4,
    stdout: "42",
    expectedOutput: "43",
  });
  assert.equal(sample.stdoutPreview, "42");
  assert.equal(sample.expectedPreview, "43");
  assert.equal(sample.shortVerdict, "WA");
  assert.equal(sample.executionTimeMs, 5);

  const hidden = sanitizePublicTestCaseSummary({
    index: 2,
    visibility: "HIDDEN",
    verdict: "WRONG_ANSWER",
    executionTimeMs: 12,
    memoryUsedKb: 4096,
    stdout: "SECRET_OUTPUT",
    expectedOutput: "SECRET_EXPECTED",
  });
  assert.equal("stdoutPreview" in hidden, false);
  assert.equal("expectedPreview" in hidden, false);

  const hugeCompile = sanitizeCompileOutput("e".repeat(20_000));
  assert.equal(hugeCompile.endsWith("[truncated]"), true);
});

test("Cancellation protocol rejects terminal phases and validates reasons", () => {
  assert.equal(canCancelPhase("QUEUED"), true);
  assert.equal(canCancelPhase("RUNNING"), true);
  assert.equal(canCancelPhase("COMPLETED"), false);

  const ok = validateCancellationRequest(
    { reason: "USER_REQUESTED" },
    "RUNNING",
  );
  assert.equal(ok.ok, true);

  const rejected = validateCancellationRequest(
    { reason: "USER_REQUESTED" },
    "COMPLETED",
  );
  assert.equal(rejected.ok, false);
  if (!rejected.ok) {
    assert.equal(rejected.error.code, "EXECUTION_NOT_CANCELLABLE");
  }
});

test("SSE event framing, parsing, and sequence ordering work cleanly", () => {
  const event = parityFixtures.executionStatusEvent;
  assert.equal(
    getExecutionEventsChannel(event.executionId),
    `aaei:events:${event.executionId}`,
  );

  const frame = formatSseFrame(event);
  const parsed = parseSseFrame(frame);
  assert.equal(parsed.id, event.eventId);
  assert.equal(parsed.event, "testing");
  assert.deepEqual(parsed.data, event);

  assert.equal(isNewerEventSequence(2, 3), true);
  assert.equal(isNewerEventSequence(3, 3), false);
  assert.equal(isNewerEventSequence(3, 2), false);
});

test("Worker IPC protocol validates parity fixtures and rejects malformed payloads", () => {
  const reqCheck = validateRunnerExecuteRequest(
    parityFixtures.runnerExecuteRequest,
  );
  assert.equal(reqCheck.ok, true);
  if (reqCheck.ok) {
    assert.equal(reqCheck.value.protocolVersion, EXECUTION_PROTOCOL_VERSION);
    assert.equal(reqCheck.value.testCases.length, 2);
  }

  const resCheck = validateRunnerExecuteResponse(
    parityFixtures.runnerExecuteResponse,
  );
  assert.equal(resCheck.ok, true);

  const badVer = validateRunnerExecuteRequest({
    ...parityFixtures.runnerExecuteRequest,
    protocolVersion: "invalid/v0",
  });
  assert.equal(badVer.ok, false);
});

test("Internal worker-runner HMAC signing verifies valid requests and blocks tampering/replay", () => {
  const secret = "test-shared-secret-value-at-least-32-chars";
  const body = JSON.stringify(parityFixtures.runnerExecuteRequest);
  const nowMs = 1_765_368_000_000;

  const headers = buildInternalAuthHeaders(secret, body, nowMs);
  const valid = verifyInternalAuthSignature({
    secret,
    authorizationHeader: headers.authorization,
    timestampHeader: headers["x-aaei-timestamp"],
    signatureHeader: headers["x-aaei-signature"],
    rawBody: body,
    nowMs: nowMs + 5_000,
  });
  assert.deepEqual(valid, { ok: true });

  const tamperedBody = verifyInternalAuthSignature({
    secret,
    authorizationHeader: headers.authorization,
    timestampHeader: headers["x-aaei-timestamp"],
    signatureHeader: headers["x-aaei-signature"],
    rawBody: `${body} `,
    nowMs: nowMs + 5_000,
  });
  assert.equal(tamperedBody.ok, false);

  const expiredReplay = verifyInternalAuthSignature({
    secret,
    authorizationHeader: headers.authorization,
    timestampHeader: headers["x-aaei-timestamp"],
    signatureHeader: headers["x-aaei-signature"],
    rawBody: body,
    nowMs: nowMs + 120_000,
  });
  assert.equal(expiredReplay.ok, false);
});
