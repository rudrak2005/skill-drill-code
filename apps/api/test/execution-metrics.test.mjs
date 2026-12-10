import assert from "node:assert/strict";
import test from "node:test";

import { ExecutionMetricsService } from "../dist/modules/execution/execution-metrics.service.js";
import { ExecutionHealthController } from "../dist/modules/execution/execution-api.controller.js";

test("ExecutionMetricsService renders valid Prometheus metrics with counters, histogram, and queue gauges", () => {
  const metrics = new ExecutionMetricsService();
  metrics.recordEnqueued("QUICK_RUN", "CPP");
  metrics.recordEnqueued("SUBMISSION", "PYTHON");
  metrics.recordRejected("RATE_LIMITED");
  metrics.recordCancelled();
  metrics.observeEnqueueLatencyMs(18.5);

  const output = metrics.renderPrometheus({
    status: "ok",
    queueConfigured: true,
    activeWorkers: 3,
    waitingJobs: 7,
    queues: {
      quickRun: 2,
      contest: 1,
      submission: 4,
      deadLetter: 0,
    },
  });

  assert.match(output, /aaei_executions_enqueued_total\{mode="QUICK_RUN",language="CPP"\} 1/);
  assert.match(output, /aaei_executions_enqueued_total\{mode="SUBMISSION",language="PYTHON"\} 1/);
  assert.match(output, /aaei_executions_rejected_total\{code="RATE_LIMITED"\} 1/);
  assert.match(output, /aaei_executions_cancelled_total 1/);
  assert.match(output, /aaei_execution_api_latency_ms_count 1/);
  assert.match(output, /aaei_active_workers 3/);
  assert.match(output, /aaei_queue_depth\{queue="submission"\} 4/);
});

test("ExecutionHealthController exposes text/plain Prometheus exposition format on /metrics", async () => {
  const metrics = new ExecutionMetricsService();
  const controller = new ExecutionHealthController(
    {
      async getHealth() {
        return {
          status: "ok",
          queueConfigured: true,
          activeWorkers: 1,
          waitingJobs: 0,
          queues: { quickRun: 0, contest: 0, submission: 0, deadLetter: 0 },
        };
      },
    },
    metrics,
  );

  const headers = {};
  let sentBody = "";
  await controller.getMetrics({
    setHeader(k, v) {
      headers[k] = v;
    },
    send(body) {
      sentBody = body;
    },
  });

  assert.equal(headers["Content-Type"], "text/plain; version=0.0.4; charset=utf-8");
  assert.ok(sentBody.includes("aaei_active_workers 1"));
});
