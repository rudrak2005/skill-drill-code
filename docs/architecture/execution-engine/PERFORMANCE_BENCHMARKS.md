# AAEI Performance & Load Benchmarks

**Last Updated:** 2026-12-10  
**Harness:** [aaei-load-runner.mjs](file:///d:/newdata/New%20folder/New%20folder/tests/load/aaei-load-runner.mjs)

---

## 1. Measured Control-Plane Admission & Queue-Dispatch Harness

Executed on 2026-12-10 (`node tests/load/aaei-load-runner.mjs --mode in-process-harness`, `maxGlobalQueueDepth = 8000`, `maxActivePerUser = 5`, `ExecutionApiService` + `ExecutionSchedulerService` in-process with mocked DB/queue I/O):

| Stage (Concurrent Requests) | Accepted (`202`) | Rate Limited (`429`) | Overloaded (`503`) | Failed (`5xx`) | Total Duration (ms) | Throughput (req/s) | p50 (ms) | p95 (ms) | p99 (ms) | Process RSS (MB) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **100** | 100 | 0 | 0 | 0 | 11.20 | 8,930.2 | 5.80 | 7.23 | 7.45 | 82.8 |
| **500** | 500 | 0 | 0 | 0 | 15.78 | 31,687.7 | 12.96 | 15.40 | 15.48 | 84.5 |
| **1,000** | 1,000 | 0 | 0 | 0 | 13.34 | 74,962.0 | 10.07 | 12.41 | 12.76 | 93.7 |
| **5,000** | 5,000 | 0 | 0 | 0 | 61.95 | 80,706.3 | 53.22 | 59.91 | 60.46 | 119.3 |
| **10,000** | 8,000 | 0 | 2,000 | 0 | 143.83 | 69,524.8 | 117.62 | 139.33 | 142.47 | 171.5 |

### Observations
- Zero unexpected `5xx` failures across all 5 stages.
- At `10,000` concurrent requests with `maxGlobalQueueDepth = 8000`, `ExecutionSchedulerService` cleanly absorbed `8,000` requests and shed `2,000` excess requests with `503 EXECUTION_QUEUE_OVERLOADED`.

---

## 2. Live End-to-End Linux Sandbox Benchmarks (Pending Target Infra)

> **Important:** The measurements above cover the Node.js control-plane acceptance, validation, hashing, and admission-control pipeline only. Full end-to-end sandbox execution throughput (Neon PostgreSQL + Redis + BullMQ + Rust `aaei-runner` Linux `cgroups v2` compilation/execution across C++17, Python 3, Java, and Node.js) **must be measured against the deployed Linux stack** before certifying production concurrency capacity:

```bash
# Run against a live staging API + Redis + Worker + Linux aaei-runner stack:
AAEI_LOAD_COOKIE="session=<token>" node tests/load/aaei-load-runner.mjs \
  --mode http \
  --target https://staging-api.example.com/api/v1 \
  --stages 100,500,1000,5000,10000
```
