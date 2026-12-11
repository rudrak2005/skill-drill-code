import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  BadRequestException,
  ConflictException,
  GatewayTimeoutException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";

import { getPrismaClient } from "@algoarenaai/database";
import { ensureCppPchArgs } from "../execution/cpp-pch.util.js";

import {
  SUPPORTED_CODE_LANGUAGES,
  type ExecuteProblemCodeDto,
  type SupportedCodeLanguage,
} from "./dto/execute-problem-code.dto.js";

type Judge0Status = {
  id: number;
  description: string;
};

type Judge0Result = {
  token?: string;
  status?: Judge0Status;
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  message?: string | null;
  time?: string | null;
  memory?: number | null;
};

type StoredVerdict =
  | "ACCEPTED"
  | "WRONG_ANSWER"
  | "COMPILATION_ERROR"
  | "RUNTIME_ERROR"
  | "TIME_LIMIT_EXCEEDED"
  | "MEMORY_LIMIT_EXCEEDED"
  | "OUTPUT_LIMIT_EXCEEDED"
  | "INTERNAL_ERROR";

interface SubmitResult {
  submissionId: string;
  problemSlug: string;
  language: SupportedCodeLanguage;
  verdict: StoredVerdict;
  passedTestCases: number;
  totalTestCases: number;
  executionTimeMs: number;
  memoryKb: number | null;
  submittedAt: Date;
  compileOutput: string;
  runtimeError: string;
  idempotentReplay?: boolean;
}

interface StoredSubmissionForReplay {
  id: string;
  requestHash: string | null;
  language: string;
  verdict: StoredVerdict;
  passedTestCases: number;
  totalTestCases: number;
  executionTimeMs: number | null;
  memoryKb: number | null;
  createdAt: Date;
  problem: {
    slug: string;
  };
}

const LANGUAGE_IDS: Record<SupportedCodeLanguage, number> = {
  CPP: 54,
  PYTHON: 71,
  JAVASCRIPT: 63,
  JAVA: 62,
};

const MAX_SOURCE_LENGTH = 50_000;
const MAX_STDIN_LENGTH = 20_000;
const MAX_TEST_CASES_PER_SUBMISSION = 50;
const MAX_RUN_OUTPUT_LENGTH = 10_000;

const MAX_POLL_ATTEMPTS = 40;
const POLL_INTERVAL_MS = 250;
const RUN_TIMEOUT_MS = 30_000;
const SUBMIT_TIMEOUT_MS = 120_000;
const JUDGE0_REQUEST_TIMEOUT_MS = 10_000;
const LOCAL_COMPILE_TIMEOUT_MS = 25_000;
const LOCAL_RUNNER_CACHE_DIR = join(tmpdir(), "algoarena-runner-cache");
const MAX_LOCAL_CACHE_ENTRIES = 200;

interface LocalArtifact {
  command: string;
  args: string[];
  cwd: string;
  compileError?: string;
}

@Injectable()
export class CodeExecutionService {
  private readonly prisma = getPrismaClient();

  /*
   * Coalesces identical concurrent Submit requests within this API instance.
   * Persistent idempotency keys also protect retries across restarts/instances
   * from creating duplicate submission records.
   */
  private readonly inFlightSubmissions = new Map<
    string,
    {
      requestHash: string;
      promise: Promise<SubmitResult>;
    }
  >();
  private readonly localArtifactCache = new Map<
    string,
    Promise<LocalArtifact | null>
  >();

  async run(slug: string, body: ExecuteProblemCodeDto) {
    const normalized = this.validateRequest(slug, body, true);
    const problem = await this.getPublishedProblem(normalized.slug);
    const version = problem.publishedVersion;

    if (!version) {
      throw new NotFoundException("Problem not found.");
    }

    const result = await this.execute(
      normalized.language,
      normalized.sourceCode,
      normalized.stdin,
      version.timeLimitMs,
      version.memoryLimitMb,
      Date.now() + RUN_TIMEOUT_MS,
    );

    const verdict = this.mapStatus(result.status?.id);

    return {
      problemSlug: problem.slug,
      language: normalized.language,
      verdict,
      status: result.status?.description ?? "Unknown",
      output: this.limitOutput(result.stdout ?? ""),
      stderr: this.limitOutput(result.stderr ?? ""),
      compileOutput: this.limitOutput(result.compile_output ?? ""),
      message: this.limitOutput(result.message ?? ""),
      executionTimeMs: this.toMilliseconds(result.time),
      memoryKb: result.memory ?? null,
      executed: true,
    };
  }

