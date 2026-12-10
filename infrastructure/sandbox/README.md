# AAEI Linux Sandbox & Runner Verification Guide

`aaei-sandbox` and `aaei-runner` require Linux kernel features (`cgroups v2`, namespaces, `prctl`, `setrlimit`) and therefore cannot run natively on Windows without Docker Desktop / WSL2 or a Linux host.

## Build & Test in Linux / Docker / WSL2

```bash
# 1. Run Rust protocol, sandbox, and runner unit tests
cd services/execution-runner
cargo test --workspace

# 2. Build the Linux multi-language runner image from repo root
docker build -f infrastructure/docker/Dockerfile.runner -t aaei-runner:dev .

# 3. Run the isolated runner with cgroup delegation + seccomp profile
docker run --rm -p 127.0.0.1:9090:9090 \
  --security-opt seccomp=infrastructure/sandbox/seccomp-profile.json \
  -e AAEI_RUNNER_SHARED_SECRET="replace-with-32-char-secret" \
  aaei-runner:dev
```
