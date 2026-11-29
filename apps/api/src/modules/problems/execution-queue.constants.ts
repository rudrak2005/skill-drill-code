export const EXECUTION_QUEUE_NAME = "code-execution";
export const EXECUTION_DEAD_LETTER_QUEUE_NAME = "code-execution-dead-letter";
export const EXECUTION_JOB_MAX_ATTEMPTS = 3;
export const EXECUTION_RETRY_BACKOFF_MS = 1_000;

export const EXECUTION_WORKER_HEARTBEAT_PREFIX =
  "algoarenaai:worker:code-execution:heartbeat";
export const EXECUTION_WORKER_HEARTBEAT_INTERVAL_MS = 10_000;
export const EXECUTION_WORKER_HEARTBEAT_TTL_SECONDS = 30;

export interface ExecutionQueuePayload {
  executionJobId: string;
}

export interface ExecutionDeadLetterPayload {
  executionJobId: string;
  originalQueueJobId: string;
  attemptsMade: number;
  maxAttempts: number;
  failedAt: string;
  failureType: string;
  message: string;
}
