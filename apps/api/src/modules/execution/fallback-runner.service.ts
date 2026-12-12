import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir, totalmem } from "node:os";
import { join } from "node:path";

import { Injectable } from "@nestjs/common";
import {
  EXECUTION_PROTOCOL_VERSION,
  aggregateVerdictFromOutcomes,
  type ExecutionLanguage,
  type ExecutionVerdict,
  type RunnerExecuteRequest,
  type RunnerExecuteResponse,
  type RunnerTestCaseOutcome,
  type RunnerTestCaseSpec,
} from "@algoarenaai/execution-protocol";

import { ensureCppPchArgs } from "./cpp-pch.util.js";
import { TestCaseEngineService } from "./test-case-engine.service.js";

const FALLBACK_CACHE_DIR = join(tmpdir(), "algoarena-aaei-fallback");
const IS_LOW_MEMORY_HOST = totalmem() <= 1.5 * 1024 * 1024 * 1024;
const MAX_CACHED_ARTIFACTS = IS_LOW_MEMORY_HOST ? 20 : 120;
const TEST_BATCH_CONCURRENCY = IS_LOW_MEMORY_HOST ? 1 : 4;

interface CompiledArtifact {
  command: string;
  args: string[];
  cwd: string;
  compileDurationMs: number;
  compileError?: string;
  spawnMissing?: boolean;
}

const JUDGE0_LANGUAGE_IDS: Partial<Record<ExecutionLanguage, number>> = {
  CPP: 54,
  CPP20: 54,
  C: 50,
  PYTHON: 71,
  JAVA: 62,
  JAVASCRIPT: 63,
};

@Injectable()
export class FallbackRunnerService {
  private readonly artifactCache = new Map<string, Promise<CompiledArtifact>>();
  private readonly testCaseEngine = new TestCaseEngineService();

  async execute(request: RunnerExecuteRequest): Promise<RunnerExecuteResponse> {
    const startedAt = performance.now();
    const isInteractiveRun =
      request.mode === "QUICK_RUN" || request.mode === "SIMULATION_RUN";

    const artifact = await this.getOrCompileArtifact(
      request.language,
      request.sourceCode,
      request.limits.compileTimeoutMs,
      process.platform === "linux" || !isInteractiveRun ? "-O2" : "-O0",
    );

    if (artifact.spawnMissing) {
      const judge0Fallback = await this.tryJudge0Fallback(request, startedAt);
      if (judge0Fallback) {
        return judge0Fallback;
      }
      return {
        protocolVersion: EXECUTION_PROTOCOL_VERSION,
        executionId: request.executionId,
        runnerId: "local-fallback",
        status: "COMPLETED",
        verdict: "INTERNAL_ERROR",
        compile: {
          succeeded: false,
          durationMs: artifact.compileDurationMs,
          output: `Compiler/runtime for ${request.language} is not installed on this host.`,
        },
        testResults: [],
        aggregate: {
          passedTests: 0,
          totalTests: request.testCases.length || 1,
          executionTimeMs: 0,
          peakMemoryKb: null,
        },
      };
    }

    if (artifact.compileError !== undefined) {
      return {
        protocolVersion: EXECUTION_PROTOCOL_VERSION,
        executionId: request.executionId,
        runnerId: "local-fallback",
        status: "COMPLETED",
        verdict: "COMPILATION_ERROR",
        compile: {
          succeeded: false,
          durationMs: artifact.compileDurationMs,
          output: artifact.compileError,
        },
        testResults: [],
        aggregate: {
          passedTests: 0,
          totalTests: request.testCases.length || 1,
          executionTimeMs: 0,
          peakMemoryKb: null,
        },
      };
    }

    const wantsRawBrackets =
      request.sourceCode.includes("'['") || request.sourceCode.includes('"["');

    const casesToRun: RunnerTestCaseSpec[] =
      request.testCases.length > 0
        ? request.testCases
        : [
            {
              id: "run-stdin",
              sortOrder: 1,
              visibility: "SAMPLE",
              input: wantsRawBrackets
                ? (request.stdin ?? "")
                : this.testCaseEngine.normalizeCompetitiveStdin(
                    request.stdin ?? "",
                  ),
              expectedOutput: "",
              comparator: "WHITESPACE_NORMALIZED",
            },
          ];

    const outcomes: RunnerTestCaseOutcome[] = [];
    const batchSize = request.failFast ? TEST_BATCH_CONCURRENCY : TEST_BATCH_CONCURRENCY;

    for (let i = 0; i < casesToRun.length; i += batchSize) {
      const slice = casesToRun.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        slice.map((tc) =>
          this.runSingleTestCase(
            artifact,
            tc,
            request,
            request.testCases.length === 0 &&
              (isInteractiveRun || request.mode === "SIMULATION_SUBMISSION"),
          ),
        ),
      );

      for (const outcome of batchResults) {
        outcomes.push(outcome);
        if (request.failFast && outcome.verdict !== "ACCEPTED") {
          break;
        }
      }

      if (
        request.failFast &&
        outcomes.some((o) => o.verdict !== "ACCEPTED")
      ) {
        break;
      }
    }

