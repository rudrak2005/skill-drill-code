import {
  isNewerEventSequence,
  isTerminalPhase,
  type AcceptedExecutionEnqueueResponse,
  type CancelExecutionResponse,
  type ExecutionLanguage,
  type ExecutionMode,
  type ExecutionPhase,
  type ExecutionStatusEvent,
  type PublicExecutionResult,
  type PublicExecutionStatusResponse,
} from "@algoarenaai/execution-protocol";

export type AcceptedExecutionWithOptionalResult =
  AcceptedExecutionEnqueueResponse & {
    cacheHit?: boolean;
    result?: PublicExecutionResult;
  };

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unwrapEnvelope<T>(payload: unknown): T {
  if (!isRecord(payload)) {
    throw new Error("Backend returned an invalid execution payload.");
  }
  const inner = "data" in payload ? payload.data : payload;
  if (!isRecord(inner)) {
    throw new Error("Execution response is missing expected data.");
  }
  return inner as T;
}

export function formatExecutionPhaseLabel(phase: ExecutionPhase | string): string {
  switch (phase) {
    case "QUEUED":
      return "Queued";
    case "ASSIGNED":
      return "Assigned to worker";
    case "COMPILING":
      return "Compiling...";
    case "RUNNING":
      return "Running...";
    case "TESTING":
      return "Evaluating test cases...";
    case "COMPLETED":
      return "Completed";
    case "FAILED":
      return "Failed";
    case "CANCELLED":
      return "Cancelled";
    default:
      return String(phase);
  }
}

export function parseExecutionApiError(response: Response, payload: unknown): string {
  if (response.status === 401) {
    return "Your login session has expired. Please sign in again and retry.";
  }

  const retryAfter = response.headers?.get?.("Retry-After");
  let msg = "";

  if (isRecord(payload)) {
    const errObj = isRecord(payload.error) ? payload.error : undefined;
    const rawMsg = errObj?.message ?? payload.message;
    if (Array.isArray(rawMsg)) {
      msg = rawMsg.filter(Boolean).join("; ");
    } else if (typeof rawMsg === "string") {
      msg = rawMsg;
    }
  }

  if (response.status === 429) {
    return (
      msg ||
      `Too many execution requests. Please retry${retryAfter ? ` in ${retryAfter}s` : " shortly"}.`
    );
  }
  if (response.status === 503) {
    return (
      msg ||
      `Execution queue is temporarily busy. Please retry${retryAfter ? ` in ${retryAfter}s` : " shortly"}.`
    );
  }

  return msg || `Execution request failed (${response.status}).`;
}

