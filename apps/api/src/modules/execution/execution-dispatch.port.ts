import type {
  CancellationReason,
  ExecutionLanguage,
  ExecutionMode,
  ExecutionStatusEvent,
} from "@algoarenaai/execution-protocol";

import type { AaeiDeadLetterPayload } from "./execution-queue.topology.js";

export const EXECUTION_DISPATCH_PORT = Symbol("EXECUTION_DISPATCH_PORT");

export interface EnqueueExecutionInput {
  executionId: string;
  userId: string;
  mode: ExecutionMode;
  language: ExecutionLanguage;
  priority?: number;
}

export interface QueueDepthBreakdown {
  quickRun: number;
  submission: number;
  contest: number;
  deadLetter: number;
}

export interface ExecutionDispatchHealth {
  status: "ok" | "degraded";
  queueConfigured: boolean;
  activeWorkers: number;
  waitingJobs: number;
  queues?: QueueDepthBreakdown;
}

export interface ExecutionEventSubscription {
  unsubscribe: () => Promise<void>;
}

export interface ExecutionDispatchPort {
  enqueue(input: EnqueueExecutionInput): Promise<string>;
  cancel(executionId: string, reason: CancellationReason): Promise<boolean>;
  sendToDeadLetter?(payload: AaeiDeadLetterPayload): Promise<boolean>;
  publishEvent(event: ExecutionStatusEvent): Promise<void>;
  subscribeEvents(
    executionId: string,
    onEvent: (event: ExecutionStatusEvent) => void,
  ): Promise<ExecutionEventSubscription>;
  getHealth(): Promise<ExecutionDispatchHealth>;
}
