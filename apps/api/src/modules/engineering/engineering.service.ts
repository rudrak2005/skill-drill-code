import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DatabaseService } from "../../database/database.service.js";
import {
  DEFAULT_ENGINEERING_RUBRIC,
  ENGINEERING_CATEGORIES,
  SYSTEM_DESIGN_LAB_TOPICS,
} from "./engineering.constants.js";
import { EngineeringIngestionService } from "./engineering-ingestion.service.js";
import {
  calculateRubricScore,
  EngineeringSandboxService,
  sanitizeWorkspacePath,
} from "./engineering-sandbox.service.js";
import {
  INITIAL_ENGINEERING_CHALLENGES,
  type EngineeringProjectFile,
  type EngineeringTestCaseSpec,
} from "./engineering-seed-challenges.js";

function computeSimpleDiff(
  baselineFiles: EngineeringProjectFile[],
  currentFiles: EngineeringProjectFile[],
): { diffText: string; changedFiles: string[] } {
  const baseMap = new Map(baselineFiles.map((f) => [f.path, f.content]));
  const changedFiles: string[] = [];
  const chunks: string[] = [];

  for (const file of currentFiles) {
    const prev = baseMap.get(file.path) ?? "";
    if (prev !== file.content) {
      changedFiles.push(file.path);
      chunks.push(`--- a/${file.path}\n+++ b/${file.path}\n@@ modified (${prev.length} -> ${file.content.length} chars) @@`);
    }
  }

  return {
    diffText: chunks.join("\n"),
    changedFiles,
  };
}

