import { Injectable } from "@nestjs/common";
import type { ExecutionDispatchHealth } from "./execution-dispatch.port.js";

const LATENCY_BUCKETS_MS = [10, 25, 50, 100, 250, 500, 1000, 5000] as const;

@Injectable()
export class ExecutionMetricsService {
  private readonly enqueuedByModeLang = new Map<string, number>();
  private readonly rejectedByCode = new Map<string, number>();
  private cancelledTotal = 0;

  private latencySumMs = 0;
  private latencyCount = 0;
  private readonly latencyBuckets = new Array<number>(
    LATENCY_BUCKETS_MS.length,
  ).fill(0);

  recordEnqueued(mode: string, language: string): void {
    const key = `${mode}|${language}`;
    this.enqueuedByModeLang.set(
      key,
      (this.enqueuedByModeLang.get(key) ?? 0) + 1,
    );
  }

  recordRejected(code: string): void {
    this.rejectedByCode.set(code, (this.rejectedByCode.get(code) ?? 0) + 1);
  }

  recordCancelled(): void {
    this.cancelledTotal += 1;
  }

  observeEnqueueLatencyMs(durationMs: number): void {
    const val = Math.max(0, durationMs);
    this.latencySumMs += val;
    this.latencyCount += 1;
    for (let i = 0; i < LATENCY_BUCKETS_MS.length; i += 1) {
      if (val <= LATENCY_BUCKETS_MS[i]) {
        this.latencyBuckets[i] += 1;
      }
    }
  }

  renderPrometheus(health: ExecutionDispatchHealth): string {
    const lines: string[] = [
      "# HELP aaei_executions_enqueued_total Total execution jobs accepted and enqueued.",
      "# TYPE aaei_executions_enqueued_total counter",
    ];

    if (this.enqueuedByModeLang.size === 0) {
      lines.push('aaei_executions_enqueued_total{mode="QUICK_RUN",language="CPP"} 0');
    } else {
      for (const [key, count] of this.enqueuedByModeLang.entries()) {
        const [mode, language] = key.split("|");
        lines.push(
          `aaei_executions_enqueued_total{mode="${mode}",language="${language}"} ${count}`,
        );
      }
    }

    lines.push(
      "# HELP aaei_executions_rejected_total Total execution requests rejected by validation or admission control.",
      "# TYPE aaei_executions_rejected_total counter",
    );
    if (this.rejectedByCode.size === 0) {
      lines.push('aaei_executions_rejected_total{code="NONE"} 0');
    } else {
      for (const [code, count] of this.rejectedByCode.entries()) {
        lines.push(`aaei_executions_rejected_total{code="${code}"} ${count}`);
      }
    }

    lines.push(
      "# HELP aaei_executions_cancelled_total Total executions cancelled by user or system.",
      "# TYPE aaei_executions_cancelled_total counter",
      `aaei_executions_cancelled_total ${this.cancelledTotal}`,
      "# HELP aaei_execution_api_latency_ms Execution API enqueue latency in milliseconds.",
      "# TYPE aaei_execution_api_latency_ms histogram",
    );

    for (let i = 0; i < LATENCY_BUCKETS_MS.length; i += 1) {
      lines.push(
        `aaei_execution_api_latency_ms_bucket{le="${LATENCY_BUCKETS_MS[i]}"} ${this.latencyBuckets[i]}`,
      );
    }
    lines.push(
      `aaei_execution_api_latency_ms_bucket{le="+Inf"} ${this.latencyCount}`,
      `aaei_execution_api_latency_ms_sum ${this.latencySumMs.toFixed(2)}`,
      `aaei_execution_api_latency_ms_count ${this.latencyCount}`,
      "# HELP aaei_active_workers Active execution worker heartbeats.",
      "# TYPE aaei_active_workers gauge",
      `aaei_active_workers ${health.activeWorkers}`,
      "# HELP aaei_queue_depth Current waiting jobs per AAEI queue.",
      "# TYPE aaei_queue_depth gauge",
      `aaei_queue_depth{queue="quick_run"} ${health.queues?.quickRun ?? 0}`,
      `aaei_queue_depth{queue="contest"} ${health.queues?.contest ?? 0}`,
      `aaei_queue_depth{queue="submission"} ${health.queues?.submission ?? 0}`,
      `aaei_queue_depth{queue="dead_letter"} ${health.queues?.deadLetter ?? 0}`,
    );

    return `${lines.join("\n")}\n`;
  }
}