  async runStandalone(body: {
    language: string;
    sourceCode: string;
    stdin?: string;
  }) {
    const rawLang =
      typeof body.language === "string" ? body.language.trim().toUpperCase() : "";
    if (!SUPPORTED_CODE_LANGUAGES.includes(rawLang as SupportedCodeLanguage)) {
      throw new BadRequestException("Unsupported programming language.");
    }
    const language = rawLang as SupportedCodeLanguage;
    const sourceCode = typeof body.sourceCode === "string" ? body.sourceCode : "";
    if (!sourceCode.trim() || sourceCode.length > MAX_SOURCE_LENGTH) {
      throw new BadRequestException(
        `Source code must be between 1 and ${MAX_SOURCE_LENGTH} characters.`,
      );
    }
    const stdin = typeof body.stdin === "string" ? body.stdin : "";
    if (stdin.length > MAX_STDIN_LENGTH) {
      throw new BadRequestException(
        `Custom input must be at most ${MAX_STDIN_LENGTH} characters.`,
      );
    }

    const result = await this.execute(
      language,
      sourceCode,
      stdin,
      3000,
      256,
      Date.now() + RUN_TIMEOUT_MS,
    );

    const verdict = this.mapStatus(result.status?.id);

    return {
      language,
      verdict,
      status: result.status?.description ?? "Unknown",
      output: this.limitOutput(result.stdout ?? ""),
      stderr: this.limitOutput(result.stderr ?? ""),
      compileOutput: this.limitOutput(result.compile_output ?? ""),
      message: this.limitOutput(result.message ?? ""),
      executionTimeMs: this.toMilliseconds(result.time),
      memoryKb: result.memory ?? null,
      executed: true,
    };
  }

  async submit(
    slug: string,
    userId: string,
    body: ExecuteProblemCodeDto,
    rawIdempotencyKey?: string,
  ): Promise<SubmitResult> {
    const normalized = this.validateRequest(slug, body, false);
    const idempotencyKey =
      this.validateIdempotencyKey(rawIdempotencyKey);

    const requestHash = this.makeRequestHash(
      normalized.slug,
      normalized.language,
      normalized.sourceCode,
    );

    const flightKey = idempotencyKey
      ? `${userId}:key:${idempotencyKey}`
      : `${userId}:fingerprint:${requestHash}`;

    const currentFlight = this.inFlightSubmissions.get(flightKey);

    if (currentFlight) {
      if (currentFlight.requestHash !== requestHash) {
        throw new ConflictException(
          "This idempotency key was already used with a different request.",
        );
      }

      return currentFlight.promise;
    }

    const promise = this.submitOnce(
      normalized,
      userId,
      idempotencyKey,
      requestHash,
    ).then(async (result) => {
      if (result.verdict === "ACCEPTED") {
        await this.recordFirstSolveRewards(userId, result.submissionId);
      }
      return result;
    });

    this.inFlightSubmissions.set(flightKey, {
      requestHash,
      promise,
    });

    try {
      return await promise;
    } finally {
      if (this.inFlightSubmissions.get(flightKey)?.promise === promise) {
        this.inFlightSubmissions.delete(flightKey);
      }
    }
  }