@Injectable()
export class EngineeringService {
  private seeded = false;

  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(EngineeringSandboxService) private readonly sandbox: EngineeringSandboxService,
    @Inject(EngineeringIngestionService) private readonly ingestion: EngineeringIngestionService,
  ) {}

  async ensureSeedChallenges(): Promise<void> {
    if (this.seeded) return;
    const count = await this.database.client.engineeringChallenge.count();
    if (count === 0) {
      for (const item of INITIAL_ENGINEERING_CHALLENGES) {
        await this.database.client.engineeringChallenge.upsert({
          where: { slug: item.slug },
          update: {},
          create: {
            slug: item.slug,
            title: item.title,
            description: item.description,
            category: item.category,
            difficulty: item.difficulty,
            language: item.language,
            estimatedMinutes: item.estimatedMinutes,
            skillsTested: item.skillsTested,
            sourceType: "CUSTOM",
            status: "PUBLISHED",
            aiPolicy: item.aiPolicy,
            timeLimitSeconds: item.timeLimitSeconds,
            memoryLimitMb: item.memoryLimitMb,
            setupInstructions: item.setupInstructions,
            taskInstructions: item.taskInstructions,
            evaluationCriteriaJson: item.evaluationCriteria,
            rubricJson: DEFAULT_ENGINEERING_RUBRIC,
            publishedAt: new Date(),
            versions: {
              create: {
                versionNumber: 1,
                baselineFilesJson: item.baselineFiles as unknown as object,
                publicTestsJson: item.publicTests as unknown as object,
                hiddenTestsJson: item.hiddenTests as unknown as object,
                referencePatch: item.referencePatch,
                baselineBuildStatus: "VERIFIED",
              },
            },
          },
        });
      }
    }
    this.seeded = true;
  }

  async listChallenges(query: {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    difficulty?: string;
    language?: string;
    sourceType?: string;
    status?: string;
    includeUnpublished?: boolean;
  }) {
    await this.ensureSeedChallenges();
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 20));
    const where: Record<string, unknown> = {};

    if (!query.includeUnpublished) {
      where.status = "PUBLISHED";
    } else if (query.status) {
      where.status = query.status;
    }

    if (query.category) where.category = query.category;
    if (query.difficulty) where.difficulty = query.difficulty;
    if (query.language) where.language = query.language.toLowerCase();
    if (query.sourceType) where.sourceType = query.sourceType;
    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ];
    }

    const [items, total] = await Promise.all([
      this.database.client.engineeringChallenge.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ createdAt: "desc" }],
        select: {
          id: true,
          slug: true,
          title: true,
          description: true,
          category: true,
          difficulty: true,
          language: true,
          estimatedMinutes: true,
          skillsTested: true,
          sourceType: true,
          status: true,
          aiPolicy: true,
          timeLimitSeconds: true,
          memoryLimitMb: true,
          publishedAt: true,
          createdAt: true,
        },
      }),
      this.database.client.engineeringChallenge.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async getChallengeDetail(idOrSlug: string, isAdmin: boolean) {
    await this.ensureSeedChallenges();
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
    const challenge = await this.database.client.engineeringChallenge.findFirst({
      where: isUuid ? { id: idOrSlug } : { slug: idOrSlug },
      include: {
        repository: true,
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 1,
        },
      },
    });

    if (!challenge || (!isAdmin && challenge.status !== "PUBLISHED")) {
      throw new NotFoundException("Engineering challenge not found.");
    }

    const latestVersion = challenge.versions[0];
    return {
      ...challenge,
      versions: latestVersion
        ? [
            {
              id: latestVersion.id,
              versionNumber: latestVersion.versionNumber,
              baselineFilesJson: latestVersion.baselineFilesJson,
              publicTestsJson: latestVersion.publicTestsJson,
              baselineBuildStatus: latestVersion.baselineBuildStatus,
              ...(isAdmin
                ? {
                    hiddenTestsJson: latestVersion.hiddenTestsJson,
                    referencePatch: latestVersion.referencePatch,
                  }
                : {}),
            },
          ]
        : [],
    };
  }

  async createChallenge(
    actorUserId: string,
    input: {
      slug: string;
      title: string;
      description: string;
      category: string;
      difficulty?: string;
      language: string;
      estimatedMinutes?: number;
      skillsTested?: string[];
      sourceType?: string;
      aiPolicy?: string;
      setupInstructions: string;
      taskInstructions: string;
      evaluationCriteria?: string[];
      baselineFiles: EngineeringProjectFile[];
      publicTests: EngineeringTestCaseSpec[];
      hiddenTests?: EngineeringTestCaseSpec[];
      referencePatch?: string;
      repositoryMeta?: {
        sourceUrl?: string;
        owner?: string;
        repoName?: string;
        licenseId?: string;
        attribution?: string;
        commitSha?: string;
        baseCommitSha?: string;
        datasetId?: string;
        validationStatus?: string;
      };
    },
  ) {
    const slug = input.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-");
    if (!slug) throw new BadRequestException("Challenge slug is required.");

    const existing = await this.database.client.engineeringChallenge.findUnique({
      where: { slug },
    });
    if (existing) {
      throw new ConflictException(`Challenge slug '${slug}' already exists.`);
    }

    const sanitizedFiles = (input.baselineFiles ?? []).map((f) => ({
      ...f,
      path: sanitizeWorkspacePath(f.path),
    }));

    return this.database.client.engineeringChallenge.create({
      data: {
        slug,
        title: input.title.trim(),
        description: input.description.trim(),
        category: input.category as never,
        difficulty: (input.difficulty ?? "CORE") as never,
        language: input.language.trim().toLowerCase(),
        estimatedMinutes: input.estimatedMinutes ?? 45,
        skillsTested: input.skillsTested ?? [],
        sourceType: (input.sourceType ?? "CUSTOM") as never,
        status: "DRAFT",
        aiPolicy: (input.aiPolicy ?? "ASSISTED") as never,
        setupInstructions: input.setupInstructions,
        taskInstructions: input.taskInstructions,
        evaluationCriteriaJson: input.evaluationCriteria ?? [],
        rubricJson: DEFAULT_ENGINEERING_RUBRIC,
        createdById: actorUserId,
        versions: {
          create: {
            versionNumber: 1,
            baselineFilesJson: sanitizedFiles as unknown as object,
            publicTestsJson: (input.publicTests ?? []) as unknown as object,
            hiddenTestsJson: (input.hiddenTests ?? []) as unknown as object,
            referencePatch: input.referencePatch ?? null,
          },
        },
        ...(input.repositoryMeta
          ? {
              repository: {
                create: {
                  sourceType: (input.sourceType ?? "CUSTOM") as never,
                  sourceUrl: input.repositoryMeta.sourceUrl ?? null,
                  owner: input.repositoryMeta.owner ?? null,
                  repoName: input.repositoryMeta.repoName ?? null,
                  licenseId: input.repositoryMeta.licenseId ?? null,
                  attribution: input.repositoryMeta.attribution ?? null,
                  commitSha: input.repositoryMeta.commitSha ?? null,
                  baseCommitSha: input.repositoryMeta.baseCommitSha ?? null,
                  datasetId: input.repositoryMeta.datasetId ?? null,
                  importerUserId: actorUserId,
                  validationStatus: input.repositoryMeta.validationStatus ?? "PENDING",
                },
              },
            }
          : {}),
      },
      include: { repository: true, versions: true },
    });
  }

  async updateChallenge(
    id: string,
    input: Partial<{
      title: string;
      description: string;
      aiPolicy: string;
      setupInstructions: string;
      taskInstructions: string;
      status: string;
    }>,
  ) {
    const existing = await this.database.client.engineeringChallenge.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Challenge not found.");
    return this.database.client.engineeringChallenge.update({
      where: { id },
      data: {
        ...(input.title ? { title: input.title.trim() } : {}),
        ...(input.description ? { description: input.description.trim() } : {}),
        ...(input.aiPolicy ? { aiPolicy: input.aiPolicy as never } : {}),
        ...(input.setupInstructions ? { setupInstructions: input.setupInstructions } : {}),
        ...(input.taskInstructions ? { taskInstructions: input.taskInstructions } : {}),
      },
    });
  }

  async reviewChallenge(
    challengeId: string,
    reviewerId: string,
    decision: "APPROVE" | "REJECT" | "REQUEST_CHANGES",
    notes?: string,
  ) {
    const challenge = await this.database.client.engineeringChallenge.findUnique({
      where: { id: challengeId },
    });
    if (!challenge) throw new NotFoundException("Challenge not found.");

    const nextStatus =
      decision === "APPROVE" ? "APPROVED" : decision === "REJECT" ? "ARCHIVED" : "DRAFT";

    const [review, updated] = await this.database.client.$transaction([
      this.database.client.engineeringChallengeReview.create({
        data: {
          challengeId,
          reviewerId,
          decision,
          notes: notes ?? null,
        },
      }),
      this.database.client.engineeringChallenge.update({
        where: { id: challengeId },
        data: {
          status: nextStatus,
          ...(decision === "APPROVE" ? { approvedById: reviewerId } : {}),
        },
      }),
    ]);

    return { review, challenge: updated };
  }

  async publishChallenge(challengeId: string, adminId: string) {
    const challenge = await this.database.client.engineeringChallenge.findUnique({
      where: { id: challengeId },
      include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
    });
    if (!challenge) throw new NotFoundException("Challenge not found.");
    if (challenge.status !== "APPROVED") {
      throw new ForbiddenException(
        "Challenge must be explicitly APPROVED before publishing.",
      );
    }

    return this.database.client.engineeringChallenge.update({
      where: { id: challengeId },
      data: {
        status: "PUBLISHED",
        approvedById: challenge.approvedById ?? adminId,
        publishedAt: new Date(),
      },
    });
  }

  async importRepository(
    adminId: string,
    input: {
      sourceType: "GITHUB" | "SWE_BENCH" | "BUGSINPY";
      sourceUrl?: string;
      commitSha?: string;
      sweBenchTask?: {
        instanceId: string;
        repo: string;
        baseCommit: string;
        problemStatement: string;
        patch?: string;
        testPatch?: string;
        licenseId?: string;
      };
      bugsInPyTask?: {
        project: string;
        bugId: string;
        buggyCommit: string;
        fixedCommit?: string;
        testCommand?: string;
        summary: string;
      };
    },
  ) {
    const job = await this.database.client.engineeringRepositoryImportJob.create({
      data: {
        sourceType: input.sourceType,
        sourceUrl: input.sourceUrl ?? null,
        commitSha: input.commitSha ?? null,
        status: "RUNNING",
        requestedById: adminId,
      },
    });

    try {
      let metadata: Record<string, unknown>;
      if (input.sourceType === "GITHUB") {
        if (!input.sourceUrl) throw new BadRequestException("sourceUrl is required for GitHub import.");
        metadata = await this.ingestion.inspectGitHubRepository(input.sourceUrl, input.commitSha);
      } else if (input.sourceType === "SWE_BENCH") {
        if (!input.sweBenchTask) throw new BadRequestException("sweBenchTask payload is required.");
        metadata = this.ingestion.prepareSweBenchTask(input.sweBenchTask);
      } else {
        if (!input.bugsInPyTask) throw new BadRequestException("bugsInPyTask payload is required.");
        metadata = this.ingestion.prepareBugsInPyTask(input.bugsInPyTask);
      }

      return await this.database.client.engineeringRepositoryImportJob.update({
        where: { id: job.id },
        data: {
          status: "COMPLETED",
          commitSha: (metadata.commitSha as string) ?? input.commitSha ?? null,
          metadataJson: metadata as object,
          validationLog: "Repository metadata validated and pinned safely.",
          completedAt: new Date(),
        },
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Repository import failed";
      await this.database.client.engineeringRepositoryImportJob.update({
        where: { id: job.id },
        data: {
          status: "FAILED",
          errorMessage: msg,
          completedAt: new Date(),
        },
      });
      throw err;
    }
  }

  async startSession(userId: string, challengeIdOrSlug: string) {
    const challenge = await this.getChallengeDetail(challengeIdOrSlug, false);
    const latestVersion = challenge.versions[0];
    const baselineFiles = (latestVersion?.baselineFilesJson ?? []) as unknown as EngineeringProjectFile[];

    const existingActive = await this.database.client.engineeringSession.findFirst({
      where: { userId, challengeId: challenge.id, status: "ACTIVE" },
      orderBy: { updatedAt: "desc" },
    });
    if (existingActive) {
      return existingActive;
    }

    return this.database.client.engineeringSession.create({
      data: {
        challengeId: challenge.id,
        userId,
        status: "ACTIVE",
        activeFilePath: baselineFiles[0]?.path ?? null,
        filesJson: baselineFiles as unknown as object,
        gitDiffText: "",
      },
    });
  }

  async getSession(userId: string, sessionId: string) {
    const session = await this.database.client.engineeringSession.findUnique({
      where: { id: sessionId },
      include: {
        challenge: {
          select: {
            id: true,
            slug: true,
            title: true,
            description: true,
            category: true,
            difficulty: true,
            language: true,
            estimatedMinutes: true,
            aiPolicy: true,
            setupInstructions: true,
            taskInstructions: true,
            evaluationCriteriaJson: true,
            versions: {
              orderBy: { versionNumber: "desc" },
              take: 1,
              select: {
                baselineFilesJson: true,
                publicTestsJson: true,
              },
            },
          },
        },
        executions: { orderBy: { createdAt: "desc" }, take: 10 },
        evaluation: true,
        snapshots: { orderBy: { createdAt: "desc" }, take: 10 },
      },
    });

    if (!session || session.userId !== userId) {
      throw new NotFoundException("Engineering session not found.");
    }
    return session;
  }

  async saveSession(
    userId: string,
    sessionId: string,
    input: {
      files: EngineeringProjectFile[];
      activeFilePath?: string;
      technicalExplanation?: string;
      snapshotLabel?: string;
    },
  ) {
    const session = await this.database.client.engineeringSession.findUnique({
      where: { id: sessionId },
      include: {
        challenge: {
          include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
        },
      },
    });
    if (!session || session.userId !== userId) {
      throw new NotFoundException("Engineering session not found.");
    }
    if (session.status === "TERMINATED") {
      throw new ForbiddenException("Cannot edit a terminated session.");
    }

    const sanitizedFiles = (input.files ?? []).map((f) => ({
      ...f,
      path: sanitizeWorkspacePath(f.path),
    }));
    const baseline =
      (session.challenge.versions[0]?.baselineFilesJson as unknown as EngineeringProjectFile[]) ?? [];
    const { diffText } = computeSimpleDiff(baseline, sanitizedFiles);

    const updated = await this.database.client.engineeringSession.update({
      where: { id: sessionId },
      data: {
        filesJson: sanitizedFiles as unknown as object,
        activeFilePath: input.activeFilePath ?? session.activeFilePath,
        gitDiffText: diffText,
        ...(input.technicalExplanation !== undefined
          ? { technicalExplanation: input.technicalExplanation }
          : {}),
        lastSavedAt: new Date(),
      },
    });

    if (input.snapshotLabel?.trim()) {
      await this.database.client.engineeringSessionSnapshot.create({
        data: {
          sessionId,
          label: input.snapshotLabel.trim().slice(0, 120),
          filesJson: sanitizedFiles as unknown as object,
          diffSummary: diffText,
        },
      });
    }

    return updated;
  }

  async runExecution(
    userId: string,
    sessionId: string,
    kind: "PUBLIC_TESTS" | "FULL_EVALUATION" = "PUBLIC_TESTS",
  ) {
    const session = await this.database.client.engineeringSession.findUnique({
      where: { id: sessionId },
      include: {
        challenge: {
          include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
        },
      },
    });
    if (!session || session.userId !== userId) {
      throw new NotFoundException("Engineering session not found.");
    }

    const version = session.challenge.versions[0];
    const publicTests = (version?.publicTestsJson as unknown as EngineeringTestCaseSpec[]) ?? [];
    const hiddenTests = (version?.hiddenTestsJson as unknown as EngineeringTestCaseSpec[]) ?? [];
    const files = (session.filesJson as unknown as EngineeringProjectFile[]) ?? [];

    const sandboxStatus = await this.sandbox.getSandboxStatus();
    if (!sandboxStatus.enabled) {
      const execution = await this.database.client.engineeringExecution.create({
        data: {
          sessionId,
          userId,
          kind,
          status: "DISABLED",
          sandboxProvider: "none",
          stderrLog: sandboxStatus.reason,
          completedAt: new Date(),
        },
      });
      return { execution, sandboxStatus };
    }

    const testsToRun = kind === "FULL_EVALUATION" ? [...publicTests, ...hiddenTests] : publicTests;
    const result = await this.sandbox.runTestsInSandbox({
      language: session.challenge.language,
      files,
      tests: testsToRun,
      timeoutSeconds: session.challenge.timeLimitSeconds,
      memoryLimitMb: session.challenge.memoryLimitMb,
    });

    const publicIds = new Set(publicTests.map((t) => t.id));
    const candidateVisibleResults = result.testResults.filter((r) => publicIds.has(r.id));

    const execution = await this.database.client.engineeringExecution.create({
      data: {
        sessionId,
        userId,
        kind,
        status: result.status,
        sandboxProvider: result.sandboxProvider,
        exitCode: result.exitCode,
        durationMs: result.durationMs,
        memoryKb: result.memoryKb,
        stdoutLog: result.stdoutLog,
        stderrLog: result.stderrLog,
        testResultsJson: candidateVisibleResults as unknown as object,
        completedAt: new Date(),
      },
    });

    return {
      execution,
      sandboxStatus,
      ...(kind === "FULL_EVALUATION" ? { internalAllResults: result.testResults } : {}),
    };
  }

  async submitSession(
    userId: string,
    sessionId: string,
    input: { technicalExplanation?: string },
  ) {
    const session = await this.database.client.engineeringSession.findUnique({
      where: { id: sessionId },
      include: {
        challenge: {
          include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
        },
        aiLogs: { select: { id: true, mode: true } },
      },
    });
    if (!session || session.userId !== userId) {
      throw new NotFoundException("Engineering session not found.");
    }

    const explanation = (input.technicalExplanation ?? session.technicalExplanation ?? "").trim();
    const version = session.challenge.versions[0];
    const baseline = (version?.baselineFilesJson as unknown as EngineeringProjectFile[]) ?? [];
    const current = (session.filesJson as unknown as EngineeringProjectFile[]) ?? [];
    const publicTests = (version?.publicTestsJson as unknown as EngineeringTestCaseSpec[]) ?? [];
    const hiddenTests = (version?.hiddenTestsJson as unknown as EngineeringTestCaseSpec[]) ?? [];
    const { changedFiles, diffText } = computeSimpleDiff(baseline, current);

    const execOutcome = await this.runExecution(userId, sessionId, "FULL_EVALUATION");
    let passedPublic = 0;
    let passedHidden = 0;

    if (execOutcome.execution.status !== "DISABLED" && execOutcome.internalAllResults) {
      const publicIds = new Set(publicTests.map((t) => t.id));
      for (const res of execOutcome.internalAllResults) {
        if (publicIds.has(res.id) && res.passed) passedPublic++;
        if (!publicIds.has(res.id) && res.passed) passedHidden++;
      }
    }

    const rubric = calculateRubricScore({
      passedPublic,
      totalPublic: publicTests.length,
      passedHidden,
      totalHidden: hiddenTests.length,
      hasExplanation: explanation.length > 0,
      explanationLength: explanation.length,
      changedFilesCount: changedFiles.length,
      aiCallsCount: session.aiLogs.length,
      aiPolicy: session.challenge.aiPolicy,
    });

    const isEvaluated = execOutcome.execution.status !== "DISABLED";

    const [updatedSession, evaluation] = await this.database.client.$transaction([
      this.database.client.engineeringSession.update({
        where: { id: sessionId },
        data: {
          status: isEvaluated ? "EVALUATED" : "SUBMITTED",
          technicalExplanation: explanation,
          gitDiffText: diffText,
          submittedAt: new Date(),
        },
      }),
      this.database.client.engineeringEvaluation.upsert({
        where: { sessionId },
        update: {
          totalScore: isEvaluated ? rubric.totalScore : 0,
          passedPublicTests: passedPublic,
          totalPublicTests: publicTests.length,
          passedHiddenTests: passedHidden,
          totalHiddenTests: hiddenTests.length,
          rubricBreakdownJson: rubric.breakdown as unknown as object,
          feedbackSummary: isEvaluated
            ? `Passed ${passedPublic}/${publicTests.length} public tests and ${passedHidden}/${hiddenTests.length} hidden tests.`
            : "Submission saved. Automated sandbox execution is currently disabled in this environment.",
          aiUsageSummaryJson: { totalCalls: session.aiLogs.length },
          evaluatedAt: new Date(),
        },
        create: {
          sessionId,
          userId,
          challengeId: session.challengeId,
          totalScore: isEvaluated ? rubric.totalScore : 0,
          passedPublicTests: passedPublic,
          totalPublicTests: publicTests.length,
          passedHiddenTests: passedHidden,
          totalHiddenTests: hiddenTests.length,
          rubricBreakdownJson: rubric.breakdown as unknown as object,
          feedbackSummary: isEvaluated
            ? `Passed ${passedPublic}/${publicTests.length} public tests and ${passedHidden}/${hiddenTests.length} hidden tests.`
            : "Submission saved. Automated sandbox execution is currently disabled in this environment.",
          aiUsageSummaryJson: { totalCalls: session.aiLogs.length },
        },
      }),
    ]);

    return {
      session: updatedSession,
      evaluation,
      sandboxStatus: execOutcome.sandboxStatus,
    };
  }

  async terminateSession(userId: string, sessionId: string) {
    const session = await this.database.client.engineeringSession.findUnique({
      where: { id: sessionId },
    });
    if (!session || session.userId !== userId) {
      throw new NotFoundException("Engineering session not found.");
    }
    return this.database.client.engineeringSession.update({
      where: { id: sessionId },
      data: { status: "TERMINATED", terminatedAt: new Date() },
    });
  }

  async listMySubmissions(userId: string) {
    return this.database.client.engineeringSession.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      take: 50,
      include: {
        challenge: {
          select: { id: true, slug: true, title: true, category: true, difficulty: true, language: true },
        },
        evaluation: true,
      },
    });
  }

  async listInterviews(userId: string) {
    return this.database.client.engineeringInterview.findMany({
      where: { candidateUserId: userId },
      orderBy: { createdAt: "desc" },
      include: {
        challenge: {
          select: { id: true, slug: true, title: true, category: true, difficulty: true },
        },
      },
    });
  }

  async createInterview(
    userId: string,
    input: {
      title: string;
      format: string;
      challengeId: string;
      durationMinutes?: number;
      aiPolicy?: string;
    },
  ) {
    const challenge = await this.getChallengeDetail(input.challengeId, false);
    return this.database.client.engineeringInterview.create({
      data: {
        title: input.title.trim(),
        format: input.format as never,
        challengeId: challenge.id,
        candidateUserId: userId,
        durationMinutes: Math.min(120, Math.max(15, input.durationMinutes ?? 45)),
        aiPolicy: (input.aiPolicy ?? challenge.aiPolicy) as never,
        checklistJson: [
          { id: "reproduce", label: "Reproduce & diagnose root cause", done: false },
          { id: "implement", label: "Implement clean fix/feature", done: false },
          { id: "verify", label: "Verify public & edge-case tests", done: false },
          { id: "explain", label: "Write technical decision summary", done: false },
        ],
        status: "IN_PROGRESS",
        startedAt: new Date(),
      },
      include: { challenge: true },
    });
  }

  async submitInterview(
    userId: string,
    interviewId: string,
    input: { checklistJson?: unknown[]; summaryNotes?: string; sessionId?: string },
  ) {
    const interview = await this.database.client.engineeringInterview.findUnique({
      where: { id: interviewId },
    });
    if (!interview || interview.candidateUserId !== userId) {
      throw new NotFoundException("Interview session not found.");
    }

    let linkedScore: number | null = null;
    if (input.sessionId) {
      const evaluation = await this.database.client.engineeringEvaluation.findUnique({
        where: { sessionId: input.sessionId },
      });
      if (evaluation && evaluation.userId === userId) {
        linkedScore = evaluation.totalScore;
      }
    }

    return this.database.client.engineeringInterview.update({
      where: { id: interviewId },
      data: {
        status: "COMPLETED",
        submittedAt: new Date(),
        ...(input.checklistJson ? { checklistJson: input.checklistJson as object } : {}),
        score: linkedScore,
        reportJson: {
          summaryNotes: input.summaryNotes ?? "",
          completedAt: new Date().toISOString(),
          linkedScore,
        },
      },
    });
  }

  listSystemDesignTopics() {
    return SYSTEM_DESIGN_LAB_TOPICS;
  }

  async listUserSystemDesigns(userId: string) {
    return this.database.client.engineeringSystemDesignLab.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
    });
  }

  async saveSystemDesign(
    userId: string,
    input: {
      topicSlug: string;
      title: string;
      functionalReqs?: string[];
      nonFunctionalReqs?: string[];
      apiContracts?: string[];
      schemaDesign?: string[];
      components?: string[];
      dataFlow?: string[];
      scalingStrategy?: string;
      failureHandling?: string;
      securityNotes?: string;
      tradeoffs?: string;
      diagramJson?: Record<string, unknown>;
    },
  ) {
    const completeness = {
      requirements: Math.min(20, ((input.functionalReqs?.length ?? 0) + (input.nonFunctionalReqs?.length ?? 0)) * 5),
      apiAndSchema: Math.min(20, ((input.apiContracts?.length ?? 0) + (input.schemaDesign?.length ?? 0)) * 5),
      architecture: Math.min(20, ((input.components?.length ?? 0) + (input.dataFlow?.length ?? 0)) * 4),
      scalabilityReliability: Math.min(
        20,
        (input.scalingStrategy?.trim() ? 10 : 0) + (input.failureHandling?.trim() ? 10 : 0),
      ),
      securityAndTradeoffs: Math.min(
        20,
        (input.securityNotes?.trim() ? 10 : 0) + (input.tradeoffs?.trim() ? 10 : 0),
      ),
    };
    const totalScore = Object.values(completeness).reduce((a, b) => a + b, 0);

    return this.database.client.engineeringSystemDesignLab.create({
      data: {
        userId,
        topicSlug: input.topicSlug,
        title: input.title.trim(),
        functionalReqsJson: input.functionalReqs ?? [],
        nonFunctionalReqsJson: input.nonFunctionalReqs ?? [],
        apiContractsJson: input.apiContracts ?? [],
        schemaDesignJson: input.schemaDesign ?? [],
        componentsJson: input.components ?? [],
        dataFlowJson: input.dataFlow ?? [],
        scalingStrategy: input.scalingStrategy ?? null,
        failureHandling: input.failureHandling ?? null,
        securityNotes: input.securityNotes ?? null,
        tradeoffs: input.tradeoffs ?? null,
        diagramJson: (input.diagramJson ?? {}) as object,
        rubricScoreJson: completeness,
        totalScore,
      },
    });
  }

  async getAnalyticsOverview(userId: string) {
    await this.ensureSeedChallenges();
    const [publishedCount, sessions, evaluations, interviews, designs, aiLogs] = await Promise.all([
      this.database.client.engineeringChallenge.count({ where: { status: "PUBLISHED" } }),
      this.database.client.engineeringSession.findMany({
        where: { userId },
        include: { challenge: { select: { category: true, difficulty: true } } },
      }),
      this.database.client.engineeringEvaluation.findMany({
        where: { userId },
        include: { challenge: { select: { category: true, difficulty: true, title: true } } },
      }),
      this.database.client.engineeringInterview.count({ where: { candidateUserId: userId } }),
      this.database.client.engineeringSystemDesignLab.count({ where: { userId } }),
      this.database.client.engineeringAiLog.count({ where: { userId } }),
    ]);

    const completedSessions = sessions.filter((s) => s.status === "EVALUATED" || s.status === "SUBMITTED").length;
    const avgScore =
      evaluations.length > 0
        ? Math.round(evaluations.reduce((acc, e) => acc + e.totalScore, 0) / evaluations.length)
        : 0;

    const categoryStats = ENGINEERING_CATEGORIES.map((category) => {
      const catEvals = evaluations.filter((e) => e.challenge.category === category);
      const avg =
        catEvals.length > 0
          ? Math.round(catEvals.reduce((a, b) => a + b.totalScore, 0) / catEvals.length)
          : 0;
      return { category, attempts: catEvals.length, averageScore: avg };
    });

    const sandboxStatus = await this.sandbox.getSandboxStatus();

    return {
      publishedChallenges: publishedCount,
      totalSessions: sessions.length,
      completedSessions,
      averageScore: avgScore,
      interviewsCount: interviews,
      systemDesignsCount: designs,
      aiAssistsUsed: aiLogs,
      categoryStats,
      sandboxStatus,
    };
  }
}
