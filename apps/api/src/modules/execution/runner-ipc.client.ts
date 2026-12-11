import {
  buildInternalAuthHeaders,
} from "@algoarenaai/execution-protocol/signing";
import {
  EXECUTION_PROTOCOL_VERSION,
  validateRunnerExecuteResponse,
  type CancellationReason,
  type RunnerCancelRequest,
  type RunnerCancelResponse,
  type RunnerExecuteRequest,
  type RunnerExecuteResponse,
  type RunnerHealthResponse,
} from "@algoarenaai/execution-protocol";

export class RunnerCommunicationError extends Error {
  readonly category: "RUNNER_COMMUNICATION_ERROR" | "TIMEOUT_INFRA_ERROR";
  readonly code: "RUNNER_UNREACHABLE" | "RUNNER_TIMEOUT" | "RUNNER_AUTH_FAILED" | "INTERNAL_ERROR";
  readonly retryable: boolean;

  constructor(
    message: string,
    options: {
      category?: "RUNNER_COMMUNICATION_ERROR" | "TIMEOUT_INFRA_ERROR";
      code?: "RUNNER_UNREACHABLE" | "RUNNER_TIMEOUT" | "RUNNER_AUTH_FAILED" | "INTERNAL_ERROR";
      retryable?: boolean;
    } = {},
  ) {
    super(message);
    this.name = "RunnerCommunicationError";
    this.category = options.category ?? "RUNNER_COMMUNICATION_ERROR";
    this.code = options.code ?? "RUNNER_UNREACHABLE";
    this.retryable = options.retryable ?? true;
  }
}

export interface RunnerFallbackExecutor {
  execute(request: RunnerExecuteRequest): Promise<RunnerExecuteResponse>;
}

export interface RunnerIpcClientConfig {
  baseUrl: string;
  sharedSecret: string;
  requestTimeoutMs?: number;
  fetchFn?: typeof fetch;
  fallbackExecutor?: RunnerFallbackExecutor;
}

export class RunnerIpcClient {
  private readonly baseUrl: string;
  private readonly sharedSecret: string;
  private readonly requestTimeoutMs: number;
  private readonly fetchFn: typeof fetch;
  private readonly fallbackExecutor?: RunnerFallbackExecutor;
  private runnerDownUntilMs = 0;

  constructor(config?: Partial<RunnerIpcClientConfig>) {
    this.baseUrl = (
      config?.baseUrl ??
      process.env.AAEI_RUNNER_URL ??
      "http://127.0.0.1:9090"
    ).replace(/\/+$/, "");
    this.sharedSecret = (
      config?.sharedSecret ??
      process.env.AAEI_RUNNER_SHARED_SECRET ??
      ""
    ).trim();
    this.requestTimeoutMs = config?.requestTimeoutMs ?? 45_000;
    this.fetchFn = config?.fetchFn ?? fetch;
    this.fallbackExecutor = config?.fallbackExecutor;
  }

  private buildHeaders(rawBody: string): Record<string, string> {
    if (!this.sharedSecret) {
      throw new RunnerCommunicationError(
        "AAEI_RUNNER_SHARED_SECRET is not configured.",
        { code: "RUNNER_AUTH_FAILED", retryable: false },
      );
    }
    const authHeaders = buildInternalAuthHeaders(this.sharedSecret, rawBody);
    return {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...authHeaders,
    };
  }

  async execute(request: RunnerExecuteRequest): Promise<RunnerExecuteResponse> {
    if (
      this.fallbackExecutor &&
      (!this.sharedSecret || Date.now() < this.runnerDownUntilMs)
    ) {
      return this.fallbackExecutor.execute(request);
    }

    const rawBody = JSON.stringify(request);
    const headers = this.buildHeaders(rawBody);
    const timeoutMs = Math.max(
      this.requestTimeoutMs,
      request.limits.compileTimeoutMs +
        request.limits.timeLimitMs * Math.max(1, request.testCases.length) +
        5_000,
    );

    let parsed: unknown;
    try {
      parsed = await this.postJson<unknown>(
        "/internal/v1/runner/execute",
        rawBody,
        headers,
        timeoutMs,
      );
    } catch (error) {
      if (
        this.fallbackExecutor &&
        error instanceof RunnerCommunicationError &&
        error.code === "RUNNER_UNREACHABLE"
      ) {
        this.runnerDownUntilMs = Date.now() + 15_000;
        return this.fallbackExecutor.execute(request);
      }
      throw error;
    }

    const validated = validateRunnerExecuteResponse(parsed);
    if (!validated.ok) {
      throw new RunnerCommunicationError(validated.error.message, {
        code: "INTERNAL_ERROR",
        retryable: true,
      });
    }
    return validated.value;
  }

