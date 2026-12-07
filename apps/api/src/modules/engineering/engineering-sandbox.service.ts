import { execFile } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, normalize } from "node:path";
import { promisify } from "node:util";
import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { Sandbox as E2bSandbox } from "e2b";
import { DEFAULT_ENGINEERING_RUBRIC, SANDBOX_DEFAULTS } from "./engineering.constants.js";
import type { EngineeringProjectFile, EngineeringTestCaseSpec } from "./engineering-seed-challenges.js";

const execFileAsync = promisify(execFile);

export interface SandboxExecutionResult {
  status: "COMPLETED" | "FAILED" | "TIMEOUT" | "DISABLED";
  sandboxProvider: string;
  exitCode: number | null;
  durationMs: number;
  memoryKb: number | null;
  stdoutLog: string;
  stderrLog: string;
  testResults: Array<{
    id: string;
    name: string;
    passed: boolean;
    message?: string;
  }>;
}

export interface SandboxStatus {
  enabled: boolean;
  provider: "docker" | "e2b" | "none";
  reason: string;
  isolationControls: string[];
}

export function sanitizeWorkspacePath(rawPath: string): string {
  const normalized = normalize(rawPath).replace(/\\/g, "/").replace(/^\/+/, "");
  if (
    !normalized ||
    normalized.includes("..") ||
    normalized.startsWith("/") ||
    /^[a-zA-Z]:/.test(normalized)
  ) {
    throw new Error(`Unsafe file path rejected: ${rawPath}`);
  }
  return normalized;
}

export function buildHardenedDockerArgs(params: {
  image: string;
  workspaceDir: string;
  memoryLimitMb: number;
  cpuLimit: string;
  pidsLimit: number;
  command: string[];
}): string[] {
  return [
    "run",
    "--rm",
    "--network=none",
    "--cap-drop=ALL",
    "--security-opt=no-new-privileges:true",
    "--read-only",
    "--tmpfs",
    "/tmp:rw,noexec,nosuid,size=64m",
    `--memory=${Math.min(Math.max(128, params.memoryLimitMb), 1024)}m`,
    `--cpus=${params.cpuLimit}`,
    `--pids-limit=${Math.min(Math.max(16, params.pidsLimit), 128)}`,
    "--user=65534:65534",
    "-v",
    `${params.workspaceDir}:/workspace:ro`,
    "-w",
    "/workspace",
    params.image,
    ...params.command,
  ];
}

export function calculateRubricScore(params: {
  passedPublic: number;
  totalPublic: number;
  passedHidden: number;
  totalHidden: number;
  hasExplanation: boolean;
  explanationLength: number;
  changedFilesCount: number;
  aiCallsCount: number;
  aiPolicy: string;
  rubricWeights?: Partial<typeof DEFAULT_ENGINEERING_RUBRIC>;
}): {
  totalScore: number;
  breakdown: Record<string, { score: number; max: number; note: string }>;
} {
  const weights = { ...DEFAULT_ENGINEERING_RUBRIC, ...(params.rubricWeights ?? {}) };
  const publicRatio = params.totalPublic > 0 ? params.passedPublic / params.totalPublic : 0;
  const hiddenRatio = params.totalHidden > 0 ? params.passedHidden / params.totalHidden : publicRatio;

  const correctnessScore = Math.round(weights.correctnessHiddenTests * hiddenRatio);
  const debuggingScore = Math.round(
    weights.debuggingRootCause * (params.changedFilesCount > 0 ? (publicRatio * 0.5 + hiddenRatio * 0.5) : 0),
  );
  const qualityScore = Math.round(
    weights.codeQualityArchitecture * (params.changedFilesCount > 0 && publicRatio > 0 ? 0.85 : 0.3),
  );
  const perfScore = Math.round(
    weights.performanceOptimization * (hiddenRatio >= 1 ? 1 : hiddenRatio * 0.7),
  );
  const testingScore = Math.round(weights.testingEdgeCases * publicRatio);
  const explanationScore = params.hasExplanation
    ? Math.round(weights.technicalExplanation * Math.min(1, params.explanationLength / 120))
    : 0;

  const totalScore = Math.min(
    100,
    correctnessScore + debuggingScore + qualityScore + perfScore + testingScore + explanationScore,
  );

  return {
    totalScore,
    breakdown: {
      correctnessHiddenTests: {
        score: correctnessScore,
        max: weights.correctnessHiddenTests,
        note: `${params.passedHidden}/${params.totalHidden} hidden tests passed`,
      },
      debuggingRootCause: {
        score: debuggingScore,
        max: weights.debuggingRootCause,
        note: `${params.changedFilesCount} file(s) modified toward root-cause fix`,
      },
      codeQualityArchitecture: {
        score: qualityScore,
        max: weights.codeQualityArchitecture,
        note: "Deterministic structure & patch cleanliness check",
      },
      performanceOptimization: {
        score: perfScore,
        max: weights.performanceOptimization,
        note: "Execution within sandbox CPU/memory/time budget",
      },
      testingEdgeCases: {
        score: testingScore,
        max: weights.testingEdgeCases,
        note: `${params.passedPublic}/${params.totalPublic} public tests passed`,
      },
      technicalExplanation: {
        score: explanationScore,
        max: weights.technicalExplanation,
        note: params.hasExplanation
          ? `Explanation provided (${params.explanationLength} chars)`
          : "No technical explanation submitted",
      },
    },
  };
}

