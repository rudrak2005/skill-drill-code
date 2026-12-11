import { Inject, Injectable, Optional } from "@nestjs/common";

export const AAEI_SCHEDULER_CONFIG = Symbol("AAEI_SCHEDULER_CONFIG");
import type {
  ExecutionLanguage,
  ExecutionMode,
} from "@algoarenaai/execution-protocol";

export interface SchedulerAdmissionConfig {
  maxGlobalQueueDepth: number;
  maxActivePerUser: number;
  maxContestActivePerUser: number;
}

export interface AdmissionCheckInput {
  userId: string;
  mode: ExecutionMode;
  globalQueueDepth: number;
  userActiveJobs: number;
}

export type AdmissionDecision =
  | { allowed: true }
  | {
      allowed: false;
      httpStatus: 429 | 503;
      code: "EXECUTION_QUEUE_OVERLOADED" | "RATE_LIMITED";
      message: string;
      retryAfterSeconds: number;
    };

export interface PriorityComputeInput {
  mode: ExecutionMode;
  userActiveJobs: number;
  waitAgeMs?: number;
}

export interface WorkerCapacitySnapshot {
  workerId: string;
  activeJobs: number;
  maxConcurrency: number;
  runnerStatus: "ok" | "degraded" | "unreachable";
  supportedLanguages?: readonly ExecutionLanguage[];
  lastHeartbeatAtMs: number;
}

export const DEFAULT_SCHEDULER_CONFIG: SchedulerAdmissionConfig = {
  maxGlobalQueueDepth: 5_000,
  maxActivePerUser: 5,
  maxContestActivePerUser: 8,
};

function readEnvPositiveInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

@Injectable()
export class ExecutionSchedulerService {
  private readonly config: SchedulerAdmissionConfig;
  private readonly heartbeatStaleMs = 30_000;

  constructor(
    @Optional()
    @Inject(AAEI_SCHEDULER_CONFIG)
    config?: Partial<SchedulerAdmissionConfig>,
  ) {
    this.config = {
      maxGlobalQueueDepth:
        config?.maxGlobalQueueDepth ??
        readEnvPositiveInt(
          process.env.EXECUTION_QUEUE_MAX_DEPTH,
          DEFAULT_SCHEDULER_CONFIG.maxGlobalQueueDepth,
          10,
          100_000,
        ),
      maxActivePerUser:
        config?.maxActivePerUser ??
        readEnvPositiveInt(
          process.env.EXECUTION_MAX_CONCURRENT_PER_USER,
          DEFAULT_SCHEDULER_CONFIG.maxActivePerUser,
          1,
          50,
        ),
      maxContestActivePerUser:
        config?.maxContestActivePerUser ??
        readEnvPositiveInt(
          process.env.EXECUTION_MAX_CONTEST_CONCURRENT_PER_USER,
          DEFAULT_SCHEDULER_CONFIG.maxContestActivePerUser,
          1,
          50,
        ),
    };
  }

  getConfig(): SchedulerAdmissionConfig {
    return { ...this.config };
  }

  /**
   * Admission control protects queues and Neon/Redis from unbounded backlog bursts
   * while guaranteeing per-user fairness.
   */
  checkAdmission(input: AdmissionCheckInput): AdmissionDecision {
    if (input.globalQueueDepth >= this.config.maxGlobalQueueDepth) {
      return {
        allowed: false,
        httpStatus: 503,
        code: "EXECUTION_QUEUE_OVERLOADED",
        message:
          "Execution queues are currently at capacity. Please retry shortly.",
        retryAfterSeconds: 10,
      };
    }

    const userLimit =
      input.mode === "CONTEST_SUBMISSION"
        ? this.config.maxContestActivePerUser
        : this.config.maxActivePerUser;

    if (input.userActiveJobs >= userLimit) {
      return {
        allowed: false,
        httpStatus: 429,
        code: "RATE_LIMITED",
        message: `You already have ${userLimit} active execution jobs in progress. Wait for one to finish before submitting another.`,
        retryAfterSeconds: 5,
      };
    }

    return { allowed: true };
  }

  /**
   * BullMQ prioritizes lower integer values first (1 = highest).
   * Quick runs lead, contest submissions precede practice submissions,
   * and heavy concurrent senders receive a fair-share penalty.
   */
  computeEffectivePriority(input: PriorityComputeInput): number {
    let basePriority: number;
    switch (input.mode) {
      case "QUICK_RUN":
      case "SIMULATION_RUN":
        basePriority = 1;
        break;
      case "CONTEST_SUBMISSION":
        basePriority = 3;
        break;
      case "SUBMISSION":
      case "SIMULATION_SUBMISSION":
        basePriority = 10;
        break;
    }

    const fairSharePenalty = Math.min(
      20,
      Math.max(0, Math.floor(input.userActiveJobs)) * 3,
    );
    const agingBonus = Math.min(
      8,
      Math.max(0, Math.floor((input.waitAgeMs ?? 0) / 5_000)),
    );

    return Math.max(1, basePriority + fairSharePenalty - agingBonus);
  }

  /**
   * Selects the healthiest, least-utilized compatible worker for a job.
   */
  selectWorkerForJob(
    requirements: { language: ExecutionLanguage; nowMs?: number },
    workers: readonly WorkerCapacitySnapshot[],
  ): WorkerCapacitySnapshot | null {
    const nowMs = requirements.nowMs ?? Date.now();

    const eligible = workers.filter((w) => {
      if (w.runnerStatus !== "ok") return false;
      if (nowMs - w.lastHeartbeatAtMs > this.heartbeatStaleMs) return false;
      if (w.maxConcurrency <= 0 || w.activeJobs >= w.maxConcurrency) {
        return false;
      }
      if (
        w.supportedLanguages &&
        w.supportedLanguages.length > 0 &&
        !w.supportedLanguages.includes(requirements.language)
      ) {
        return false;
      }
      return true;
    });

    if (eligible.length === 0) {
      return null;
    }

    eligible.sort((a, b) => {
      const utilA = a.activeJobs / a.maxConcurrency;
      const utilB = b.activeJobs / b.maxConcurrency;
      if (utilA !== utilB) return utilA - utilB;
      if (a.activeJobs !== b.activeJobs) return a.activeJobs - b.activeJobs;
      return a.workerId.localeCompare(b.workerId);
    });

    return eligible[0];
  }
}
