import type { ExecutionDeadLetterPayload } from "./execution-queue.constants.js";

interface ExecutionJobStore {
  updateMany(args: {
    where: { id: string; status: { not: "COMPLETED" } };
    data: {
      status: "FAILED";
      errorMessage: string;
      completedAt: Date;
    };
  }): Promise<unknown>;
}

interface DeadLetterQueue {
  add(
    name: string,
    payload: ExecutionDeadLetterPayload,
    options: {
      jobId: string;
      removeOnComplete: false;
      removeOnFail: false;
    },
  ): Promise<unknown>;
}

export interface TerminalExecutionFailureInput {
  executionJobId: string;
  originalQueueJobId: string;
  attemptsMade: number;
  maxAttempts: number;
  failureType: string;
  executionJobStore: ExecutionJobStore;
  deadLetterQueue: DeadLetterQueue;
  now?: () => Date;
}

export interface TerminalExecutionFailureOutcome {
  terminal: boolean;
  deadLetterStored: boolean;
  databaseUpdated: boolean;
}

/**
 * Persist a terminal job failure in both the application database and the
 * dedicated dead-letter queue. Each operation is attempted independently so
 * a failure in one store does not prevent the other recovery record.
 */
export async function handleTerminalExecutionFailure(
  input: TerminalExecutionFailureInput,
): Promise<TerminalExecutionFailureOutcome> {
  if (input.attemptsMade < input.maxAttempts) {
    return {
      terminal: false,
      deadLetterStored: false,
      databaseUpdated: false,
    };
  }

  const failedAt = (input.now ?? (() => new Date()))();
  const payload: ExecutionDeadLetterPayload = {
    executionJobId: input.executionJobId,
    originalQueueJobId: input.originalQueueJobId,
    attemptsMade: input.attemptsMade,
    maxAttempts: input.maxAttempts,
    failedAt: failedAt.toISOString(),
    failureType: input.failureType || "UnknownError",
    message: "Execution job failed after automatic retries.",
  };

  let deadLetterStored = false;
  let databaseUpdated = false;

  try {
    await input.deadLetterQueue.add("failed-execution", payload, {
      // Execution job IDs are UUIDs, and this stable key prevents duplicate
      // dead-letter records when BullMQ emits the terminal event more than once.
      jobId: `dead-${input.executionJobId}`,
      removeOnComplete: false,
      removeOnFail: false,
    });
    deadLetterStored = true;
  } catch (error) {
    console.error(
      "[ExecutionWorker] Could not store dead-letter record:",
      error instanceof Error ? error.name : "UnknownError",
    );
  }

  try {
    await input.executionJobStore.updateMany({
      where: {
        id: input.executionJobId,
        status: { not: "COMPLETED" },
      },
      data: {
        status: "FAILED",
        errorMessage: "Execution failed after automatic retries.",
        completedAt: failedAt,
      },
    });
    databaseUpdated = true;
  } catch (error) {
    console.error(
      "[ExecutionWorker] Could not persist final failure:",
      error instanceof Error ? error.name : "UnknownError",
    );
  }

  return { terminal: true, deadLetterStored, databaseUpdated };
}