    const agg = aggregateVerdictFromOutcomes(outcomes);
    const totalExecMs = outcomes.reduce((sum, o) => sum + o.executionTimeMs, 0);

    return {
      protocolVersion: EXECUTION_PROTOCOL_VERSION,
      executionId: request.executionId,
      runnerId: "local-fallback",
      status: "COMPLETED",
      verdict: agg.verdict,
      compile: {
        succeeded: true,
        durationMs: artifact.compileDurationMs,
        output: "",
      },
      testResults: outcomes,
      aggregate: {
        passedTests: agg.passedTests,
        totalTests:
          request.testCases.length > 0
            ? request.testCases.length
            : outcomes.length,
        executionTimeMs: totalExecMs,
        peakMemoryKb: null,
      },
    };
  }

  private async runSingleTestCase(
    artifact: CompiledArtifact,
    tc: RunnerTestCaseSpec,
    request: RunnerExecuteRequest,
    skipExpectedComparison: boolean,
  ): Promise<RunnerTestCaseOutcome> {
    const startMs = performance.now();
    const res = await this.spawnProcess(artifact.command, artifact.args, {
      cwd: artifact.cwd,
      stdin: tc.input,
      timeoutMs: Math.max(200, Math.min(10_000, request.limits.timeLimitMs)),
      outputLimitBytes: request.limits.outputLimitBytes,
      env: {
        ...process.env,
        PYTHONIOENCODING: "utf-8",
      },
    });
    const elapsedMs = Math.max(1, Math.round(performance.now() - startMs));

    let verdict: ExecutionVerdict = "ACCEPTED";
    if (res.timedOut) {
      verdict = "TIME_LIMIT_EXCEEDED";
    } else if (res.outputExceeded) {
      verdict = "OUTPUT_LIMIT_EXCEEDED";
    } else if (res.exitCode !== 0) {
      verdict = "RUNTIME_ERROR";
    } else if (!skipExpectedComparison && tc.expectedOutput.trim().length > 0) {
      const matched = this.testCaseEngine.compareOutputs(
        res.stdout,
        tc.expectedOutput,
        tc.comparator,
        tc.floatTolerance,
      );
      if (!matched) {
        verdict = "WRONG_ANSWER";
      }
    }

    return {
      id: tc.id,
      sortOrder: tc.sortOrder,
      visibility: tc.visibility,
      verdict,
      executionTimeMs: elapsedMs,
      memoryUsedKb: null,
      exitCode: res.exitCode,
      signal: null,
      stdout: res.stdout,
      stderr: res.stderr,
    };
  }

  private getOrCompileArtifact(
    language: ExecutionLanguage,
    sourceCode: string,
    compileTimeoutMs: number,
    cppOptFlag: "-O0" | "-O2" = "-O0",
  ): Promise<CompiledArtifact> {
    const hash = createHash("sha256")
      .update(`${language}:${cppOptFlag}:${sourceCode}`)
      .digest("hex");

    const existing = this.artifactCache.get(hash);
    if (existing) {
      return existing;
    }

    if (this.artifactCache.size >= MAX_CACHED_ARTIFACTS) {
      const oldestKey = this.artifactCache.keys().next().value;
      if (oldestKey) {
        this.artifactCache.delete(oldestKey);
        void rm(join(FALLBACK_CACHE_DIR, oldestKey), {
          recursive: true,
          force: true,
        }).catch(() => undefined);
      }
    }

    const promise = this.compileArtifact(
      hash,
      language,
      sourceCode,
      compileTimeoutMs,
      cppOptFlag,
    ).then((artifact) => {
      if (artifact.spawnMissing) {
        this.artifactCache.delete(hash);
      }
      return artifact;
    });

    this.artifactCache.set(hash, promise);
    return promise;
  }

  private async compileArtifact(
    hash: string,
    language: ExecutionLanguage,
    sourceCode: string,
    compileTimeoutMs: number,
    cppOptFlag: "-O0" | "-O2" = "-O0",
  ): Promise<CompiledArtifact> {
    const workDir = join(FALLBACK_CACHE_DIR, hash);
    await mkdir(workDir, { recursive: true });
    const clampedCompileMs = Math.max(25_000, Math.min(45_000, compileTimeoutMs));

    if (language === "PYTHON") {
      const filePath = join(workDir, "main.py");
      await writeFile(filePath, sourceCode, "utf8");
      const candidates =
        process.platform === "win32" ? ["python", "python3"] : ["python3", "python"];
      for (const bin of candidates) {
        const probe = await this.spawnProcess(bin, ["--version"], {
          cwd: workDir,
          stdin: "",
          timeoutMs: 3_000,
          outputLimitBytes: 4_096,
        });
        if (!probe.spawnMissing) {
          return {
            command: bin,
            args: ["-I", filePath],
            cwd: workDir,
            compileDurationMs: 0,
          };
        }
      }
      return {
        command: candidates[0],
        args: ["-I", filePath],
        cwd: workDir,
        compileDurationMs: 0,
        spawnMissing: true,
      };
    }

    if (language === "JAVASCRIPT") {
      const filePath = join(workDir, "main.cjs");
      await writeFile(filePath, sourceCode, "utf8");
      return {
        command: process.execPath,
        args: [filePath],
        cwd: workDir,
        compileDurationMs: 0,
      };
    }

    if (language === "CPP" || language === "CPP20" || language === "C") {
      const isC = language === "C";
      const compiler = isC ? "gcc" : "g++";
      const stdFlag = isC
        ? "-std=c11"
        : language === "CPP20"
          ? "-std=c++20"
          : "-std=c++17";
      const srcPath = join(workDir, isC ? "main.c" : "main.cpp");
      const exePath = join(
        workDir,
        process.platform === "win32" ? "main.exe" : "main",
      );
      await writeFile(srcPath, sourceCode, "utf8");

      const cStart = performance.now();
      const pchArgs =
        isC || IS_LOW_MEMORY_HOST || process.platform === "linux"
          ? []
          : await ensureCppPchArgs("g++", stdFlag, cppOptFlag, clampedCompileMs);
      const compile = await this.spawnProcess(
        compiler,
        [...pchArgs, cppOptFlag, stdFlag, "-pipe", srcPath, "-o", exePath],
        {
          cwd: workDir,
          stdin: "",
          timeoutMs: clampedCompileMs,
          outputLimitBytes: 65_536,
        },
      );
      const compileDurationMs = Math.max(1, Math.round(performance.now() - cStart));

      const outOfMemoryCompile =
        /cannot allocate memory|std::bad_alloc|killed program cc1plus/i.test(
          `${compile.stderr}\n${compile.stdout}`,
        );

      if (compile.spawnMissing || (outOfMemoryCompile && process.env.JUDGE0_BASE_URL)) {
        return {
          command: exePath,
          args: [],
          cwd: workDir,
          compileDurationMs,
          spawnMissing: true,
        };
      }
      if (compile.timedOut) {
        return {
          command: exePath,
          args: [],
          cwd: workDir,
          compileDurationMs,
          compileError: "Compilation timed out.",
        };
      }
      if (compile.exitCode !== 0) {
        return {
          command: exePath,
          args: [],
          cwd: workDir,
          compileDurationMs,
          compileError: compile.stderr || compile.stdout || "Compilation failed.",
        };
      }
      return {
        command: exePath,
        args: [],
        cwd: workDir,
        compileDurationMs,
      };
    }

    if (language === "JAVA") {
      const srcPath = join(workDir, "Main.java");
      await writeFile(srcPath, sourceCode, "utf8");

      const cStart = performance.now();
      const compile = await this.spawnProcess("javac", [srcPath], {
        cwd: workDir,
        stdin: "",
        timeoutMs: clampedCompileMs,
        outputLimitBytes: 65_536,
      });
      const compileDurationMs = Math.max(1, Math.round(performance.now() - cStart));

      if (compile.spawnMissing) {
        return {
          command: "java",
          args: ["-cp", workDir, "Main"],
          cwd: workDir,
          compileDurationMs,
          spawnMissing: true,
        };
      }
      if (compile.timedOut) {
        return {
          command: "java",
          args: ["-cp", workDir, "Main"],
          cwd: workDir,
          compileDurationMs,
          compileError: "Compilation timed out.",
        };
      }
      if (compile.exitCode !== 0) {
        return {
          command: "java",
          args: ["-cp", workDir, "Main"],
          cwd: workDir,
          compileDurationMs,
          compileError: compile.stderr || compile.stdout || "Compilation failed.",
        };
      }
      return {
        command: "java",
        args: ["-cp", workDir, "Main"],
        cwd: workDir,
        compileDurationMs,
      };
    }

    return {
      command: "",
      args: [],
      cwd: workDir,
      compileDurationMs: 0,
      spawnMissing: true,
    };
  }

  private async tryJudge0Fallback(
    request: RunnerExecuteRequest,
    startedAt: number,
  ): Promise<RunnerExecuteResponse | null> {
    const baseUrl = process.env.JUDGE0_BASE_URL?.trim().replace(/\/+$/, "");
    const languageId = JUDGE0_LANGUAGE_IDS[request.language];
    if (!baseUrl || !languageId) {
      return null;
    }

    const wantsRawBrackets =
      request.sourceCode.includes("'['") || request.sourceCode.includes('"["');

    const casesToRun: RunnerTestCaseSpec[] =
      request.testCases.length > 0
        ? request.testCases
        : [
            {
              id: "run-stdin",
              sortOrder: 1,
              visibility: "SAMPLE",
              input: wantsRawBrackets
                ? (request.stdin ?? "")
                : this.testCaseEngine.normalizeCompetitiveStdin(
                    request.stdin ?? "",
                  ),
              expectedOutput: "",
              comparator: "WHITESPACE_NORMALIZED",
            },
          ];

    const outcomes: RunnerTestCaseOutcome[] = [];
    for (const tc of casesToRun) {
      const res = await fetch(
        `${baseUrl}/submissions?base64_encoded=false&wait=true`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            language_id: languageId,
            source_code: request.sourceCode,
            stdin: tc.input,
            cpu_time_limit: Math.max(1, request.limits.timeLimitMs / 1000),
          }),
          signal: AbortSignal.timeout(15_000),
        },
      ).catch(() => null);

      if (!res || !res.ok) {
        return null;
      }

      const data = (await res.json()) as {
        status?: { id?: number };
        stdout?: string | null;
        stderr?: string | null;
        compile_output?: string | null;
        time?: string | null;
        memory?: number | null;
      };

      const statusId = data.status?.id ?? 13;
      if (statusId === 6) {
        return {
          protocolVersion: EXECUTION_PROTOCOL_VERSION,
          executionId: request.executionId,
          runnerId: "judge0-fallback",
          status: "COMPLETED",
          verdict: "COMPILATION_ERROR",
          compile: {
            succeeded: false,
            durationMs: Math.round(performance.now() - startedAt),
            output: data.compile_output ?? "Compilation failed.",
          },
          testResults: [],
          aggregate: {
            passedTests: 0,
            totalTests: request.testCases.length || 1,
            executionTimeMs: 0,
            peakMemoryKb: null,
          },
        };
      }

      let verdict: ExecutionVerdict = "ACCEPTED";
      if (statusId === 5) verdict = "TIME_LIMIT_EXCEEDED";
      else if (statusId !== 3) verdict = "RUNTIME_ERROR";
      else if (
        request.testCases.length > 0 &&
        tc.expectedOutput.trim().length > 0 &&
        !this.testCaseEngine.compareOutputs(
          data.stdout ?? "",
          tc.expectedOutput,
          tc.comparator,
          tc.floatTolerance,
        )
      ) {
        verdict = "WRONG_ANSWER";
      }

      outcomes.push({
        id: tc.id,
        sortOrder: tc.sortOrder,
        visibility: tc.visibility,
        verdict,
        executionTimeMs: Math.round(Number(data.time ?? "0") * 1000) || 1,
        memoryUsedKb: data.memory ?? null,
        exitCode: verdict === "ACCEPTED" || verdict === "WRONG_ANSWER" ? 0 : 1,
        signal: null,
        stdout: data.stdout ?? "",
        stderr: data.stderr ?? "",
      });

      if (request.failFast && verdict !== "ACCEPTED") {
        break;
      }
    }

    const agg = aggregateVerdictFromOutcomes(outcomes);
    return {
      protocolVersion: EXECUTION_PROTOCOL_VERSION,
      executionId: request.executionId,
      runnerId: "judge0-fallback",
      status: "COMPLETED",
      verdict: agg.verdict,
      compile: {
        succeeded: true,
        durationMs: 0,
        output: "",
      },
      testResults: outcomes,
      aggregate: {
        passedTests: agg.passedTests,
        totalTests:
          request.testCases.length > 0
            ? request.testCases.length
            : outcomes.length,
        executionTimeMs: outcomes.reduce((s, o) => s + o.executionTimeMs, 0),
        peakMemoryKb: null,
      },
    };
  }

  private spawnProcess(
    command: string,
    args: string[],
    options: {
      cwd: string;
      stdin: string;
      timeoutMs: number;
      outputLimitBytes: number;
      env?: NodeJS.ProcessEnv;
    },
  ): Promise<{
    stdout: string;
    stderr: string;
    exitCode: number | null;
    timedOut: boolean;
    outputExceeded: boolean;
    spawnMissing: boolean;
  }> {
    return new Promise((resolve) => {
      const maxCapture = Math.max(4_096, options.outputLimitBytes);
      let stdout = "";
      let stderr = "";
      let timedOut = false;
      let outputExceeded = false;
      let settled = false;

      const child = spawn(command, args, {
        cwd: options.cwd,
        env: options.env ?? process.env,
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true,
      });

      const timer = setTimeout(() => {
        timedOut = true;
        try {
          child.kill("SIGKILL");
        } catch {
          // Ignore kill errors.
        }
      }, options.timeoutMs);

      child.stdout?.on("data", (chunk: Buffer) => {
        const text = chunk.toString("utf8");
        if (stdout.length + text.length > maxCapture) {
          stdout += text.slice(0, Math.max(0, maxCapture - stdout.length));
          outputExceeded = true;
          try {
            child.kill("SIGKILL");
          } catch {
            // Ignore kill errors.
          }
          return;
        }
        stdout += text;
      });

      child.stderr?.on("data", (chunk: Buffer) => {
        if (stderr.length < maxCapture) {
          stderr += chunk.toString("utf8").slice(0, maxCapture - stderr.length);
        }
      });

      child.on("error", (err: NodeJS.ErrnoException) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({
          stdout,
          stderr: err.message,
          exitCode: 1,
          timedOut: false,
          outputExceeded: false,
          spawnMissing: err.code === "ENOENT",
        });
      });

      child.on("close", (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({
          stdout,
          stderr,
          exitCode: code,
          timedOut,
          outputExceeded,
          spawnMissing: false,
        });
      });

      if (child.stdin) {
        child.stdin.on("error", () => {
          // Ignore EPIPE when child exits before consuming stdin.
        });
        child.stdin.end(options.stdin);
      }
    });
  }
}
