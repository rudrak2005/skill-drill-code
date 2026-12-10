export const DURABLE_JOB_STATUSES = [
  "QUEUED",
  "PROCESSING",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
] as const;

export type DurableJobStatus = (typeof DURABLE_JOB_STATUSES)[number];

export const EXECUTION_PHASES = [
  "QUEUED",
  "ASSIGNED",
  "COMPILING",
  "RUNNING",
  "TESTING",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
] as const;

export type ExecutionPhase = (typeof EXECUTION_PHASES)[number];

export const TERMINAL_EXECUTION_PHASES: ReadonlySet<ExecutionPhase> = new Set([
  "COMPLETED",
  "FAILED",
  "CANCELLED",
]);

export const TERMINAL_DURABLE_STATUSES: ReadonlySet<DurableJobStatus> = new Set([
  "COMPLETED",
  "FAILED",
  "CANCELLED",
]);

export const VALID_PHASE_TRANSITIONS: Readonly<
  Record<ExecutionPhase, readonly ExecutionPhase[]>
> = {
  QUEUED: ["ASSIGNED", "CANCELLED", "FAILED"],
  ASSIGNED: ["COMPILING", "RUNNING", "TESTING", "QUEUED", "CANCELLED", "FAILED"],
  COMPILING: ["RUNNING", "TESTING", "COMPLETED", "QUEUED", "CANCELLED", "FAILED"],
  RUNNING: ["COMPLETED", "QUEUED", "CANCELLED", "FAILED"],
  TESTING: ["COMPLETED", "QUEUED", "CANCELLED", "FAILED"],
  COMPLETED: [],
  FAILED: [],
  CANCELLED: [],
};

export function isExecutionPhase(value: unknown): value is ExecutionPhase {
  return (
    typeof value === "string" &&
    (EXECUTION_PHASES as readonly string[]).includes(value)
  );
}

export function isDurableJobStatus(value: unknown): value is DurableJobStatus {
  return (
    typeof value === "string" &&
    (DURABLE_JOB_STATUSES as readonly string[]).includes(value)
  );
}

export function isTerminalPhase(phase: ExecutionPhase): boolean {
  return TERMINAL_EXECUTION_PHASES.has(phase);
}

export function isTerminalDurableStatus(status: DurableJobStatus): boolean {
  return TERMINAL_DURABLE_STATUSES.has(status);
}

export function canTransitionPhase(
  from: ExecutionPhase,
  to: ExecutionPhase,
): boolean {
  return VALID_PHASE_TRANSITIONS[from].includes(to);
}

export function assertValidPhaseTransition(
  from: ExecutionPhase,
  to: ExecutionPhase,
): void {
  if (!canTransitionPhase(from, to)) {
    throw new Error(`Invalid execution phase transition: ${from} -> ${to}`);
  }
}

export function mapPhaseToDurableStatus(
  phase: ExecutionPhase,
): DurableJobStatus {
  switch (phase) {
    case "QUEUED":
      return "QUEUED";
    case "ASSIGNED":
    case "COMPILING":
    case "RUNNING":
    case "TESTING":
      return "PROCESSING";
    case "COMPLETED":
      return "COMPLETED";
    case "FAILED":
      return "FAILED";
    case "CANCELLED":
      return "CANCELLED";
  }
}
