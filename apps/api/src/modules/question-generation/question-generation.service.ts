import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { DatabaseService } from "../../database/database.service.js";
import { AiProviderClient } from "../ai-gateway/ai-provider.client.js";
import { TASK_PROVIDER_ROUTING } from "../ai-gateway/ai-provider-registry.js";
import {
  DEFAULT_TIMEZONE,
  NON_DSA_WEEKEND_SUBJECTS,
  PUBLISH_MODES,
  QUESTION_SUBJECTS,
  VARIANT_TYPES,
  type CandidateStatus,
  type PublishMode,
  type QuestionDifficulty,
  type QuestionSubject,
  type VariantType,
} from "./question-generation.constants.js";
import {
  buildResearchSearchQueries,
  classifyResearchFinding,
  isPermittedPublicUrl,
  sanitizeExternalResearchText,
} from "./question-research.utils.js";
import { evaluateQuestionDifficulty } from "./question-difficulty.utils.js";
import { validateCandidateQuality } from "./question-validation.utils.js";
import { buildScheduledBatchPlan } from "./question-scheduler.utils.js";

function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || "generated-question"}-${suffix}`;
}

function safeJsonParseObject(raw: string): Record<string, unknown> | null {
  try {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start === -1 || end <= start) return null;
    const parsed = JSON.parse(raw.slice(start, end + 1)) as unknown;
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

@Injectable()
export class QuestionGenerationService implements OnModuleInit, OnModuleDestroy {
  private schedulerTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AiProviderClient) private readonly aiProvider: AiProviderClient,
  ) {}

  onModuleInit() {
    if (process.env.ENABLE_AUTONOMOUS_QGEN_SCHEDULER !== "true") return;
    // Check every 30 minutes; idempotencyKey guarantees at most one batch per day.
    this.schedulerTimer = setInterval(() => {
      void this.runScheduledBatch({ triggerType: "SCHEDULED" }).catch(() => undefined);
    }, 30 * 60 * 1000);
  }

  onModuleDestroy() {
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  async getOrCreateSchedule() {
    let schedule = await this.database.client.questionGenerationSchedule.findUnique({
      where: { key: "default" },
    });
    if (!schedule) {
      schedule = await this.database.client.questionGenerationSchedule.create({
        data: {
          key: "default",
          timezone: DEFAULT_TIMEZONE,
          weekdayDsaTarget: 2,
          weekendSubjectTarget: 1,
          weekendEngineeringTarget: 1,
          publishMode: "ADMIN_APPROVAL",
          enabledSubjectsJson: [...NON_DSA_WEEKEND_SUBJECTS],
        },
      });
    }
    return schedule;
  }

  async updateSchedule(
    actorUserId: string,
    input: {
      timezone?: string;
      paused?: boolean;
      weekdayDsaTarget?: number;
      weekendSubjectTarget?: number;
      weekendEngineeringTarget?: number;
      publishMode?: PublishMode;
      enabledSubjects?: QuestionSubject[];
    },
  ) {
    const current = await this.getOrCreateSchedule();
    if (input.publishMode && !PUBLISH_MODES.includes(input.publishMode)) {
      throw new BadRequestException("Invalid publish mode.");
    }
    const updated = await this.database.client.questionGenerationSchedule.update({
      where: { id: current.id },
      data: {
        ...(input.timezone !== undefined ? { timezone: input.timezone.trim() || DEFAULT_TIMEZONE } : {}),
        ...(input.paused !== undefined ? { paused: input.paused } : {}),
        ...(input.weekdayDsaTarget !== undefined ? { weekdayDsaTarget: Math.max(0, Math.min(10, input.weekdayDsaTarget)) } : {}),
        ...(input.weekendSubjectTarget !== undefined ? { weekendSubjectTarget: Math.max(0, Math.min(5, input.weekendSubjectTarget)) } : {}),
        ...(input.weekendEngineeringTarget !== undefined ? { weekendEngineeringTarget: Math.max(0, Math.min(5, input.weekendEngineeringTarget)) } : {}),
        ...(input.publishMode !== undefined ? { publishMode: input.publishMode } : {}),
        ...(input.enabledSubjects !== undefined
          ? { enabledSubjectsJson: input.enabledSubjects.filter((s) => QUESTION_SUBJECTS.includes(s)) }
          : {}),
        updatedByUserId: actorUserId,
      },
    });

    await this.database.client.generationAuditLog.create({
      data: {
        actorUserId,
        action: "SCHEDULE_UPDATED",
        detailsJson: input as unknown as object,
      },
    });
    return updated;
  }

  async getProviderConfigs() {
    const runtimeList = this.aiProvider.listProviderStatus();
    const dbRows = await this.database.client.aiProviderConfig.findMany({
      orderBy: [{ priority: "asc" }, { providerKey: "asc" }],
    });
    const dbMap = new Map(dbRows.map((r) => [r.providerKey, r]));

    return runtimeList.map((rt, idx) => {
      const db = dbMap.get(rt.providerKey);
      return {
        providerKey: rt.providerKey,
        displayName: rt.displayName,
        configured: rt.configured,
        enabled: db ? db.enabled : true,
        priority: db ? db.priority : (idx + 1) * 10,
        defaultModel: db?.defaultModel ?? rt.model,
        dailyLimit: db?.dailyLimit ?? 500,
        dailyUsed: db?.dailyUsed ?? 0,
        lastError: db?.lastError ?? null,
      };
    });
  }

  async updateProviderConfig(
    actorUserId: string,
    providerKey: string,
    input: {
      enabled?: boolean;
      priority?: number;
      defaultModel?: string | null;
      dailyLimit?: number;
    },
  ) {
    const runtimeList = this.aiProvider.listProviderStatus();
    const match = runtimeList.find((r) => r.providerKey === providerKey);
    if (!match) {
      throw new NotFoundException("Unknown AI provider key.");
    }

    const row = await this.database.client.aiProviderConfig.upsert({
      where: { providerKey },
      create: {
        providerKey,
        displayName: match.displayName,
        enabled: input.enabled ?? true,
        priority: input.priority ?? 50,
        defaultModel: input.defaultModel ?? match.model,
        dailyLimit: input.dailyLimit ?? 500,
      },
      update: {
        ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.defaultModel !== undefined ? { defaultModel: input.defaultModel } : {}),
        ...(input.dailyLimit !== undefined ? { dailyLimit: Math.max(1, input.dailyLimit) } : {}),
      },
    });

    await this.database.client.generationAuditLog.create({
      data: {
        actorUserId,
        action: "PROVIDER_CONFIG_UPDATED",
        detailsJson: { providerKey, ...input },
      },
    });

    return row;
  }

  async getStatusAndDashboard() {
    const schedule = await this.getOrCreateSchedule();
    const plan = buildScheduledBatchPlan({
      timezone: schedule.timezone,
      weekdayDsaTarget: schedule.weekdayDsaTarget,
      weekendSubjectTarget: schedule.weekendSubjectTarget,
      weekendEngineeringTarget: schedule.weekendEngineeringTarget,
      enabledSubjects: Array.isArray(schedule.enabledSubjectsJson)
        ? (schedule.enabledSubjectsJson as QuestionSubject[])
        : [...NON_DSA_WEEKEND_SUBJECTS],
    });

    const [
      todayBatch,
      recentBatches,
      statusGroups,
      subjectGroups,
      difficultyGroups,
      providers,
    ] = await Promise.all([
      this.database.client.questionGenerationBatch.findUnique({
        where: { idempotencyKey: plan.idempotencyKey },
      }),
      this.database.client.questionGenerationBatch.findMany({
        orderBy: { createdAt: "desc" },
        take: 14,
      }),
      this.database.client.generatedQuestionCandidate.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      this.database.client.generatedQuestionCandidate.groupBy({
        by: ["primarySubject"],
        _count: { _all: true },
      }),
      this.database.client.generatedQuestionCandidate.groupBy({
        by: ["finalDifficulty"],
        _count: { _all: true },
      }),
      this.getProviderConfigs(),
    ]);

    return {
      schedule,
      todayPlan: plan,
      todayBatch,
      recentBatches,
      countsByStatus: Object.fromEntries(statusGroups.map((g) => [g.status, g._count._all])),
      countsBySubject: Object.fromEntries(subjectGroups.map((g) => [g.primarySubject, g._count._all])),
      countsByDifficulty: Object.fromEntries(difficultyGroups.map((g) => [g.finalDifficulty, g._count._all])),
      providers,
      taskAssignments: TASK_PROVIDER_ROUTING,
    };
  }

  async discoverResearchSignals(input: {
    company?: string;
    role?: string;
    interviewType?: string;
    round?: string;
    limit?: number;
  }) {
    const limit = Math.max(1, Math.min(20, input.limit ?? 8));
    const companyQuestions = await this.database.client.companyQuestion.findMany({
      where: {
        ...(input.company
          ? { company: { name: { contains: input.company, mode: "insensitive" } } }
          : {}),
        ...(input.role ? { jobRole: { contains: input.role, mode: "insensitive" } } : {}),
      },
      include: { company: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    const queries = input.company
      ? buildResearchSearchQueries({
          company: input.company,
          role: input.role,
          interviewType: input.interviewType,
          round: input.round,
        })
      : [
          "product company SDE coding interview experience 2026",
          "SQL DBMS system design interview questions 2026",
        ];

    const findings = companyQuestions.map((cq) => {
      const safeExcerpt = sanitizeExternalResearchText(cq.questionStatement, 800);
      const classification = classifyResearchFinding(safeExcerpt);
      const safeUrl = cq.sourceUrl && isPermittedPublicUrl(cq.sourceUrl) ? cq.sourceUrl : null;
      return {
        companyQuestionId: cq.id,
        company: cq.company.name,
        jobRole: cq.jobRole,
        roundType: cq.roundType,
        category: cq.category,
        difficulty: cq.difficulty,
        sourceUrl: safeUrl,
        excerpt: safeExcerpt,
        classification,
        interviewYear: cq.interviewYear,
      };
    });

    return { queries, findings };
  }

  async generateOriginalCandidate(params: {
    actorUserId?: string;
    batchId?: string;
    primarySubject: QuestionSubject;
    variantType?: VariantType;
    researchContext?: {
      companyQuestionId?: string;
      sourceCompany?: string;
      sourceUrl?: string;
      excerpt?: string;
      topics?: string[];
    };
  }) {
    const subject = params.primarySubject;
    const variantType =
      params.variantType && VARIANT_TYPES.includes(params.variantType)
        ? params.variantType
        : "CONCEPT_VARIANT";

    const safeExcerpt = params.researchContext?.excerpt
      ? sanitizeExternalResearchText(params.researchContext.excerpt, 1500)
      : "";
    const researchClassification = safeExcerpt
      ? classifyResearchFinding(safeExcerpt)
      : "TOPIC_ONLY";

    const overrides = await this.database.client.aiProviderConfig.findMany();
    const taskType =
      subject === "SQL"
        ? "sql_generation"
        : subject === "ENGINEERING_LAB"
          ? "engineering_lab"
          : "variant_generation";

    let aiParsed: Record<string, unknown> | null = null;
    let providerUsed: string | null = "deterministic-fallback";
    let modelUsed: string | null = "template-v1";

    const systemPrompt =
      "You are AlgoArenaAI's Original Question Variant Generator. Generate a 100% original technical interview question inspired by the given concept. Never copy source wording. Return ONLY valid JSON with keys: title, statement, inputFormat, outputFormat, constraints (string[]), examples ([{input,output,explanation}]), hints (string[]), editorial, commonMistakes (string[]), expectedTimeComplexity, expectedSpaceComplexity, topicTags (string[]), relevantSkills (string[]), initialDifficulty (EASY|MEDIUM|HARD), testCases ([{input,expectedOutput,isHidden}]), subjectPayload (object).";

    const userPrompt = JSON.stringify({
      primarySubject: subject,
      variantType,
      inspiredByTopics: params.researchContext?.topics ?? [subject.toLowerCase()],
      researchSummary: safeExcerpt || `Original ${subject} challenge for technical interview readiness.`,
    });

    try {
      const completion = await this.aiProvider.completeForTask(
        taskType,
        systemPrompt,
        userPrompt,
        1800,
        { overrides },
      );
      aiParsed = safeJsonParseObject(completion.output);
      providerUsed = completion.provider;
      modelUsed = completion.model;
      await this.database.client.aiProviderConfig
        .upsert({
          where: { providerKey: completion.provider },
          create: {
            providerKey: completion.provider,
            displayName: completion.provider,
            dailyUsed: 1,
            lastCheckedAt: new Date(),
          },
          update: {
            dailyUsed: { increment: 1 },
            lastCheckedAt: new Date(),
            lastError: null,
          },
        })
        .catch(() => undefined);
    } catch (err) {
      // Safe deterministic fallback if all external AI providers are unavailable or rate-limited.
      aiParsed = null;
      if (err instanceof Error) {
        await this.database.client.generationAuditLog
          .create({
            data: {
              batchId: params.batchId ?? null,
              actorUserId: params.actorUserId ?? null,
              action: "AI_PROVIDER_FALLBACK_USED",
              detailsJson: { reason: err.message.slice(0, 200), subject },
            },
          })
          .catch(() => undefined);
      }
    }

    const fallback = this.buildStructuredFallbackCandidate(subject, variantType, params.researchContext?.topics);
    const title = typeof aiParsed?.title === "string" && aiParsed.title.trim().length >= 5
      ? aiParsed.title.trim().slice(0, 220)
      : fallback.title;
    const statement = typeof aiParsed?.statement === "string" && aiParsed.statement.trim().length >= 40
      ? aiParsed.statement.trim()
      : fallback.statement;
    const inputFormat = typeof aiParsed?.inputFormat === "string" && aiParsed.inputFormat.trim()
      ? aiParsed.inputFormat.trim()
      : fallback.inputFormat;
    const outputFormat = typeof aiParsed?.outputFormat === "string" && aiParsed.outputFormat.trim()
      ? aiParsed.outputFormat.trim()
      : fallback.outputFormat;
    const constraints = Array.isArray(aiParsed?.constraints) && aiParsed.constraints.length > 0
      ? aiParsed.constraints.map(String)
      : fallback.constraints;
    const examples = Array.isArray(aiParsed?.examples) && aiParsed.examples.length >= 2
      ? (aiParsed.examples as Array<{ input: string; output: string; explanation?: string }>)
      : fallback.examples;
    const hints = Array.isArray(aiParsed?.hints) && aiParsed.hints.length > 0
      ? aiParsed.hints.map(String)
      : fallback.hints;
    const editorial = typeof aiParsed?.editorial === "string" && aiParsed.editorial.trim().length >= 30
      ? aiParsed.editorial.trim()
      : fallback.editorial;
    const commonMistakes = Array.isArray(aiParsed?.commonMistakes) && aiParsed.commonMistakes.length > 0
      ? aiParsed.commonMistakes.map(String)
      : fallback.commonMistakes;
    const expectedTimeComplexity = typeof aiParsed?.expectedTimeComplexity === "string" && aiParsed.expectedTimeComplexity.trim()
      ? aiParsed.expectedTimeComplexity.trim()
      : fallback.expectedTimeComplexity;
    const expectedSpaceComplexity = typeof aiParsed?.expectedSpaceComplexity === "string" && aiParsed.expectedSpaceComplexity.trim()
      ? aiParsed.expectedSpaceComplexity.trim()
      : fallback.expectedSpaceComplexity;
    const topicTags = Array.isArray(aiParsed?.topicTags) && aiParsed.topicTags.length > 0
      ? aiParsed.topicTags.map(String)
      : fallback.topicTags;
    const relevantSkills = Array.isArray(aiParsed?.relevantSkills) && aiParsed.relevantSkills.length > 0
      ? aiParsed.relevantSkills.map(String)
      : fallback.relevantSkills;
    const testCases = Array.isArray(aiParsed?.testCases) && aiParsed.testCases.length >= 2
      ? (aiParsed.testCases as Array<{ input: string; expectedOutput: string; isHidden?: boolean }>)
      : fallback.testCases;
    const subjectPayload =
      typeof aiParsed?.subjectPayload === "object" && aiParsed.subjectPayload !== null
        ? (aiParsed.subjectPayload as Record<string, unknown>)
        : fallback.subjectPayload;

    const initialAiDifficultyRaw =
      typeof aiParsed?.initialDifficulty === "string" ? aiParsed.initialDifficulty.toUpperCase() : "MEDIUM";
    let initialAiDifficulty: QuestionDifficulty =
      initialAiDifficultyRaw === "EASY" || initialAiDifficultyRaw === "HARD" ? initialAiDifficultyRaw : "MEDIUM";

    // Multi-Provider Stage 2 & 3: Fast Subject Classification & Difficulty Assessment (Groq / Cloudflare)
    const stageProviders: Record<string, string> = {
      generation: providerUsed ?? "deterministic-fallback",
      classification: "rule-based",
      difficulty: "rubric-v1",
      embeddings: "jaccard-lexical",
    };

    try {
      const classRes = await this.aiProvider.completeForTask(
        "subject_classification",
        "Return ONLY valid JSON: {\"topicTags\": string[]}. Refine 2-4 concise CS topic tags.",
        JSON.stringify({ subject, title, statement: statement.slice(0, 600), currentTags: topicTags }),
        200,
        { overrides },
      );
      const classJson = safeJsonParseObject(classRes.output);
      if (Array.isArray(classJson?.topicTags) && classJson.topicTags.length > 0) {
        topicTags.splice(0, topicTags.length, ...classJson.topicTags.map(String).slice(0, 5));
      }
      stageProviders.classification = classRes.provider;
      await this.database.client.aiProviderConfig
        .updateMany({ where: { providerKey: classRes.provider }, data: { dailyUsed: { increment: 1 } } })
        .catch(() => undefined);
    } catch {
      // Keep generated topicTags if classification provider is unavailable.
    }

    try {
      const diffRes = await this.aiProvider.completeForTask(
        "difficulty_classification",
        "Return ONLY valid JSON: {\"difficulty\": \"EASY\" | \"MEDIUM\" | \"HARD\"}.",
        JSON.stringify({ subject, title, constraints, expectedTimeComplexity }),
        80,
        { overrides },
      );
      const diffJson = safeJsonParseObject(diffRes.output);
      const d = typeof diffJson?.difficulty === "string" ? diffJson.difficulty.toUpperCase() : "";
      if (d === "EASY" || d === "MEDIUM" || d === "HARD") {
        initialAiDifficulty = d;
      }
      stageProviders.difficulty = diffRes.provider;
      await this.database.client.aiProviderConfig
        .updateMany({ where: { providerKey: diffRes.provider }, data: { dailyUsed: { increment: 1 } } })
        .catch(() => undefined);
    } catch {
      // Keep initialAiDifficulty from generation or rubric.
    }

    // Multi-Provider Stage 4: Semantic Embedding via Voyage AI (when VOYAGE_API_KEY is configured)
    const voyageEmbedding = await this.aiProvider.computeEmbedding(`${title}\n${statement}`);
    if (voyageEmbedding && voyageEmbedding.length > 0) {
      stageProviders.embeddings = `voyage (${voyageEmbedding.length}d)`;
      await this.database.client.aiProviderConfig
        .updateMany({ where: { providerKey: "voyage" }, data: { dailyUsed: { increment: 1 } } })
        .catch(() => undefined);
    }

    // Independent Difficulty Evaluator
    const difficultyEval = evaluateQuestionDifficulty({
      primarySubject: subject,
      statement,
      constraints,
      topicTags,
      expectedTimeComplexity,
      expectedSpaceComplexity,
      edgeCaseCount: Math.max(1, examples.length - 1),
      initialAiDifficulty,
    });

    // Originality & 6-Stage Quality Validation against existing Problems and Candidates
    const [existingProblems, existingCandidates] = await Promise.all([
      this.database.client.problemVersion.findMany({
        select: { title: true, statement: true },
        orderBy: { createdAt: "desc" },
        take: 150,
      }),
      this.database.client.generatedQuestionCandidate.findMany({
        select: { title: true, statement: true },
        orderBy: { createdAt: "desc" },
        take: 150,
      }),
    ]);

    const existingTitlesAndStatements = [
      ...existingProblems,
      ...existingCandidates,
    ];

    const validationReport = validateCandidateQuality({
      title,
      statement,
      primarySubject: subject,
      inputFormat,
      outputFormat,
      constraints,
      examples,
      hints,
      editorial,
      expectedTimeComplexity,
      expectedSpaceComplexity,
      topicTags,
      testCases,
      subjectPayload,
      existingTitlesAndStatements,
    });

    const initialStatus: CandidateStatus =
      validationReport.similarityFlag === "DUPLICATE"
        ? "DUPLICATE"
        : validationReport.passed
          ? "PENDING_APPROVAL"
          : "VALIDATION_FAILED";

    const created = await this.database.client.generatedQuestionCandidate.create({
      data: {
        batchId: params.batchId ?? null,
        companyQuestionId: params.researchContext?.companyQuestionId ?? null,
        sourceUrl:
          params.researchContext?.sourceUrl && isPermittedPublicUrl(params.researchContext.sourceUrl)
            ? params.researchContext.sourceUrl
            : null,
        sourceEvidenceExcerpt: safeExcerpt || null,
        sourceCompany: params.researchContext?.sourceCompany ?? null,
        researchClassification,
        primarySubject: subject,
        topicTagsJson: topicTags,
        relevantSkillsJson: relevantSkills,
        variantType,
        title,
        slug: slugifyTitle(title),
        statement,
        inputFormat,
        outputFormat,
        constraintsJson: constraints,
        examplesJson: examples,
        hintsJson: hints,
        editorial,
        commonMistakesJson: commonMistakes,
        expectedTimeComplexity,
        expectedSpaceComplexity,
        testCasesJson: testCases,
        subjectPayloadJson: (subjectPayload ?? undefined) as object | undefined,
        initialAiDifficulty: difficultyEval.initialAiDifficulty,
        evaluatorDifficulty: difficultyEval.evaluatorDifficulty,
        finalDifficulty: difficultyEval.finalDifficulty,
        difficultyConfidence: difficultyEval.confidence,
        difficultyReason: difficultyEval.reason,
        difficultyModelVersion: difficultyEval.modelVersion,
        originalityScore: validationReport.originalityScore,
        similarityFlag: validationReport.similarityFlag,
        validationPassed: validationReport.passed,
        validationReportJson: { ...validationReport, stageProviders } as unknown as object,
        providerUsed,
        modelUsed,
        status: initialStatus,
      },
    });

    await this.database.client.generationAuditLog.create({
      data: {
        batchId: params.batchId ?? null,
        candidateId: created.id,
        actorUserId: params.actorUserId ?? null,
        action: "CANDIDATE_GENERATED",
        detailsJson: {
          primarySubject: subject,
          variantType,
          status: initialStatus,
          providerUsed,
        },
      },
    });

    return created;
  }

  async runScheduledBatch(params: {
    actorUserId?: string;
    triggerType?: "SCHEDULED" | "MANUAL";
    overrideDate?: Date;
  }) {
    const schedule = await this.getOrCreateSchedule();
    if (schedule.paused && params.triggerType !== "MANUAL") {
      return { skipped: true, reason: "Scheduler is paused." };
    }

    const plan = buildScheduledBatchPlan({
      now: params.overrideDate,
      timezone: schedule.timezone,
      weekdayDsaTarget: schedule.weekdayDsaTarget,
      weekendSubjectTarget: schedule.weekendSubjectTarget,
      weekendEngineeringTarget: schedule.weekendEngineeringTarget,
      enabledSubjects: Array.isArray(schedule.enabledSubjectsJson)
        ? (schedule.enabledSubjectsJson as QuestionSubject[])
        : [...NON_DSA_WEEKEND_SUBJECTS],
    });

    // Idempotency check: prevent duplicate daily batches
    const existing = await this.database.client.questionGenerationBatch.findUnique({
      where: { idempotencyKey: plan.idempotencyKey },
      include: { candidates: true },
    });
    if (existing && existing.status === "COMPLETED") {
      return { skipped: true, reason: "Batch already completed for this date.", batch: existing };
    }

    const batch = existing
      ? await this.database.client.questionGenerationBatch.update({
          where: { id: existing.id },
          data: { status: "RUNNING", startedAt: new Date(), errorMessage: null },
        })
      : await this.database.client.questionGenerationBatch.create({
          data: {
            batchDate: plan.batchDate,
            dayType: plan.dayType,
            timezone: plan.timezone,
            status: "RUNNING",
            idempotencyKey: plan.idempotencyKey,
            triggerType: params.triggerType ?? "SCHEDULED",
            targetCount: plan.totalTargetCount,
            startedAt: new Date(),
          },
        });

    let generatedCount = 0;
    let validatedCount = 0;
    let publishedCount = 0;
    let failedCount = 0;

    try {
      const research = await this.discoverResearchSignals({ limit: 10 });
      let findingIdx = 0;

      for (const [subjectKey, count] of Object.entries(plan.targets)) {
        const target = count ?? 0;
        const subject = subjectKey as QuestionSubject;
        for (let i = 0; i < target; i++) {
          const finding = research.findings[findingIdx % Math.max(1, research.findings.length)];
          findingIdx++;
          try {
            const candidate = await this.generateOriginalCandidate({
              actorUserId: params.actorUserId,
              batchId: batch.id,
              primarySubject: subject,
              variantType: VARIANT_TYPES[(i + findingIdx) % VARIANT_TYPES.length],
              researchContext: finding
                ? {
                    companyQuestionId: finding.companyQuestionId,
                    sourceCompany: finding.company,
                    sourceUrl: finding.sourceUrl ?? undefined,
                    excerpt: finding.excerpt,
                    topics: [finding.category, subject],
                  }
                : undefined,
            });
            generatedCount++;
            if (candidate.validationPassed) {
              validatedCount++;
              if (
                schedule.publishMode === "AUTO_STRICT" &&
                candidate.originalityScore >= 0.5 &&
                candidate.similarityFlag === "CLEAR"
              ) {
                await this.publishCandidate(candidate.id, params.actorUserId ?? "system-scheduler");
                publishedCount++;
              }
            } else {
              failedCount++;
            }
          } catch {
            failedCount++;
          }
        }
      }

      const finalStatus =
        failedCount === 0
          ? "COMPLETED"
          : generatedCount > 0
            ? "PARTIAL"
            : "FAILED";

      const completedBatch = await this.database.client.questionGenerationBatch.update({
        where: { id: batch.id },
        data: {
          status: finalStatus,
          generatedCount,
          validatedCount,
          publishedCount,
          failedCount,
          completedAt: new Date(),
        },
        include: { candidates: true },
      });

      return { skipped: false, plan, batch: completedBatch };
    } catch (error) {
      await this.database.client.questionGenerationBatch.update({
        where: { id: batch.id },
        data: {
          status: "FAILED",
          generatedCount,
          validatedCount,
          publishedCount,
          failedCount,
          errorMessage: error instanceof Error ? error.message.slice(0, 500) : "Batch execution failed.",
          completedAt: new Date(),
        },
      });
      throw error;
    }
  }

  async listCandidates(params: {
    status?: string;
    subject?: string;
    difficulty?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.max(1, Math.min(50, params.limit ?? 20));
    const where = {
      ...(params.status ? { status: params.status } : {}),
      ...(params.subject ? { primarySubject: params.subject } : {}),
      ...(params.difficulty ? { finalDifficulty: params.difficulty } : {}),
    };

    const [items, total] = await Promise.all([
      this.database.client.generatedQuestionCandidate.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        include: { metrics: true },
      }),
      this.database.client.generatedQuestionCandidate.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async getCandidateById(id: string) {
    const candidate = await this.database.client.generatedQuestionCandidate.findUnique({
      where: { id },
      include: {
        metrics: true,
        auditLogs: { orderBy: { createdAt: "desc" }, take: 20 },
      },
    });
    if (!candidate) throw new NotFoundException("Generated candidate not found.");
    return candidate;
  }

  async reviewCandidate(
    id: string,
    actorUserId: string,
    decision: "APPROVE" | "REJECT" | "NEEDS_REVISION" | "ARCHIVE",
    notes?: string,
  ) {
    const candidate = await this.getCandidateById(id);
    const statusMap: Record<typeof decision, CandidateStatus> = {
      APPROVE: "APPROVED",
      REJECT: "REJECTED",
      NEEDS_REVISION: "NEEDS_REVISION",
      ARCHIVE: "ARCHIVED",
    };

    if (decision === "APPROVE" && !candidate.validationPassed) {
      throw new BadRequestException("Cannot approve a candidate that failed mandatory validation.");
    }

    const updated = await this.database.client.generatedQuestionCandidate.update({
      where: { id },
      data: {
        status: statusMap[decision],
        reviewNotes: notes ?? candidate.reviewNotes,
        ...(decision === "APPROVE" ? { approvedByUserId: actorUserId, approvedAt: new Date() } : {}),
      },
    });

    await this.database.client.generationAuditLog.create({
      data: {
        candidateId: id,
        actorUserId,
        action: `CANDIDATE_${decision}`,
        detailsJson: { notes: notes ?? null },
      },
    });

    return updated;
  }

  async publishCandidate(
    id: string,
    actorUserId: string,
    options?: { setAsDaily?: boolean },
  ) {
    const candidate = await this.getCandidateById(id);
    if (!candidate.validationPassed) {
      throw new BadRequestException("Candidate must pass all validation stages before publishing.");
    }
    if (candidate.status === "PUBLISHED") {
      return candidate;
    }

    let publishedTargetType = "GENERATED_QUESTION";
    let publishedTargetId = candidate.id;

    // Integrate into existing platform sections without duplicating records
    if (candidate.primarySubject === "DSA") {
      const mappedDifficulty =
        candidate.finalDifficulty === "EASY"
          ? "ROOKIE"
          : candidate.finalDifficulty === "HARD"
            ? "ELITE"
            : "CORE";

      const authorRecord =
        (await this.database.client.user.findUnique({ where: { id: actorUserId }, select: { id: true } }).catch(() => null)) ??
        (await this.database.client.user.findFirst({ select: { id: true } }));

      if (authorRecord) {
        const examplesArr = Array.isArray(candidate.examplesJson)
          ? (candidate.examplesJson as Array<{ input?: string; output?: string; explanation?: string }>)
          : [];
        const constraintsArr = Array.isArray(candidate.constraintsJson)
          ? candidate.constraintsJson.map(String)
          : [];
        const hintsArr = Array.isArray(candidate.hintsJson)
          ? candidate.hintsJson.map(String)
          : [];
        const testsArr = Array.isArray(candidate.testCasesJson)
          ? (candidate.testCasesJson as Array<{ input?: string; expectedOutput?: string; isHidden?: boolean }>)
          : [];

        const problem = await this.database.client.problem.create({
          data: {
            slug: candidate.slug,
            authorId: authorRecord.id,
            visibility: "PUBLIC",
            status: "PUBLISHED",
            reviewStatus: "APPROVED",
            publishedAt: new Date(),
            reviewedAt: new Date(),
            reviewedById: authorRecord.id,
            reviewNote: "Published via AI Generation Control Center (AlgoArenaAI Original Variant)",
          },
        });

        const version = await this.database.client.problemVersion.create({
          data: {
            problemId: problem.id,
            versionNumber: 1,
            title: candidate.title.slice(0, 160),
            statement: `${candidate.statement}\n\n> *AlgoArenaAI Original Variant*`,
            inputFormat: candidate.inputFormat || "Standard input",
            outputFormat: candidate.outputFormat || "Standard output",
            difficulty: mappedDifficulty,
            constraints: {
              create: constraintsArr.map((desc, idx) => ({
                label: `Constraint ${idx + 1}`,
                description: desc,
                sortOrder: idx,
              })),
            },
            examples: {
              create: examplesArr.map((ex, idx) => ({
                input: String(ex.input ?? ""),
                output: String(ex.output ?? ""),
                explanation: ex.explanation ? String(ex.explanation) : null,
                sortOrder: idx,
              })),
            },
            testCases: {
              create: testsArr.map((tc, idx) => ({
                input: String(tc.input ?? ""),
                expectedOutput: String(tc.expectedOutput ?? ""),
                visibility: tc.isHidden ? "HIDDEN" : "SAMPLE",
                sortOrder: idx,
              })),
            },
            hints: {
              create: hintsArr.map((h, idx) => ({
                content: h,
                sortOrder: idx,
              })),
            },
            ...(candidate.editorial
              ? {
                  editorial: {
                    create: {
                      content: candidate.editorial,
                      timeComplexity: candidate.expectedTimeComplexity || null,
                      spaceComplexity: candidate.expectedSpaceComplexity || null,
                    },
                  },
                }
              : {}),
          },
        });

        await this.database.client.problem.update({
          where: { id: problem.id },
          data: { publishedVersionId: version.id },
        });

        // If setAsDaily is requested or no DailyChallenge exists for today, set today's DailyChallenge.
        const todayUtc = new Date();
        todayUtc.setUTCHours(0, 0, 0, 0);
        const existingDaily = await this.database.client.dailyChallenge.findUnique({
          where: { challengeDate: todayUtc },
        });
        if (options?.setAsDaily || !existingDaily) {
          await this.database.client.dailyChallenge.upsert({
            where: { challengeDate: todayUtc },
            create: {
              challengeDate: todayUtc,
              problemId: problem.id,
              problemVersionId: version.id,
              difficulty: mappedDifficulty,
              topicName: Array.isArray(candidate.topicTagsJson)
                ? String(candidate.topicTagsJson[0] ?? "DSA")
                : "DSA",
            },
            update: options?.setAsDaily
              ? {
                  problemId: problem.id,
                  problemVersionId: version.id,
                  difficulty: mappedDifficulty,
                }
              : {},
          });
        }

        publishedTargetType = "DSA_PROBLEM";
        publishedTargetId = problem.id;
      }
    } else if (candidate.primarySubject === "ENGINEERING_LAB") {
      const engDifficulty =
        candidate.finalDifficulty === "EASY"
          ? "ROOKIE"
          : candidate.finalDifficulty === "HARD"
            ? "ELITE"
            : "CORE";
      const eng = await this.database.client.engineeringChallenge.create({
        data: {
          slug: candidate.slug,
          title: candidate.title,
          description: candidate.statement,
          category: "DEBUGGING",
          difficulty: engDifficulty,
          language: "typescript",
          estimatedMinutes: 35,
          skillsTested: Array.isArray(candidate.relevantSkillsJson)
            ? (candidate.relevantSkillsJson.map(String))
            : ["Debugging"],
          sourceType: "CUSTOM",
          status: "PUBLISHED",
          aiPolicy: "ASSISTED",
          setupInstructions: "Inspect the project files and acceptance criteria.",
          taskInstructions: candidate.statement,
          evaluationCriteriaJson: [
            "Correctness on all edge cases",
            "Clean architecture and maintainable code",
          ],
          publishedAt: new Date(),
        },
      });
      publishedTargetType = "ENGINEERING_CHALLENGE";
      publishedTargetId = eng.id;
    } else if (candidate.primarySubject === "SQL") {
      const payload = (candidate.subjectPayloadJson ?? {}) as Record<string, unknown>;
      const sql = await this.database.client.sqlChallenge.create({
        data: {
          slug: candidate.slug,
          title: candidate.title,
          difficulty: candidate.finalDifficulty,
          topic: "SQL",
          description: `${candidate.statement}\n\n*AlgoArenaAI Original Variant*`,
          schemaSql:
            typeof payload.schemaSql === "string"
              ? payload.schemaSql
              : "CREATE TABLE records (id INT PRIMARY KEY, val INT);",
          seedSql:
            typeof payload.seedSql === "string"
              ? payload.seedSql
              : "INSERT INTO records VALUES (1, 100), (2, 200);",
          expectedTablesJson: Array.isArray(candidate.examplesJson) ? (candidate.examplesJson as object) : [],
          solutionSql:
            typeof payload.solutionSql === "string"
              ? payload.solutionSql
              : "SELECT * FROM records;",
        },
      });
      publishedTargetType = "SQL_CHALLENGE";
      publishedTargetId = sql.id;
    }

    const updated = await this.database.client.generatedQuestionCandidate.update({
      where: { id },
      data: {
        status: "PUBLISHED",
        publishedTargetType,
        publishedTargetId,
        approvedByUserId: candidate.approvedByUserId ?? actorUserId,
        approvedAt: candidate.approvedAt ?? new Date(),
        publishedAt: new Date(),
      },
    });

    await this.database.client.generatedQuestionMetric.upsert({
      where: { candidateId: id },
      create: { candidateId: id },
      update: {},
    });

    await this.database.client.generationAuditLog.create({
      data: {
        candidateId: id,
        actorUserId,
        action: "CANDIDATE_PUBLISHED",
        detailsJson: { publishedTargetType, publishedTargetId },
      },
    });

    return updated;
  }

  async listPublishedQuestions(params: { subject?: string; difficulty?: string; page?: number; limit?: number }) {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.max(1, Math.min(50, params.limit ?? 24));
    const where = {
      status: "PUBLISHED",
      ...(params.subject ? { primarySubject: params.subject } : {}),
      ...(params.difficulty ? { finalDifficulty: params.difficulty } : {}),
    };
    const [items, total] = await Promise.all([
      this.database.client.generatedQuestionCandidate.findMany({
        where,
        orderBy: { publishedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        include: { metrics: true },
      }),
      this.database.client.generatedQuestionCandidate.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async reportAmbiguity(candidateId: string, actorUserId: string, reason: string) {
    await this.getCandidateById(candidateId);
    const metric = await this.database.client.generatedQuestionMetric.upsert({
      where: { candidateId },
      create: { candidateId, ambiguityReports: 1, qualityScore: 0.9 },
      update: {
        ambiguityReports: { increment: 1 },
        qualityScore: { decrement: 0.05 },
      },
    });
    await this.database.client.generationAuditLog.create({
      data: {
        candidateId,
        actorUserId,
        action: "STUDENT_AMBIGUITY_REPORT",
        detailsJson: { reason: reason.slice(0, 500) },
      },
    });
    return metric;
  }

  private buildStructuredFallbackCandidate(
    subject: QuestionSubject,
    variantType: VariantType,
    topics?: string[],
  ) {
    const tagList = topics && topics.length > 0 ? topics : [subject.toLowerCase(), "problem solving"];
    if (subject === "SQL") {
      return {
        title: `Windowed Revenue Stability Audit (${variantType.replace(/_/g, " ")})`,
        statement:
          "Given an orders table with customer_id, order_date, and amount_cents, write a SQL query to identify customers whose rolling 3-order average spend strictly increased across consecutive orders.",
        inputFormat: "Table orders(id INT, customer_id INT, order_date DATE, amount_cents INT)",
        outputFormat: "Rows of (customer_id, latest_avg_cents) ordered by customer_id ASC",
        constraints: ["1 <= rows <= 10^5", "amount_cents >= 0"],
        examples: [
          { input: "(1, 2026-01-01, 100), (1, 2026-01-02, 200)", output: "customer_id=1", explanation: "Rolling average increases." },
          { input: "Empty orders table", output: "0 rows", explanation: "Edge case with no input rows." },
        ],
        hints: ["Use AVG() OVER (PARTITION BY customer_id ORDER BY order_date ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)."],
        editorial: "Compute rolling 3-order averages using window frames and compare consecutive window values with LAG().",
        commonMistakes: ["Forgetting ORDER BY inside the window specification."],
        expectedTimeComplexity: "O(N log N)",
        expectedSpaceComplexity: "O(N)",
        topicTags: ["window functions", "aggregation", ...tagList],
        relevantSkills: ["SQL", "Analytical Queries"],
        testCases: [
          { input: "3 ascending orders", expectedOutput: "1 row", isHidden: false },
          { input: "Tied amounts", expectedOutput: "0 rows", isHidden: true },
        ],
        subjectPayload: {
          schemaSql: "CREATE TABLE orders (id INT PRIMARY KEY, customer_id INT, order_date DATE, amount_cents INT);",
          seedSql: "INSERT INTO orders VALUES (1, 1, '2026-01-01', 100);",
          solutionSql: "SELECT customer_id FROM orders GROUP BY customer_id;",
        },
      };
    }

    if (subject === "ENGINEERING_LAB") {
      return {
        title: `Idempotent Webhook Retry Queue (${variantType.replace(/_/g, " ")})`,
        statement:
          "A payment webhook processor currently drops retries when duplicate delivery keys arrive out of order. Refactor the queue handler to guarantee at-most-once state transitions while preserving dead-letter diagnostics.",
        inputFormat: "TypeScript service module with webhook handler and unit test suite",
        outputFormat: "All public and hidden tests pass with idempotent state transitions",
        constraints: ["Handle concurrent duplicate deliveries", "No external network calls"],
        examples: [
          { input: "Duplicate event_id='evt_1' sent twice", output: "Processed once, second returns 200 cached", explanation: "Idempotency check." },
          { input: "Malformed signature payload", output: "Rejected with 401 without mutating state", explanation: "Edge case security check." },
        ],
        hints: ["Store processed event keys atomically before executing downstream side effects."],
        editorial: "Introduce an idempotency ledger keyed by event_id with deterministic status transitions and dead-letter logging.",
        commonMistakes: ["Mutating state before validating payload integrity."],
        expectedTimeComplexity: "O(1) per event",
        expectedSpaceComplexity: "O(N) stored keys",
        topicTags: ["idempotency", "debugging", "concurrency", ...tagList],
        relevantSkills: ["Backend Engineering", "Reliability"],
        testCases: [
          { input: "duplicate event", expectedOutput: "single side-effect", isHidden: false },
          { input: "out-of-order retry", expectedOutput: "consistent final state", isHidden: true },
        ],
        subjectPayload: {
          acceptanceCriteria: [
            "Idempotent handling of duplicate event IDs",
            "Dead-letter capture for failed retries",
          ],
        },
      };
    }

    return {
      title: `Bounded Telemetry Window Partitioning (${variantType.replace(/_/g, " ")})`,
      statement:
        "You are given an integer array latencies of length n and a threshold k. Find the maximum length of a contiguous subarray where the difference between the maximum and minimum latency does not exceed k, and return both the length and starting index.",
      inputFormat: "First line: n and k. Second line: n space-separated integers.",
      outputFormat: "Two integers: maximum valid subarray length and its 0-based start index.",
      constraints: ["1 <= n <= 10^5", "0 <= k <= 10^9", "0 <= latencies[i] <= 10^9"],
      examples: [
        { input: "n=5, k=3, latencies=[8, 2, 4, 7, 5]", output: "3 1", explanation: "Subarray [2, 4, 7] has max-min=5 > 3, while [4, 7, 5] has 7-4=3." },
        { input: "n=1, k=0, latencies=[42]", output: "1 0", explanation: "Single-element array edge case." },
      ],
      hints: ["Maintain two monotonic deques (for window maximum and window minimum) while expanding the right pointer."],
      editorial: "Use a sliding window with two monotonic deques to track the current maximum and minimum in O(1) amortized time per element.",
      commonMistakes: ["Using O(N^2) nested loops which time out for n = 10^5."],
      expectedTimeComplexity: "O(N)",
      expectedSpaceComplexity: "O(N)",
      topicTags: ["sliding window", "monotonic queue", ...tagList],
      relevantSkills: ["Algorithms", "Data Structures"],
      testCases: [
        { input: "5 3\n8 2 4 7 5", expectedOutput: "3 2", isHidden: false },
        { input: "1 0\n42", expectedOutput: "1 0", isHidden: true },
      ],
      subjectPayload: null,
    };
  }
}