  private async recordFirstSolveRewards(
    userId: string,
    submissionId: string,
  ): Promise<void> {
    const submission = await this.prisma.problemSubmission.findFirst({
      where: {
        id: submissionId,
        userId,
        verdict: "ACCEPTED",
        problem: {
          is: {
            status: "PUBLISHED",
            visibility: "PUBLIC",
            publishedVersionId: { not: null },
          },
        },
      },
      select: {
        id: true,
        problemId: true,
        problemVersion: { select: { difficulty: true } },
      },
    });

    if (!submission) return;

    const rewards = {
      ROOKIE: { xp: 10, rating: 5 },
      CORE: { xp: 20, rating: 10 },
      ELITE: { xp: 35, rating: 20 },
      APEX: { xp: 55, rating: 35 },
      QUANTUM: { xp: 80, rating: 50 },
      MINDBEND: { xp: 120, rating: 75 },
    } as const;
    const reward = rewards[submission.problemVersion.difficulty];

    try {
      await this.prisma.$transaction(async (tx) => {
        const existing = await tx.xpEvent.findUnique({
          where: {
            userId_problemId: {
              userId,
              problemId: submission.problemId,
            },
          },
          select: { id: true },
        });

        if (existing) return;

        const account = await tx.userGamification.upsert({
          where: { userId },
          create: { userId, totalXp: 0, rating: 1200 },
          update: {},
          select: { rating: true },
        });

        const ratingAfter = account.rating + reward.rating;

        await tx.xpEvent.create({
          data: {
            userId,
            problemId: submission.problemId,
            submissionId: submission.id,
            amount: reward.xp,
            reason: "FIRST_ACCEPTED_SOLVE",
          },
        });

        await tx.ratingEvent.create({
          data: {
            userId,
            problemId: submission.problemId,
            submissionId: submission.id,
            ratingBefore: account.rating,
            ratingAfter,
            delta: reward.rating,
            reason: "FIRST_ACCEPTED_SOLVE",
          },
        });

        await tx.userGamification.update({
          where: { userId },
          data: {
            totalXp: { increment: reward.xp },
            rating: { increment: reward.rating },
          },
        });
      });
    } catch (error) {
      // Concurrent Accepted submissions may race; the unique user/problem ledger
      // guarantees only one transaction can award rewards for this problem.
      if (this.isUniqueConstraintError(error)) {
        const existing = await this.prisma.xpEvent.findUnique({
          where: {
            userId_problemId: {
              userId,
              problemId: submission.problemId,
            },
          },
          select: { id: true },
        });
        if (existing) return;
      }
      throw error;
    }
  }
  private async submitOnce(
    normalized: {
      slug: string;
      language: SupportedCodeLanguage;
      sourceCode: string;
      stdin: string;
    },
    userId: string,
    idempotencyKey: string | undefined,
    requestHash: string,
  ): Promise<SubmitResult> {
    if (idempotencyKey) {
      const existing = await this.findExistingSubmission(
        userId,
        idempotencyKey,
      );

      if (existing) {
        return this.replayExistingSubmission(existing, requestHash);
      }
    }

    const problem = await this.getPublishedProblem(normalized.slug);
    const version = problem.publishedVersion;

    if (!version) {
      throw new NotFoundException("Problem not found.");
    }

    const testCases = version.testCases;

    if (testCases.length === 0) {
      throw new BadRequestException(
        "This problem has no configured test cases yet.",
      );
    }

    if (testCases.length > MAX_TEST_CASES_PER_SUBMISSION) {
      throw new BadRequestException(
        `This problem exceeds the limit of ${MAX_TEST_CASES_PER_SUBMISSION} test cases.`,
      );
    }

    const deadlineAt = Date.now() + SUBMIT_TIMEOUT_MS;

    let passedTestCases = 0;
    let totalExecutionTimeMs = 0;
    let peakMemoryKb = 0;
    let finalVerdict: StoredVerdict = "ACCEPTED";
    let compileOutput = "";
    let runtimeError = "";

    for (const testCase of testCases) {
      const result = await this.execute(
        normalized.language,
        normalized.sourceCode,
        testCase.input,
        version.timeLimitMs,
        version.memoryLimitMb,
        deadlineAt,
      );

      totalExecutionTimeMs += this.toMilliseconds(result.time);
      peakMemoryKb = Math.max(peakMemoryKb, result.memory ?? 0);

      const verdict = this.mapStatus(result.status?.id);

      if (verdict !== "ACCEPTED") {
        finalVerdict = verdict;
        compileOutput = result.compile_output ?? "";
        runtimeError = result.stderr ?? "";
        break;
      }

      if (
        this.normalizeOutput(result.stdout ?? "") !==
        this.normalizeOutput(testCase.expectedOutput)
      ) {
        finalVerdict = "WRONG_ANSWER";
        break;
      }

      passedTestCases += 1;
    }

    try {
      const submission = await this.prisma.problemSubmission.create({
        data: {
          userId,
          problemId: problem.id,
          problemVersionId: version.id,
          language: normalized.language,
          sourceCode: normalized.sourceCode,
          idempotencyKey: idempotencyKey ?? undefined,
          requestHash,
          verdict: finalVerdict,
          passedTestCases,
          totalTestCases: testCases.length,
          executionTimeMs: totalExecutionTimeMs,
          memoryKb: peakMemoryKb || null,
        },
        select: {
          id: true,
          verdict: true,
          passedTestCases: true,
          totalTestCases: true,
          executionTimeMs: true,
          memoryKb: true,
          createdAt: true,
        },
      });

      return {
        submissionId: submission.id,
        problemSlug: problem.slug,
        language: normalized.language,
        verdict: submission.verdict,
        passedTestCases: submission.passedTestCases,
        totalTestCases: submission.totalTestCases,
        executionTimeMs: submission.executionTimeMs ?? 0,
        memoryKb: submission.memoryKb,
        submittedAt: submission.createdAt,
        compileOutput: this.limitOutput(compileOutput),
        runtimeError: this.limitOutput(runtimeError),
      };
    } catch (error) {
      /*
       * A concurrent request on another API instance may race to insert
       * the same globally unique key. Return the existing record if its
       * request hash matches; otherwise reject the key reuse.
       */
      if (idempotencyKey && this.isUniqueConstraintError(error)) {
        const existing = await this.findExistingSubmission(
          userId,
          idempotencyKey,
        );

        if (existing) {
          return this.replayExistingSubmission(existing, requestHash);
        }

        throw new ConflictException(
          "This idempotency key has already been used.",
        );
      }

      throw error;
    }
  }

