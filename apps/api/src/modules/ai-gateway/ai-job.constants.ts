export const AI_JOB_QUEUE_NAME = "ai-jobs";
export const AI_JOB_DEFAULT_MAX_ATTEMPTS = 3;
export const AI_JOB_DEFAULT_RETRY_BACKOFF_MS = 2_000;
export const AI_JOB_DEFAULT_DAILY_LIMIT = 20;
export const AI_JOB_DEFAULT_PROVIDER_TIMEOUT_MS = 90_000;
export const AI_JOB_DEFAULT_CONCURRENCY = 2;

export interface AiQueuePayload {
  aiJobId: string;
}