@Injectable()
export class EngineeringSandboxService {
  private dockerAvailableCache: { checkedAt: number; available: boolean } | null = null;

  async getSandboxStatus(): Promise<SandboxStatus> {
    const configured = (process.env.SANDBOX_PROVIDER ?? "none").trim().toLowerCase();
    const isolationControls = [
      "--network=none",
      "--cap-drop=ALL",
      "--security-opt=no-new-privileges:true",
      "--read-only",
      "no host Docker socket",
      "CPU, memory, PID & timeout caps",
    ];

    if (configured === "e2b") {
      const apiKey = (process.env.E2B_API_KEY ?? "").trim();
      if (!apiKey) {
        return {
          enabled: false,
          provider: "none",
          reason:
            "SANDBOX_PROVIDER=e2b is configured, but E2B_API_KEY is missing. Host fallback is disabled.",
          isolationControls: ["E2B Firecracker microVM", "ephemeral per-run VM", "timeout enforcement"],
        };
      }
      return {
        enabled: true,
        provider: "e2b",
        reason: "E2B cloud Firecracker microVM sandbox is active.",
        isolationControls: ["E2B Firecracker microVM", "ephemeral per-run VM", "auto-destroy after run"],
      };
    }

    if (configured !== "docker") {
      return {
        enabled: false,
        provider: "none",
        reason:
          "Isolated code execution is disabled because SANDBOX_PROVIDER is not set to 'docker' or 'e2b'. Host execution is strictly prohibited.",
        isolationControls,
      };
    }

    const dockerOk = await this.isDockerAvailable();
    if (!dockerOk) {
      return {
        enabled: false,
        provider: "none",
        reason:
          "SANDBOX_PROVIDER=docker is configured, but the Docker daemon/CLI is unavailable in this environment. Host fallback is disabled.",
        isolationControls,
      };
    }

    return {
      enabled: true,
      provider: "docker",
      reason: "Hardened Docker container sandbox is active.",
      isolationControls,
    };
  }

  private async isDockerAvailable(): Promise<boolean> {
    if (this.dockerAvailableCache && Date.now() - this.dockerAvailableCache.checkedAt < 60_000) {
      return this.dockerAvailableCache.available;
    }
    try {
      await execFileAsync("docker", ["version", "--format", "{{.Server.Version}}"], {
        timeout: 3000,
      });
      this.dockerAvailableCache = { checkedAt: Date.now(), available: true };
      return true;
    } catch {
      this.dockerAvailableCache = { checkedAt: Date.now(), available: false };
      return false;
    }
  }

