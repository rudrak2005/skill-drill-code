import type { ExecutionMode } from "@algoarenaai/execution-protocol";

export const AAEI_QUEUE_NAMES = {
  QUICK_RUN: "aaei-quick-run",
  SUBMISSION: "aaei-submission",
  CONTEST: "aaei-contest",
  DEAD_LETTER: "aaei-dead-letter",
} as const;

export type AaeiQueueName =
  (typeof AAEI_QUEUE_NAMES)[keyof typeof AAEI_QUEUE_NAMES];

export const AAEI_EXECUTION_CANCEL_KEY_PREFIX = "aaei:cancel";
export const AAEI_USER_ACTIVE_JOBS_PREFIX = "aaei:user:active";
export const AAEI_RUNNER_HEARTBEAT_PREFIX =
  "algoarenaai:worker:code-execution:heartbeat";

export interface QueueRetryPolicy {
  attempts: number;
  backoffMs: number;
}

export const QUEUE_RETRY_POLICIES: Readonly<
  Record<Exclude<AaeiQueueName, "aaei-dead-letter">, QueueRetryPolicy>
> = {
  "aaei-quick-run": { attempts: 2, backoffMs: 500 },
  "aaei-contest": { attempts: 3, backoffMs: 500 },
  "aaei-submission": { attempts: 3, backoffMs: 1_000 },
};

export interface AaeiQueueJobPayload {
  executionId: string;
  userId?: string;
  mode: ExecutionMode;
  language?: string;
  enqueuedAt: string;
}

export interface AaeiDeadLetterPayload {
  executionId: string;
  queueName: AaeiQueueName;
  originalQueueJobId: string;
  attemptsMade: number;
  maxAttempts: number;
  failureCategory: string;
  failureCode: string;
  message: string;
  failedAt: string;
}

export function resolveQueueForMode(
  mode: ExecutionMode,
): Exclude<AaeiQueueName, "aaei-dead-letter"> {
  switch (mode) {
    case "QUICK_RUN":
    case "SIMULATION_RUN":
      return AAEI_QUEUE_NAMES.QUICK_RUN;
    case "CONTEST_SUBMISSION":
      return AAEI_QUEUE_NAMES.CONTEST;
    case "SUBMISSION":
    case "SIMULATION_SUBMISSION":
      return AAEI_QUEUE_NAMES.SUBMISSION;
  }
}

export function getRetryPolicyForQueue(
  queueName: Exclude<AaeiQueueName, "aaei-dead-letter">,
): QueueRetryPolicy {
  return QUEUE_RETRY_POLICIES[queueName];
}