  private async findExistingSubmission(
    userId: string,
    idempotencyKey: string,
  ) {
    return this.prisma.problemSubmission.findFirst({
      where: {
        userId,
        idempotencyKey,
      },
      select: {
        id: true,
        requestHash: true,
        language: true,
        verdict: true,
        passedTestCases: true,
        totalTestCases: true,
        executionTimeMs: true,
        memoryKb: true,
        createdAt: true,
        problem: {
          select: {
            slug: true,
          },
        },
      },
    });
  }

  private replayExistingSubmission(
    existing: StoredSubmissionForReplay,
    requestHash: string,
  ): SubmitResult {
    if (existing.requestHash !== requestHash) {
      throw new ConflictException(
        "This idempotency key was already used with a different request.",
      );
    }

    return {
      submissionId: existing.id,
      problemSlug: existing.problem.slug,
      language: existing.language as SupportedCodeLanguage,
      verdict: existing.verdict,
      passedTestCases: existing.passedTestCases,
      totalTestCases: existing.totalTestCases,
      executionTimeMs: existing.executionTimeMs ?? 0,
      memoryKb: existing.memoryKb,
      submittedAt: existing.createdAt,
      compileOutput: "",
      runtimeError: "",
      idempotentReplay: true,
    };
  }

  private validateIdempotencyKey(
    rawKey?: string,
  ): string | undefined {
    if (rawKey === undefined) {
      return undefined;
    }

    const key = rawKey.trim();

    if (!/^[A-Za-z0-9._:-]{8,100}$/.test(key)) {
      throw new BadRequestException(
        "Idempotency-Key must contain 8–100 safe characters.",
      );
    }

    return key;
  }

  private makeRequestHash(
    slug: string,
    language: SupportedCodeLanguage,
    sourceCode: string,
  ): string {
    return createHash("sha256")
      .update(JSON.stringify({ slug, language, sourceCode }))
      .digest("hex");
  }