  async cancel(
    executionId: string,
    reason: CancellationReason,
  ): Promise<RunnerCancelResponse> {
    const payload: RunnerCancelRequest = {
      protocolVersion: EXECUTION_PROTOCOL_VERSION,
      executionId,
      reason,
    };
    const rawBody = JSON.stringify(payload);
    const headers = this.buildHeaders(rawBody);

    return this.postJson<RunnerCancelResponse>(
      `/internal/v1/runner/cancel/${encodeURIComponent(executionId)}`,
      rawBody,
      headers,
      5_000,
    );
  }

  async getHealth(): Promise<RunnerHealthResponse> {
    if (
      this.fallbackExecutor &&
      (!this.sharedSecret || Date.now() < this.runnerDownUntilMs)
    ) {
      return {
        protocolVersion: EXECUTION_PROTOCOL_VERSION,
        runnerId: "local-fallback",
        status: "ok",
        cgroupV2Enabled: false,
        namespacesEnabled: false,
        seccompEnabled: false,
        activeSandboxes: 0,
        maxConcurrentSandboxes: 4,
        languages: [
          { language: "CPP", compilerVersion: "fallback", available: true },
          { language: "CPP20", compilerVersion: "fallback", available: true },
          { language: "C", compilerVersion: "fallback", available: true },
          { language: "PYTHON", compilerVersion: "fallback", available: true },
          { language: "JAVA", compilerVersion: "fallback", available: true },
          { language: "JAVASCRIPT", compilerVersion: "fallback", available: true },
        ],
      };
    }

    const headers = this.buildHeaders("");
    let response: Response;
    try {
      response = await this.fetchFn(`${this.baseUrl}/internal/v1/runner/health`, {
        method: "GET",
        headers,
        signal: AbortSignal.timeout(3_000),
      });
    } catch (error) {
      const classified = this.classifyFetchError(error);
      if (this.fallbackExecutor && classified.code === "RUNNER_UNREACHABLE") {
        this.runnerDownUntilMs = Date.now() + 15_000;
        return this.getHealth();
      }
      throw classified;
    }

    if (response.status === 401 || response.status === 403) {
      throw new RunnerCommunicationError("Runner rejected internal credentials.", {
        code: "RUNNER_AUTH_FAILED",
        retryable: false,
      });
    }

    if (!response.ok) {
      throw new RunnerCommunicationError(
        `Runner health endpoint returned HTTP ${response.status}.`,
        { code: "RUNNER_UNREACHABLE", retryable: true },
      );
    }

    return (await response.json()) as RunnerHealthResponse;
  }

  private async postJson<T>(
    path: string,
    rawBody: string,
    headers: Record<string, string>,
    timeoutMs: number,
  ): Promise<T> {
    let response: Response;
    try {
      response = await this.fetchFn(`${this.baseUrl}${path}`, {
        method: "POST",
        headers,
        body: rawBody,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      throw this.classifyFetchError(error);
    }

    if (response.status === 401 || response.status === 403) {
      throw new RunnerCommunicationError("Runner rejected internal authentication.", {
        code: "RUNNER_AUTH_FAILED",
        retryable: false,
      });
    }

    if (!response.ok) {
      throw new RunnerCommunicationError(
        `Runner returned HTTP ${response.status} on ${path}.`,
        { code: "RUNNER_UNREACHABLE", retryable: response.status >= 500 },
      );
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new RunnerCommunicationError("Runner returned invalid JSON.", {
        code: "INTERNAL_ERROR",
        retryable: true,
      });
    }
  }

  private classifyFetchError(error: unknown): RunnerCommunicationError {
    if (error instanceof Error && error.name === "TimeoutError") {
      return new RunnerCommunicationError("Runner request timed out.", {
        category: "TIMEOUT_INFRA_ERROR",
        code: "RUNNER_TIMEOUT",
        retryable: true,
      });
    }
    return new RunnerCommunicationError("Execution runner is unreachable.", {
      category: "RUNNER_COMMUNICATION_ERROR",
      code: "RUNNER_UNREACHABLE",
      retryable: true,
    });
  }
}
