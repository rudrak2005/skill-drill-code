import { EXECUTION_PROTOCOL_VERSION } from "./constants.js";
import { createProtocolError } from "./errors.js";
import type { ValidationResult } from "./request.js";
import {
  isTerminalPhase,
  type DurableJobStatus,
  type ExecutionPhase,
} from "./state.js";

export const CANCELLATION_REASONS = [
  "USER_REQUESTED",
  "CLIENT_DISCONNECTED",
  "TIMEOUT_WATCHDOG",
  "ADMIN_ABORT",
  "WORKER_SHUTDOWN",
] as const;

export type CancellationReason = (typeof CANCELLATION_REASONS)[number];

export interface CancelExecutionRequest {
  reason?: CancellationReason;
}

export interface CancelExecutionResponse {
  executionId: string;
  previousPhase: ExecutionPhase;
  resultingPhase: Extract<ExecutionPhase, "CANCELLED">;
  status: Extract<DurableJobStatus, "CANCELLED">;
  reason: CancellationReason;
  effectiveImmediately: boolean;
  cancelledAt: string;
}

export interface RunnerCancelRequest {
  protocolVersion: typeof EXECUTION_PROTOCOL_VERSION;
  executionId: string;
  reason: CancellationReason;
}

export interface RunnerCancelResponse {
  protocolVersion: typeof EXECUTION_PROTOCOL_VERSION;
  executionId: string;
  found: boolean;
  terminated: boolean;
  killedProcesses: number;
  cgroupDestroyed: boolean;
}

export function isCancellationReason(
  value: unknown,
): value is CancellationReason {
  return (
    typeof value === "string" &&
    (CANCELLATION_REASONS as readonly string[]).includes(value)
  );
}

export function canCancelPhase(phase: ExecutionPhase): boolean {
  return !isTerminalPhase(phase);
}

export function validateCancellationRequest(
  rawBody: unknown,
  currentPhase: ExecutionPhase,
): ValidationResult<{ reason: CancellationReason }> {
  if (!canCancelPhase(currentPhase)) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "EXECUTION_NOT_CANCELLABLE",
        `Cannot cancel execution in terminal phase ${currentPhase}.`,
      ),
    };
  }

  if (rawBody === undefined || rawBody === null) {
    return { ok: true, value: { reason: "USER_REQUESTED" } };
  }

  if (typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_REQUEST",
        "Cancellation payload must be a JSON object.",
      ),
    };
  }

  const candidate = (rawBody as { reason?: unknown }).reason;
  if (candidate === undefined) {
    return { ok: true, value: { reason: "USER_REQUESTED" } };
  }

  if (!isCancellationReason(candidate)) {
    return {
      ok: false,
      error: createProtocolError(
        "VALIDATION_ERROR",
        "INVALID_REQUEST",
        "Invalid cancellation reason.",
      ),
    };
  }

  return { ok: true, value: { reason: candidate } };
}