  private isUniqueConstraintError(error: unknown): boolean {
    return (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    );
  }

  private validateRequest(
    slug: string,
    body: ExecuteProblemCodeDto,
    allowStdin: boolean,
  ) {
    if (typeof slug !== "string") {
      throw new NotFoundException("Problem not found.");
    }

    const normalizedSlug = slug.trim().toLowerCase();

    if (
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalizedSlug) ||
      normalizedSlug.length > 160
    ) {
      throw new NotFoundException("Problem not found.");
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      typeof body.language !== "string" ||
      !SUPPORTED_CODE_LANGUAGES.includes(
        body.language as SupportedCodeLanguage,
      )
    ) {
      throw new BadRequestException(
        "Choose a supported programming language.",
      );
    }

    if (
      typeof body.sourceCode !== "string" ||
      !body.sourceCode.trim() ||
      body.sourceCode.length > MAX_SOURCE_LENGTH
    ) {
      throw new BadRequestException(
        `Source code must contain 1-${MAX_SOURCE_LENGTH} characters.`,
      );
    }

    const stdin = allowStdin ? (body.stdin ?? "") : "";

    if (
      typeof stdin !== "string" ||
      stdin.length > MAX_STDIN_LENGTH
    ) {
      throw new BadRequestException(
        `Input must not exceed ${MAX_STDIN_LENGTH} characters.`,
      );
    }