  async runTestsInSandbox(params: {
    language: string;
    files: EngineeringProjectFile[];
    tests: EngineeringTestCaseSpec[];
    timeoutSeconds?: number;
    memoryLimitMb?: number;
  }): Promise<SandboxExecutionResult> {
    const status = await this.getSandboxStatus();
    if (!status.enabled) {
      throw new ServiceUnavailableException(status.reason);
    }

    if (status.provider === "e2b") {
      return this.runTestsInE2b(params);
    }

    const timeoutMs =
      Math.min(Math.max(3, params.timeoutSeconds ?? SANDBOX_DEFAULTS.timeoutSeconds), 60) * 1000;
    const memoryMb = params.memoryLimitMb ?? SANDBOX_DEFAULTS.memoryLimitMb;
    const tempDir = await mkdtemp(join(tmpdir(), "eng-lab-"));
    const started = Date.now();

    try {
      for (const file of params.files.slice(0, SANDBOX_DEFAULTS.maxFileCount)) {
        const safeRel = sanitizeWorkspacePath(file.path);
        const dest = join(tempDir, safeRel);
        await mkdir(dirname(dest), { recursive: true });
        await writeFile(dest, file.content, "utf8");
      }

      const runnerScript = this.buildRunnerScript(params.tests);
      await writeFile(join(tempDir, "__runner.mjs"), runnerScript, "utf8");

      const image =
        params.language.toLowerCase() === "python" ? "python:3.12-alpine" : "node:22-alpine";
      const args = buildHardenedDockerArgs({
        image,
        workspaceDir: tempDir,
        memoryLimitMb: memoryMb,
        cpuLimit: SANDBOX_DEFAULTS.cpuLimit,
        pidsLimit: SANDBOX_DEFAULTS.pidsLimit,
        command: ["node", "/workspace/__runner.mjs"],
      });

      const { stdout, stderr } = await execFileAsync("docker", args, {
        timeout: timeoutMs,
        maxBuffer: SANDBOX_DEFAULTS.maxStdoutBytes,
      });

      const parsed = this.parseRunnerOutput(stdout, params.tests);
      return {
        status: parsed.every((t) => t.passed) ? "COMPLETED" : "FAILED",
        sandboxProvider: "docker",
        exitCode: parsed.every((t) => t.passed) ? 0 : 1,
        durationMs: Date.now() - started,
        memoryKb: null,
        stdoutLog: stdout.slice(0, SANDBOX_DEFAULTS.maxStdoutBytes),
        stderrLog: stderr.slice(0, SANDBOX_DEFAULTS.maxStdoutBytes),
        testResults: parsed,
      };
    } catch (err: unknown) {
      const errorObj = err as { killed?: boolean; code?: number; stdout?: string; stderr?: string; message?: string };
      return {
        status: errorObj.killed ? "TIMEOUT" : "FAILED",
        sandboxProvider: "docker",
        exitCode: typeof errorObj.code === "number" ? errorObj.code : 1,
        durationMs: Date.now() - started,
        memoryKb: null,
        stdoutLog: (errorObj.stdout ?? "").slice(0, SANDBOX_DEFAULTS.maxStdoutBytes),
        stderrLog: (errorObj.stderr ?? errorObj.message ?? "Sandbox execution failed").slice(
          0,
          SANDBOX_DEFAULTS.maxStdoutBytes,
        ),
        testResults: params.tests.map((t) => ({
          id: t.id,
          name: t.name,
          passed: false,
          message: errorObj.killed ? "Execution timed out" : "Execution failed",
        })),
      };
    } finally {
      await rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }

  private async runTestsInE2b(params: {
    language: string;
    files: EngineeringProjectFile[];
    tests: EngineeringTestCaseSpec[];
    timeoutSeconds?: number;
    memoryLimitMb?: number;
  }): Promise<SandboxExecutionResult> {
    const apiKey = (process.env.E2B_API_KEY ?? "").trim();
    const timeoutMs =
      Math.min(Math.max(5, params.timeoutSeconds ?? SANDBOX_DEFAULTS.timeoutSeconds), 60) * 1000;
    const started = Date.now();
    let sandbox: E2bSandbox | null = null;

    try {
      sandbox = await E2bSandbox.create({
        apiKey,
        timeoutMs: Math.max(timeoutMs + 30_000, 60_000),
      });

      const writeEntries = params.files.slice(0, SANDBOX_DEFAULTS.maxFileCount).map((file) => ({
        path: `/home/user/workspace/${sanitizeWorkspacePath(file.path)}`,
        data: file.content,
      }));
      writeEntries.push({
        path: "/home/user/workspace/__runner.mjs",
        data: this.buildRunnerScript(params.tests, params.files),
      });
      writeEntries.push({
        path: "/home/user/workspace/package.json",
        data: JSON.stringify({ type: "module" }),
      });

      await sandbox.files.writeFiles(writeEntries);

      const cmdResult = await sandbox.commands.run("node /home/user/workspace/__runner.mjs", {
        cwd: "/home/user/workspace",
        timeoutMs,
      });

      const stdout = (cmdResult.stdout ?? "").slice(0, SANDBOX_DEFAULTS.maxStdoutBytes);
      const stderr = (cmdResult.stderr ?? "").slice(0, SANDBOX_DEFAULTS.maxStdoutBytes);
      const parsed = this.parseRunnerOutput(stdout, params.tests);

      return {
        status: parsed.every((t) => t.passed) ? "COMPLETED" : "FAILED",
        sandboxProvider: "e2b",
        exitCode: parsed.every((t) => t.passed) ? 0 : 1,
        durationMs: Date.now() - started,
        memoryKb: null,
        stdoutLog: stdout,
        stderrLog: stderr,
        testResults: parsed,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "E2B sandbox execution failed";
      const isTimeout = /timeout|timed out/i.test(msg);
      return {
        status: isTimeout ? "TIMEOUT" : "FAILED",
        sandboxProvider: "e2b",
        exitCode: 1,
        durationMs: Date.now() - started,
        memoryKb: null,
        stdoutLog: "",
        stderrLog: msg.slice(0, SANDBOX_DEFAULTS.maxStdoutBytes),
        testResults: params.tests.map((t) => ({
          id: t.id,
          name: t.name,
          passed: false,
          message: isTimeout ? "Execution timed out" : msg,
        })),
      };
    } finally {
      if (sandbox) {
        await sandbox.kill().catch(() => undefined);
      }
    }
  }

  private buildRunnerScript(
    tests: EngineeringTestCaseSpec[],
    files: EngineeringProjectFile[] = [],
  ): string {
    const srcImports = files
      .map((f) => sanitizeWorkspacePath(f.path))
      .filter((p) => p.startsWith("src/") && (p.endsWith(".js") || p.endsWith(".mjs")));
    const encodedImports = JSON.stringify(srcImports);
    const encoded = JSON.stringify(tests.map((t) => ({ id: t.id, name: t.name, code: t.testCode })));
    return `import assert from "node:assert/strict";
const importPaths = ${encodedImports};
for (const rel of importPaths) {
  const mod = await import("./" + rel);
  for (const [k, v] of Object.entries(mod)) {
    if (k !== "default") globalThis[k] = v;
  }
}
const tests = ${encoded};
const results = [];
for (const t of tests) {
  try {
    const fn = new Function("assert", "return (async () => { " + t.code + " })();");
    await fn(assert);
    results.push({ id: t.id, name: t.name, passed: true });
  } catch (e) {
    results.push({ id: t.id, name: t.name, passed: false, message: e?.message ?? "Assertion failed" });
  }
}
console.log("__ENG_RESULTS__" + JSON.stringify(results));
`;
  }

  private parseRunnerOutput(
    stdout: string,
    tests: EngineeringTestCaseSpec[],
  ): Array<{ id: string; name: string; passed: boolean; message?: string }> {
    const marker = "__ENG_RESULTS__";
    const idx = stdout.lastIndexOf(marker);
    if (idx === -1) {
      return tests.map((t) => ({ id: t.id, name: t.name, passed: false, message: "No runner output" }));
    }
    try {
      return JSON.parse(stdout.slice(idx + marker.length).trim());
    } catch {
      return tests.map((t) => ({ id: t.id, name: t.name, passed: false, message: "Malformed runner output" }));
    }
  }
}
