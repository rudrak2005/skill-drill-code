import { EXECUTION_PROTOCOL_VERSION } from "./constants.js";
import type { ExecutionVerdict, VerdictShortCode } from "./errors.js";
import {
  isDurableJobStatus,
  isExecutionPhase,
  type DurableJobStatus,
  type ExecutionPhase,
} from "./state.js";

export const EXECUTION_EVENTS_CHANNEL_PREFIX = "aaei:events";

export interface ExecutionStatusEvent {
  protocolVersion: typeof EXECUTION_PROTOCOL_VERSION;
  eventId: string;
  executionId: string;
  sequence: number;
  timestamp: string;
  phase: ExecutionPhase;
  durableStatus: DurableJobStatus;
  message?: string;
  compileTimeMs?: number;
  completedTests?: number;
  totalTests?: number;
  verdict?: ExecutionVerdict;
  shortVerdict?: VerdictShortCode;
  executionTimeMs?: number;
  memoryUsedKb?: number | null;
  submissionId?: string;
}

export function getExecutionEventsChannel(executionId: string): string {
  return `${EXECUTION_EVENTS_CHANNEL_PREFIX}:${executionId}`;
}

export function isNewerEventSequence(
  lastSeenSequence: number,
  incomingSequence: number,
): boolean {
  return (
    Number.isInteger(incomingSequence) &&
    incomingSequence >= 0 &&
    incomingSequence > lastSeenSequence
  );
}

export function formatSseFrame(event: ExecutionStatusEvent): string {
  return [
    `id: ${event.eventId}`,
    `event: ${event.phase.toLowerCase()}`,
    `data: ${JSON.stringify(event)}`,
    "",
    "",
  ].join("\n");
}

export function parseSseFrame(rawFrame: string): {
  id?: string;
  event?: string;
  data?: ExecutionStatusEvent;
} {
  const lines = rawFrame.split(/\r?\n/);
  let id: string | undefined;
  let event: string | undefined;
  const dataLines: string[] = [];

  for (const line of lines) {
    if (!line || line.startsWith(":")) continue;
    if (line.startsWith("id:")) {
      id = line.slice(3).trim();
    } else if (line.startsWith("event:")) {
      event = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trim());
    }
  }

  let data: ExecutionStatusEvent | undefined;
  if (dataLines.length > 0) {
    const parsed = JSON.parse(dataLines.join("\n")) as Partial<ExecutionStatusEvent>;
    if (
      parsed &&
      parsed.protocolVersion === EXECUTION_PROTOCOL_VERSION &&
      typeof parsed.executionId === "string" &&
      typeof parsed.sequence === "number" &&
      isExecutionPhase(parsed.phase) &&
      isDurableJobStatus(parsed.durableStatus)
    ) {
      data = parsed as ExecutionStatusEvent;
    }
  }

  return { id, event, data };
}