    return {
      slug: normalizedSlug,
      language: body.language as SupportedCodeLanguage,
      sourceCode: body.sourceCode,
      stdin,
    };
  }

  private async getPublishedProblem(slug: string) {
    const problem = await this.prisma.problem.findFirst({
      where: {
        slug,
        status: "PUBLISHED",
        visibility: "PUBLIC",
        publishedVersionId: { not: null },
      },
      select: {
        id: true,
        slug: true,
        publishedVersion: {
          select: {
            id: true,
            timeLimitMs: true,
            memoryLimitMb: true,
            testCases: {
              where: {
                visibility: { in: ["SAMPLE", "HIDDEN"] },
              },
              orderBy: { sortOrder: "asc" },
              select: {
                input: true,
                expectedOutput: true,
              },
            },
          },
        },
      },
    });

    if (!problem?.publishedVersion) {
      throw new NotFoundException("Problem not found.");
    }

    return problem;
  }

  private async execute(
    language: SupportedCodeLanguage,
    sourceCode: string,
    stdin: string,
    timeLimitMs: number,
    memoryLimitMb: number,
    deadlineAt: number,
  ): Promise<Judge0Result> {
    const normalizedStdin = this.normalizeLeetCodeStyleStdin(stdin);

    if (process.env.EXECUTION_RUNNER?.trim().toLowerCase() !== "judge0") {
      const localResult = await this.executeLocal(
        language,
        sourceCode,
        normalizedStdin,
        timeLimitMs,
      );
      if (localResult) {
        return localResult;
      }
    }

    return this.executeJudge0(
      language,
      sourceCode,
      normalizedStdin,
      timeLimitMs,
      memoryLimitMb,
      deadlineAt,
    );
  }

  private normalizeLeetCodeStyleStdin(stdin: string): string {
    const trimmed = stdin.trim();
    if (!trimmed || !/^[a-zA-Z_]\w*\s*=/.test(trimmed)) {
      return stdin;
    }

    const arrayMatch = trimmed.match(/\[([^\]]*)\]/);
    if (!arrayMatch) {
      const strMatch = trimmed.match(/=\s*"([^"]*)"/);
      if (strMatch) {
        return strMatch[1];
      }
      return stdin;
    }

    const elements = arrayMatch[1]
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    const withoutArray = trimmed.replace(arrayMatch[0], "");
    const scalars = Array.from(
      withoutArray.matchAll(/[a-zA-Z_]\w*\s*=\s*(-?\d+(?:\.\d+)?)/g),
    ).map((m) => m[1]);

    const header = [String(elements.length), ...scalars].join(" ");
    return `${header}\n${elements.join(" ")}\n`;
  }

  private async executeLocal(
    language: SupportedCodeLanguage,
    sourceCode: string,
    stdin: string,
    timeLimitMs: number,
  ): Promise<Judge0Result | null> {
    const artifact = await this.getOrPrepareLocalArtifact(language, sourceCode);
    if (!artifact) {
      return null;
    }

    if (artifact.compileError !== undefined) {
      return {
        status: { id: 6, description: "Compilation Error" },
        compile_output: artifact.compileError,
        stdout: "",
        stderr: "",
        time: "0.000",
        memory: null,
      };
    }

    const clampedLimitMs = Math.max(200, Math.min(10_000, timeLimitMs));
    const startedAt = performance.now();

    const run = await this.spawnProcess(
      artifact.command,
      artifact.args,
      {
        cwd: artifact.cwd,
        stdin,
        timeoutMs: clampedLimitMs,
        env: {
          ...process.env,
          PYTHONIOENCODING: "utf-8",
        },
      },
    );

    if (run.spawnMissing) {
      return null;
    }

    const elapsedSec = ((performance.now() - startedAt) / 1000).toFixed(3);

    if (run.timedOut) {
      return {
        status: { id: 5, description: "Time Limit Exceeded" },
        stdout: run.stdout,
        stderr: run.stderr,
        time: elapsedSec,
        memory: null,
      };
    }

    if (run.exitCode !== 0) {
      return {
        status: { id: 11, description: "Runtime Error (NZEC)" },
        stdout: run.stdout,
        stderr: run.stderr || `Process exited with code ${run.exitCode ?? 1}`,
        time: elapsedSec,
        memory: null,
      };
    }

    return {
      status: { id: 3, description: "Accepted" },
      stdout: run.stdout,
      stderr: run.stderr,
      time: elapsedSec,
      memory: null,
    };
  }

  private getOrPrepareLocalArtifact(
    language: SupportedCodeLanguage,
    sourceCode: string,
  ): Promise<LocalArtifact | null> {
    const cacheKey = createHash("sha256")
      .update(`${language}:${sourceCode}`)
      .digest("hex");

    const cached = this.localArtifactCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    if (this.localArtifactCache.size >= MAX_LOCAL_CACHE_ENTRIES) {
      const oldestKey = this.localArtifactCache.keys().next().value;
      if (oldestKey) {
        this.localArtifactCache.delete(oldestKey);
      }
    }

    const preparePromise = this.prepareLocalArtifact(
      cacheKey,
      language,
      sourceCode,
    ).then((artifact) => {
      if (!artifact) {
        this.localArtifactCache.delete(cacheKey);
      }
      return artifact;
    });

    this.localArtifactCache.set(cacheKey, preparePromise);
    return preparePromise;
  }

  private async prepareLocalArtifact(
    cacheKey: string,
    language: SupportedCodeLanguage,
    sourceCode: string,
  ): Promise<LocalArtifact | null> {
    const workDir = join(LOCAL_RUNNER_CACHE_DIR, cacheKey);
    await mkdir(workDir, { recursive: true });

    if (language === "PYTHON") {
      const filePath = join(workDir, "main.py");
      await writeFile(filePath, sourceCode, "utf8");
      const pythonBin = process.platform === "win32" ? "python" : "python3";
      return {
        command: pythonBin,
        args: ["-I", filePath],
        cwd: workDir,
      };
    }

    if (language === "JAVASCRIPT") {
      const filePath = join(workDir, "main.cjs");
      await writeFile(filePath, sourceCode, "utf8");
      return {
        command: process.execPath,
        args: [filePath],
        cwd: workDir,
      };
    }

    if (language === "CPP") {
      const srcPath = join(workDir, "main.cpp");
      const exeName = process.platform === "win32" ? "main.exe" : "main";
      const exePath = join(workDir, exeName);
      await writeFile(srcPath, sourceCode, "utf8");

      const pchArgs = await ensureCppPchArgs(
        "g++",
        "-std=c++17",
        "-O2",
        LOCAL_COMPILE_TIMEOUT_MS,
      );
      const compile = await this.spawnProcess(
        "g++",
        [...pchArgs, "-O2", "-std=c++17", "-pipe", srcPath, "-o", exePath],
        {
          cwd: workDir,
          stdin: "",
          timeoutMs: LOCAL_COMPILE_TIMEOUT_MS,
        },
      );

      if (compile.spawnMissing) {
        return null;
      }

      if (compile.timedOut) {
        return {
          command: exePath,
          args: [],
          cwd: workDir,
          compileError: "Compilation timed out.",
        };
      }

      if (compile.exitCode !== 0) {
        return {
          command: exePath,
          args: [],
          cwd: workDir,
          compileError: compile.stderr || compile.stdout || "Compilation failed.",
        };
      }

      return {
        command: exePath,
        args: [],
        cwd: workDir,
      };
    }

    if (language === "JAVA") {
      const srcPath = join(workDir, "Main.java");
      await writeFile(srcPath, sourceCode, "utf8");

      const compile = await this.spawnProcess(
        "javac",
        [srcPath],
        {
          cwd: workDir,
          stdin: "",
          timeoutMs: LOCAL_COMPILE_TIMEOUT_MS,
        },
      );

      if (compile.spawnMissing) {
        return null;
      }

      if (compile.timedOut) {
        return {
          command: "java",
          args: ["-cp", workDir, "Main"],
          cwd: workDir,
          compileError: "Compilation timed out.",
        };
      }

      if (compile.exitCode !== 0) {
        return {
          command: "java",
          args: ["-cp", workDir, "Main"],
          cwd: workDir,
          compileError: compile.stderr || compile.stdout || "Compilation failed.",
        };
      }

      return {
        command: "java",
        args: ["-cp", workDir, "Main"],
        cwd: workDir,
      };
    }

    return null;
  }

  private spawnProcess(
    command: string,
    args: string[],
    options: {
      cwd: string;
      stdin: string;
      timeoutMs: number;
      env?: NodeJS.ProcessEnv;
    },
  ): Promise<{
    stdout: string;
    stderr: string;
    exitCode: number | null;
    timedOut: boolean;
    spawnMissing: boolean;
  }> {
    return new Promise((resolve) => {
      const maxCapture = MAX_RUN_OUTPUT_LENGTH * 2;
      let stdout = "";
      let stderr = "";
      let timedOut = false;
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
        if (stdout.length < maxCapture) {
          stdout += chunk.toString("utf8").slice(0, maxCapture - stdout.length);
        }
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
          spawnMissing: false,
        });
      });

      if (child.stdin) {
        child.stdin.on("error", () => {
          // Ignore EPIPE when child exits before reading stdin.
        });
        child.stdin.end(options.stdin);
      }
    });
  }

  private async executeJudge0(
    language: SupportedCodeLanguage,
    sourceCode: string,
    stdin: string,
    timeLimitMs: number,
    memoryLimitMb: number,
    deadlineAt: number,
  ): Promise<Judge0Result> {
    const baseUrl = (
      process.env.JUDGE0_BASE_URL || "https://ce.judge0.com"
    ).replace(/\/+$/, "");

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };

    const authToken = process.env.JUDGE0_AUTH_TOKEN?.trim();

    if (authToken) {
      headers["X-Auth-Token"] = authToken;
    }

    const cpuLimitSeconds = Math.max(
      0.2,
      Math.min(10, timeLimitMs / 1000),
    );

    const memoryLimitKb =
      Math.max(16, Math.min(512, memoryLimitMb)) * 1024;

    const created = await this.request<Judge0Result>(
      `${baseUrl}/submissions?base64_encoded=true&wait=false`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          language_id: LANGUAGE_IDS[language],
          source_code: Buffer.from(sourceCode, "utf8").toString("base64"),
          stdin: Buffer.from(stdin, "utf8").toString("base64"),
          cpu_time_limit: cpuLimitSeconds,
          wall_time_limit: Math.min(15, cpuLimitSeconds + 5),
          memory_limit: memoryLimitKb,
        }),
      },
      deadlineAt,
    );

    if (!created.token) {
      throw new ServiceUnavailableException(
        "Code runner did not return a submission token.",
      );
    }

    const fields =
      "stdout,stderr,compile_output,message,status,time,memory";

    for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
      const remaining = deadlineAt - Date.now();

      if (remaining <= 0) {
        break;
      }

      await this.sleep(Math.min(POLL_INTERVAL_MS, remaining));

      if (Date.now() >= deadlineAt) {
        break;
      }

      const result = await this.request<Judge0Result>(
        `${baseUrl}/submissions/${encodeURIComponent(created.token)}?base64_encoded=true&fields=${fields}`,
        { method: "GET", headers },
        deadlineAt,
      );

      const statusId = result.status?.id;

      if (statusId !== 1 && statusId !== 2) {
        return {
          ...result,
          stdout: this.decode(result.stdout),
          stderr: this.decode(result.stderr),
          compile_output: this.decode(result.compile_output),
          message: this.decode(result.message),
        };
      }
    }

    throw new GatewayTimeoutException(
      "Code execution exceeded its overall deadline. Please try again.",
    );
  }

  private async request<T>(
    url: string,
    init: RequestInit,
    deadlineAt: number,
  ): Promise<T> {
    const remaining = deadlineAt - Date.now();

    if (remaining <= 0) {
      throw new GatewayTimeoutException(
        "Code execution exceeded its overall deadline.",
      );
    }

    const timeoutMs = Math.max(
      1,
      Math.min(JUDGE0_REQUEST_TIMEOUT_MS, remaining),
    );

    let response: Response;

    try {
      response = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      if (
        error instanceof Error &&
        error.name === "TimeoutError"
      ) {
        throw new GatewayTimeoutException(
          "Code runner request timed out.",
        );
      }

      throw new ServiceUnavailableException(
        "Code execution service is currently unavailable.",
      );
    }

    let data: unknown;

    try {
      const raw = await response.text();
      data = raw ? JSON.parse(raw) : {};
    } catch {
      throw new ServiceUnavailableException(
        "Code execution service returned an invalid response.",
      );
    }

    if (!response.ok) {
      throw new ServiceUnavailableException(
        "Code execution service rejected the request.",
      );
    }

    if (
      typeof data === "object" &&
      data !== null &&
      "error" in data
    ) {
      throw new ServiceUnavailableException(
        "Code execution service could not process the request.",
      );
    }

    return data as T;
  }

  private mapStatus(statusId?: number): StoredVerdict {
    switch (statusId) {
      case 3:
        return "ACCEPTED";
      case 4:
        return "WRONG_ANSWER";
      case 5:
        return "TIME_LIMIT_EXCEEDED";
      case 6:
        return "COMPILATION_ERROR";
      case 15:
        return "MEMORY_LIMIT_EXCEEDED";
      case 16:
        return "OUTPUT_LIMIT_EXCEEDED";
      case 7:
      case 8:
      case 9:
      case 10:
      case 11:
      case 12:
      case 17:
        return "RUNTIME_ERROR";
      default:
        return "INTERNAL_ERROR";
    }
  }

  private normalizeOutput(value: string): string {
    return value.trim().replace(/\s+/g, " ");
  }

  private limitOutput(value: string): string {
    if (value.length <= MAX_RUN_OUTPUT_LENGTH) {
      return value;
    }

    return (
      value.slice(0, MAX_RUN_OUTPUT_LENGTH) +
      "\n[Output truncated by the API]"
    );
  }

  private toMilliseconds(value?: string | null): number {
    if (!value) {
      return 0;
    }

    const seconds = Number(value);

    return Number.isFinite(seconds)
      ? Math.max(0, Math.round(seconds * 1000))
      : 0;
  }

  private decode(value?: string | null): string | null {
    if (value == null || value === "") {
      return value ?? null;
    }

    return Buffer.from(value, "base64").toString("utf8");
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}