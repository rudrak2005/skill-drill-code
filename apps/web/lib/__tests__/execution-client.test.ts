import { describe, expect, it, vi } from "vitest";
import {
  cancelExecution,
  formatExecutionPhaseLabel,
  parseExecutionApiError,
  startRunExecution,
  startSubmitExecution,
  streamExecutionUntilTerminal,
} from "../execution-client";

describe("AAEI Frontend Execution Client", () => {
  it("formats execution lifecycle phases clearly", () => {
    expect(formatExecutionPhaseLabel("QUEUED")).toBe("Queued");
    expect(formatExecutionPhaseLabel("ASSIGNED")).toBe("Assigned to worker");
    expect(formatExecutionPhaseLabel("COMPILING")).toBe("Compiling...");
    expect(formatExecutionPhaseLabel("TESTING")).toBe("Evaluating test cases...");
    expect(formatExecutionPhaseLabel("CANCELLED")).toBe("Cancelled");
  });

  it("extracts Retry-After and rate-limit / overload messages cleanly", () => {
    const res429 = new Response(
      JSON.stringify({ error: { message: "Rate limit exceeded." } }),
      { status: 429, headers: { "Retry-After": "12" } },
    );
    expect(
      parseExecutionApiError(res429, { error: { message: "Rate limit exceeded." } }),
    ).toBe("Rate limit exceeded.");

    const res503 = new Response(JSON.stringify({}), {
      status: 503,
      headers: { "Retry-After": "10" },
    });
    expect(parseExecutionApiError(res503, {})).toContain("in 10s");
  });

  it("enqueues run/submit, polls status when EventSource is absent, and supports cancel", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/executions/run")) {
        expect(init?.method).toBe("POST");
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              executionId: "exec-ui-1",
              jobId: "exec-ui-1",
              mode: "QUICK_RUN",
              language: "CPP",
              status: "QUEUED",
              phase: "QUEUED",
              statusUrl: "/api/v1/executions/exec-ui-1",
              eventsUrl: "/api/v1/executions/exec-ui-1/events",
              cancelUrl: "/api/v1/executions/exec-ui-1/cancel",
              idempotentReplay: false,
              createdAt: "2026-12-10T00:00:00.000Z",
            },
          }),
          { status: 202 },
        );
      }
      if (url.endsWith("/executions/submit")) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              executionId: "exec-ui-2",
              jobId: "exec-ui-2",
              mode: "SUBMISSION",
              language: "PYTHON",
              status: "QUEUED",
              phase: "QUEUED",
              statusUrl: "/api/v1/executions/exec-ui-2",
              eventsUrl: "/api/v1/executions/exec-ui-2/events",
              cancelUrl: "/api/v1/executions/exec-ui-2/cancel",
              idempotentReplay: false,
              createdAt: "2026-12-10T00:00:00.000Z",
            },
          }),
          { status: 202 },
        );
      }
      if (url.endsWith("/executions/exec-ui-1/cancel")) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              executionId: "exec-ui-1",
              previousPhase: "RUNNING",
              resultingPhase: "CANCELLED",
              status: "CANCELLED",
              reason: "USER_REQUESTED",
              effectiveImmediately: true,
              cancelledAt: "2026-12-10T00:00:02.000Z",
            },
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/executions/exec-ui-1")) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              executionId: "exec-ui-1",
              jobId: "exec-ui-1",
              mode: "QUICK_RUN",
              language: "CPP",
              status: "COMPLETED",
              phase: "COMPLETED",
              attempts: 1,
              maxAttempts: 2,
              result: {
                executionId: "exec-ui-1",
                mode: "QUICK_RUN",
                status: "COMPLETED",
                verdict: "ACCEPTED",
                shortVerdict: "AC",
                passedTests: 1,
                totalTests: 1,
                score: 100,
                maxScore: 100,
                executionTimeMs: 8,
                compileTimeMs: 42,
                memoryUsedKb: 1024,
                stdout: "42",
                stderr: "",
                compileOutput: "",
                testCases: [],
                completedAt: "2026-12-10T00:00:01.000Z",
              },
              errorMessage: null,
              createdAt: "2026-12-10T00:00:00.000Z",
              startedAt: "2026-12-10T00:00:00.100Z",
              completedAt: "2026-12-10T00:00:01.000Z",
              cancelledAt: null,
              eventsUrl: "/api/v1/executions/exec-ui-1/events",
              cancelUrl: "/api/v1/executions/exec-ui-1/cancel",
              idempotentReplay: false,
            },
          }),
          { status: 200 },
        );
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    const accepted = await startRunExecution(
      { language: "CPP", sourceCode: "int main(){}" },
      undefined,
      fetchMock as unknown as typeof fetch,
    );
    expect(accepted.executionId).toBe("exec-ui-1");

    const submitted = await startSubmitExecution(
      { problemSlug: "two-sum", language: "PYTHON", sourceCode: "print(1)" },
      "idem-key-1234",
      fetchMock as unknown as typeof fetch,
    );
    expect(submitted.executionId).toBe("exec-ui-2");

    const finalRes = await streamExecutionUntilTerminal("exec-ui-1", {
      fetchFn: fetchMock as unknown as typeof fetch,
      pollIntervalMs: 10,
    });
    expect(finalRes.result?.verdict).toBe("ACCEPTED");
    expect(finalRes.result?.stdout).toBe("42");

    const cancelled = await cancelExecution(
      "exec-ui-1",
      "USER_REQUESTED",
      fetchMock as unknown as typeof fetch,
    );
    expect(cancelled.status).toBe("CANCELLED");
  });
});