async function execFetch<T>(
  path: string,
  init: RequestInit,
  fetchFn: typeof fetch = fetch,
): Promise<T> {
  let response: Response;
  try {
    response = await fetchFn(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new Error(
      "Unable to connect to the execution API. Check your network or backend status.",
    );
  }

  const payload = await response.json().catch(() => undefined);
  if (!response.ok) {
    throw new Error(parseExecutionApiError(response, payload));
  }

  return unwrapEnvelope<T>(payload);
}

export async function startRunExecution(
  input: {
    problemSlug?: string;
    mode?: Extract<ExecutionMode, "QUICK_RUN" | "SIMULATION_RUN">;
    language: ExecutionLanguage;
    sourceCode: string;
    stdin?: string;
  },
  idempotencyKey?: string,
  fetchFn?: typeof fetch,
): Promise<AcceptedExecutionEnqueueResponse> {
  return execFetch<AcceptedExecutionEnqueueResponse>(
    "/executions/run",
    {
      method: "POST",
      headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      body: JSON.stringify(input),
    },
    fetchFn,
  );
}

export async function startSubmitExecution(
  input: {
    problemSlug: string;
    mode?: Extract<
      ExecutionMode,
      "SUBMISSION" | "CONTEST_SUBMISSION" | "SIMULATION_SUBMISSION"
    >;
    contestSlug?: string;
    language: ExecutionLanguage;
    sourceCode: string;
  },
  idempotencyKey: string,
  fetchFn?: typeof fetch,
): Promise<AcceptedExecutionEnqueueResponse> {
  return execFetch<AcceptedExecutionEnqueueResponse>(
    "/executions/submit",
    {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(input),
    },
    fetchFn,
  );
}

export async function getExecutionStatus(
  executionId: string,
  fetchFn?: typeof fetch,
): Promise<PublicExecutionStatusResponse> {
  return execFetch<PublicExecutionStatusResponse>(
    `/executions/${encodeURIComponent(executionId)}`,
    { method: "GET" },
    fetchFn,
  );
}

export async function cancelExecution(
  executionId: string,
  reason: "USER_REQUESTED" | "CLIENT_DISCONNECTED" = "USER_REQUESTED",
  fetchFn?: typeof fetch,
): Promise<CancelExecutionResponse> {
  return execFetch<CancelExecutionResponse>(
    `/executions/${encodeURIComponent(executionId)}/cancel`,
    {
      method: "POST",
      body: JSON.stringify({ reason }),
    },
    fetchFn,
  );
}

export async function streamExecutionUntilTerminal(
  executionId: string,
  options: {
    onEvent?: (event: ExecutionStatusEvent) => void;
    signal?: AbortSignal;
    pollIntervalMs?: number;
    maxWaitMs?: number;
    fetchFn?: typeof fetch;
  } = {},
): Promise<PublicExecutionStatusResponse> {
  const pollIntervalMs = options.pollIntervalMs ?? 550;
  const maxWaitMs = options.maxWaitMs ?? 120_000;
  const deadline = Date.now() + maxWaitMs;
  const fetchFn = options.fetchFn ?? fetch;

  // Attempt live SSE + race-proof status polling backup so buffered/missed SSE events never hang.
  if (typeof EventSource !== "undefined" && !options.signal?.aborted) {
    let polledTerminal: PublicExecutionStatusResponse | null = null;
    const sseResult = await new Promise<"DONE" | "FALLBACK">((resolve) => {
      let lastSeq = -1;
      let finished = false;
      const url = `${API_BASE_URL}/executions/${encodeURIComponent(executionId)}/events`;
      const es = new EventSource(url, { withCredentials: true });
      let pollTimer: ReturnType<typeof setInterval> | null = null;

      const finish = (outcome: "DONE" | "FALLBACK") => {
        if (finished) return;
        finished = true;
        if (pollTimer) {
          clearInterval(pollTimer);
          pollTimer = null;
        }
        options.signal?.removeEventListener("abort", abortHandler);
        es.close();
        resolve(outcome);
      };

      const abortHandler = () => finish("DONE");
      options.signal?.addEventListener("abort", abortHandler, { once: true });

      const checkStatusOnce = async () => {
        if (finished || options.signal?.aborted) return;
        try {
          const current = await getExecutionStatus(executionId, fetchFn);
          if (!finished && isTerminalPhase(current.phase)) {
            polledTerminal = current;
            finish("DONE");
          }
        } catch {
          // Ignore transient poll errors while SSE is active.
        }
      };

      pollTimer = setInterval(() => {
        void checkStatusOnce();
      }, Math.max(450, pollIntervalMs));

      const handleMessage = (raw: MessageEvent) => {
        try {
          const ev = JSON.parse(String(raw.data)) as ExecutionStatusEvent;
          if (!ev || typeof ev.sequence !== "number") return;
          if (isNewerEventSequence(lastSeq, ev.sequence)) {
            lastSeq = ev.sequence;
            options.onEvent?.(ev);
          }
          if (isTerminalPhase(ev.phase)) {
            finish("DONE");
          }
        } catch {
          // Ignore unparseable SSE frames.
        }
      };

      for (const evtName of [
        "queued",
        "assigned",
        "compiling",
        "running",
        "testing",
        "completed",
        "failed",
        "cancelled",
      ]) {
        es.addEventListener(evtName, handleMessage as EventListener);
      }

      es.onerror = () => {
        finish("FALLBACK");
      };
    });

    if (options.signal?.aborted) {
      throw new Error("Execution monitoring aborted.");
    }

    if (polledTerminal) {
      return polledTerminal;
    }

    if (sseResult === "DONE") {
      return getExecutionStatus(executionId, fetchFn);
    }
  }

  // Deterministic polling fallback (also used when SSE drops before terminal phase).
  let status = await getExecutionStatus(executionId, fetchFn);
  while (!isTerminalPhase(status.phase)) {
    if (options.signal?.aborted) {
      throw new Error("Execution monitoring aborted.");
    }
    if (Date.now() >= deadline) {
      throw new Error(
        "Code execution is taking longer than expected. Check status shortly.",
      );
    }
    await new Promise((r) => setTimeout(r, pollIntervalMs));
    status = await getExecutionStatus(executionId, fetchFn);
  }

  return status;
}

export async function resolveExecutionStatus(
  accepted: AcceptedExecutionWithOptionalResult,
  options: {
    onEvent?: (event: ExecutionStatusEvent) => void;
    signal?: AbortSignal;
    pollIntervalMs?: number;
    maxWaitMs?: number;
    fetchFn?: typeof fetch;
  } = {},
): Promise<PublicExecutionStatusResponse> {
  if (accepted.status === "COMPLETED" && accepted.result) {
    return {
      executionId: accepted.executionId,
      jobId: accepted.jobId,
      problemSlug: accepted.problemSlug,
      mode: accepted.mode,
      language: accepted.language,
      status: "COMPLETED",
      phase: "COMPLETED",
      attempts: 1,
      maxAttempts: 1,
      result: accepted.result,
      errorMessage: null,
      createdAt: accepted.createdAt,
      startedAt: accepted.createdAt,
      completedAt: accepted.result.completedAt,
      cancelledAt: null,
      eventsUrl: accepted.eventsUrl,
      cancelUrl: accepted.cancelUrl,
      idempotentReplay: accepted.idempotentReplay,
    };
  }

  return streamExecutionUntilTerminal(accepted.executionId, options);
}
