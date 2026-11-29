import { BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  HttpException,
  HttpStatus, ForbiddenException } from "@nestjs/common";

import { DatabaseService } from "../../database/database.service.js";
import { AiGenerateDto } from "./dto/ai-generate.dto.js";
import { AiHintDto } from "./dto/ai-hint.dto.js";
import { AiExplanationDto } from "./dto/ai-explanation.dto.js";
import { AiTranslationDto } from "./dto/ai-translation.dto.js";
import { AiCodeReviewDto } from "./dto/ai-code-review.dto.js";
import { AiOptimizationReviewDto } from "./dto/ai-optimization-review.dto.js";
import { AiResearchSourceDto } from "./dto/ai-research-source.dto.js";
import { AiProblemDnaDto } from "./dto/ai-problem-dna.dto.js";
import { AiProblemVariantDto } from "./dto/ai-problem-variant.dto.js";
import { AiProblemTestGenerationDto } from "./dto/ai-problem-test-generation.dto.js";
import { AiProblemReviewDecisionDto, AiProblemPublishDto, AiProblemReviewSubmitDto } from "./dto/ai-problem-review.dto.js";
import { AI_HINT_STAGES, buildAiHintPrompts, getAiHintStageMetadata } from "./ai-hints.utils.js";
import { AI_EXPLANATION_MODES, buildAiExplanationPrompts } from "./ai-explanations.utils.js";
import { AI_TRANSLATION_CACHE_TTL_SECONDS, AI_TRANSLATION_TARGETS, buildAiTranslationPrompts, getCachedAiTranslation, restoreAiTranslationArtifacts, setCachedAiTranslation } from "./ai-translation.utils.js";
import { AI_CODE_REVIEW_PROMPT_VERSION, buildAiCodeReviewPrompts, isAiCodeReviewLanguage, isValidAiCodeReviewProblemSlug } from "./ai-code-review.utils.js";
import { AI_OPTIMIZATION_REVIEW_PROMPT_VERSION, buildAiOptimizationReviewPrompts } from "./ai-optimization-review.utils.js";
import { AI_RESEARCH_PROMPT_VERSION, buildAiResearchExtractionPrompts, hashResearchContent, isResearchSourceId, isResearchSourceType, parseAiResearchExtraction, type AiResearchExtractionResult } from "./ai-research.utils.js";
import { AI_PROBLEM_DNA_PROMPT_VERSION, buildAiProblemDnaPrompts, isProblemDnaId, parseAiProblemDna } from "./ai-problem-dna.utils.js";
import { AI_PROBLEM_VARIANT_PROMPT_VERSION, buildAiProblemVariantPrompts, isProblemVariantType, parseAiProblemVariant } from "./ai-problem-variant.utils.js";
import { AI_PROBLEM_TEST_PROMPT_VERSION, AI_PROBLEM_TEST_CATEGORIES, buildAiProblemTestPrompts, isProblemTestCategory, parseAiProblemTests } from "./ai-problem-test-generation.utils.js";
import { AI_PROBLEM_TEST_VALIDATION_STRATEGY, validateAiProblemTestSuite } from "./ai-problem-test-validation.utils.js";
import { AI_PROBLEM_SIMILARITY_THRESHOLDS, AI_PROBLEM_SIMILARITY_VERSION, assessProblemVariantNovelty } from "./ai-problem-similarity.utils.js";
import { AI_PROBLEM_REVIEW_VERSION, getDecisionTransition, getPublishBlocker, getReviewSubmissionBlocker, isAuthorizedProblemReviewer, parseReviewerIds } from "./ai-problem-review.utils.js";
import { AiJobQueueService } from "./ai-job-queue.service.js";
import { AI_JOB_DEFAULT_DAILY_LIMIT, AI_JOB_DEFAULT_MAX_ATTEMPTS } from "./ai-job.constants.js";
import { AiProviderClient } from "./ai-provider.client.js";
import { validateAiOutput, validateAiUserPrompt } from "./ai-safety.js";
import {
  createAiRequestHash,
  normalizeIdempotencyKey,
  readBoundedPositiveInt,
} from "./ai-job.utils.js";

const DEFAULT_PROMPT_KEY = "assistant.default";
const AI_JOB_PUBLIC_ERROR = "AI generation failed after the configured retries.";

@Injectable()
export class AiGatewayService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AiProviderClient) private readonly provider: AiProviderClient,
    @Inject(AiJobQueueService) private readonly aiJobQueue: AiJobQueueService,
  ) {}

  async getStatus() {
    const runtime = this.provider.getRuntimeMetadata();
    const prompts = await this.database.client.aiPromptTemplate.findMany({
      where: { enabled: true },
      select: { key: true, version: true, name: true },
      orderBy: [{ key: "asc" }, { version: "desc" }],
    });

    return {
      status: runtime.configured ? "configured" : "not_configured",
      provider: runtime.provider,
      model: runtime.model || null,
      configured: runtime.configured,
      maxOutputTokens: runtime.maxOutputTokens,
      activePrompts: prompts,
    };
  }

  async generateHint(input: AiHintDto) {
    if (!AI_HINT_STAGES.includes(input.stage)) {
      throw new BadRequestException("Choose a valid AI hint stage.");
    }

    const metadata = getAiHintStageMetadata(input.stage);
    const previousHints = Array.isArray(input.previousHints) ? input.previousHints : [];
    if (previousHints.length !== metadata.index) {
      throw new BadRequestException(
        "Request hints in order: Direction, Observation, Algorithm, then Pseudocode.",
      );
    }

    const runtime = this.provider.getRuntimeMetadata();
    if (!runtime.configured) {
      throw new ServiceUnavailableException(
        "AI provider is not configured. Configure the AI environment variables before requesting hints.",
      );
    }

    const prompts = buildAiHintPrompts({ ...input, previousHints });
    const hintModel = (process.env.AI_FALLBACK_MODEL ?? "").trim() || undefined;
    const completion = await this.provider.complete(
      prompts.systemPrompt,
      prompts.userPrompt,
      Math.min(prompts.maxOutputTokens, runtime.maxOutputTokens),
      hintModel,
    );

    return {
      stage: input.stage,
      label: prompts.label,
      hint: completion.output,
      nextStage: prompts.nextStage,
      provider: completion.provider,
      model: completion.model,
      usage: completion.usage,
    };
  }
  async explainProblem(input: AiExplanationDto) {
    if (!AI_EXPLANATION_MODES.includes(input.mode)) {
      throw new BadRequestException("Choose a valid AI explanation mode.");
    }

    const runtime = this.provider.getRuntimeMetadata();
    if (!runtime.configured) {
      throw new ServiceUnavailableException(
        "AI provider is not configured. Configure the AI environment variables before requesting explanations.",
      );
    }

    const prompts = buildAiExplanationPrompts(input);
    const fallbackModel = process.env.AI_FALLBACK_MODEL?.trim() || undefined;
    const completion = await this.provider.complete(
      prompts.systemPrompt,
      prompts.userPrompt,
      Math.min(prompts.maxOutputTokens, runtime.maxOutputTokens),
      fallbackModel,
    );

    return {
      mode: input.mode,
      label: prompts.label,
      explanation: completion.output,
      provider: completion.provider,
      model: completion.model,
      usage: completion.usage,
    };
  }
  async translateProblem(input: AiTranslationDto) {
    if (!AI_TRANSLATION_TARGETS.includes(input.targetLanguage)) {
      throw new BadRequestException("Choose English, Hindi, or Hinglish as the translation language.");
    }

    const cached = getCachedAiTranslation(input);
    if (cached) {
      return {
        targetLanguage: input.targetLanguage,
        targetLabel: buildAiTranslationPrompts(input).targetLabel,
        translation: cached.translation,
        promptVersion: cached.promptVersion,
        cache: { hit: true, ttlSeconds: AI_TRANSLATION_CACHE_TTL_SECONDS },
        provider: cached.provider,
        model: cached.model,
        usage: null,
      };
    }

    const runtime = this.provider.getRuntimeMetadata();
    if (!runtime.configured) {
      throw new ServiceUnavailableException(
        "AI provider is not configured. Configure the AI environment variables before requesting translations.",
      );
    }

    const prompts = buildAiTranslationPrompts(input);
    const safeUserPrompt = validateAiUserPrompt(prompts.userPrompt);
    const fallbackModel = process.env.AI_FALLBACK_MODEL?.trim() || undefined;
    const completion = await this.provider.complete(
      prompts.systemPrompt,
      safeUserPrompt,
      Math.min(prompts.maxOutputTokens, runtime.maxOutputTokens),
      fallbackModel,
    );
    const safeOutput = validateAiOutput(completion.output);
    const translation = restoreAiTranslationArtifacts(safeOutput, prompts.protectedArtifacts);

    setCachedAiTranslation(input, {
      translation,
      provider: completion.provider,
      model: completion.model,
    });

    return {
      targetLanguage: input.targetLanguage,
      targetLabel: prompts.targetLabel,
      translation,
      promptVersion: prompts.promptVersion,
      cache: { hit: false, ttlSeconds: AI_TRANSLATION_CACHE_TTL_SECONDS },
      provider: completion.provider,
      model: completion.model,
      usage: completion.usage,
    };
  }
  async reviewCode(userId: string, input: AiCodeReviewDto) {
    if (!isValidAiCodeReviewProblemSlug(input.problemSlug)) {
      throw new BadRequestException("problemSlug must contain only letters, digits, and hyphens.");
    }
    if (!isAiCodeReviewLanguage(input.language)) {
      throw new BadRequestException("Choose C++, Python, JavaScript, or Java for code review.");
    }

    const currentCode = validateAiUserPrompt(input.currentCode);
    const runtime = this.provider.getRuntimeMetadata();
    if (!runtime.configured) {
      throw new ServiceUnavailableException(
        "AI provider is not configured. Configure the AI environment variables before requesting a code review.",
      );
    }

    const prompts = buildAiCodeReviewPrompts({ ...input, currentCode });
    const safeUserPrompt = validateAiUserPrompt(prompts.userPrompt);
    const fallbackModel = process.env.AI_FALLBACK_MODEL?.trim() || undefined;
    const completion = await this.provider.complete(
      prompts.systemPrompt,
      safeUserPrompt,
      Math.min(prompts.maxOutputTokens, runtime.maxOutputTokens),
      fallbackModel,
    );
    const review = validateAiOutput(completion.output);

    return this.database.client.aiCodeReview.create({
      data: {
        userId,
        problemSlug: input.problemSlug.trim(),
        problemTitle: input.problemTitle.trim(),
        language: input.language,
        sourceCode: currentCode,
        review,
        provider: completion.provider,
        model: completion.model,
        promptVersion: prompts.promptVersion || AI_CODE_REVIEW_PROMPT_VERSION,
        promptTokens: completion.usage?.promptTokens ?? null,
        completionTokens: completion.usage?.completionTokens ?? null,
        totalTokens: completion.usage?.totalTokens ?? null,
      },
      select: {
        id: true,
        problemSlug: true,
        problemTitle: true,
        language: true,
        review: true,
        provider: true,
        model: true,
        promptVersion: true,
        promptTokens: true,
        completionTokens: true,
        totalTokens: true,
        createdAt: true,
      },
    });
  }

  async listCodeReviews(userId: string, rawProblemSlug?: string) {
    const problemSlug = rawProblemSlug?.trim();
    if (problemSlug && !isValidAiCodeReviewProblemSlug(problemSlug)) {
      throw new BadRequestException("problemSlug must contain only letters, digits, and hyphens.");
    }

    const reviews = await this.database.client.aiCodeReview.findMany({
      where: { userId, ...(problemSlug ? { problemSlug } : {}) },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        problemSlug: true,
        problemTitle: true,
        language: true,
        review: true,
        provider: true,
        model: true,
        promptVersion: true,
        promptTokens: true,
        completionTokens: true,
        totalTokens: true,
        createdAt: true,
      },
    });

    return { reviews };
  }

  async reviewOptimizationCode(userId: string, input: AiOptimizationReviewDto) {
    if (!isValidAiCodeReviewProblemSlug(input.problemSlug)) {
      throw new BadRequestException("problemSlug must contain only letters, digits, and hyphens.");
    }
    if (!isAiCodeReviewLanguage(input.language)) {
      throw new BadRequestException("Choose C++, Python, JavaScript, or Java for optimization review.");
    }

    const currentCode = validateAiUserPrompt(input.currentCode);
    const runtime = this.provider.getRuntimeMetadata();
    if (!runtime.configured) {
      throw new ServiceUnavailableException(
        "AI provider is not configured. Configure the AI environment variables before requesting an optimization review.",
      );
    }

    const prompts = buildAiOptimizationReviewPrompts({ ...input, currentCode });
    const safeUserPrompt = validateAiUserPrompt(prompts.userPrompt);
    const fallbackModel = process.env.AI_FALLBACK_MODEL?.trim() || undefined;
    const completion = await this.provider.complete(
      prompts.systemPrompt,
      safeUserPrompt,
      Math.min(prompts.maxOutputTokens, runtime.maxOutputTokens),
      fallbackModel,
    );
    const review = validateAiOutput(completion.output);

    return this.database.client.aiOptimizationReview.create({
      data: {
        userId,
        problemSlug: input.problemSlug.trim(),
        problemTitle: input.problemTitle.trim(),
        language: input.language,
        sourceCode: currentCode,
        review,
        provider: completion.provider,
        model: completion.model,
        promptVersion: prompts.promptVersion || AI_OPTIMIZATION_REVIEW_PROMPT_VERSION,
        promptTokens: completion.usage?.promptTokens ?? null,
        completionTokens: completion.usage?.completionTokens ?? null,
        totalTokens: completion.usage?.totalTokens ?? null,
      },
      select: {
        id: true,
        problemSlug: true,
        problemTitle: true,
        language: true,
        review: true,
        provider: true,
        model: true,
        promptVersion: true,
        promptTokens: true,
        completionTokens: true,
        totalTokens: true,
        createdAt: true,
      },
    });
  }

  async listOptimizationReviews(userId: string, rawProblemSlug?: string) {
    const problemSlug = rawProblemSlug?.trim();
    if (problemSlug && !isValidAiCodeReviewProblemSlug(problemSlug)) {
      throw new BadRequestException("problemSlug must contain only letters, digits, and hyphens.");
    }
    const reviews = await this.database.client.aiOptimizationReview.findMany({
      where: { userId, ...(problemSlug ? { problemSlug } : {}) },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        problemSlug: true,
        problemTitle: true,
        language: true,
        review: true,
        provider: true,
        model: true,
        promptVersion: true,
        promptTokens: true,
        completionTokens: true,
        totalTokens: true,
        createdAt: true,
      },
    });
    return { reviews };
  }

  async createResearchSource(userId: string, input: AiResearchSourceDto) {
    if (!isResearchSourceType(input.sourceType)) {
      throw new BadRequestException("sourceType must be ARTICLE, PAPER, DOCUMENT, MANUAL, or OTHER.");
    }
    const contentText = validateAiUserPrompt(input.contentText.trim());
    const contentHash = hashResearchContent(contentText);
    const duplicate = await this.database.client.researchSource.findFirst({
      where: { userId, contentHash },
      select: {
        id: true, sourceType: true, title: true, canonicalUrl: true, publisher: true,
        author: true, publishedAt: true, retrievedAt: true, extractionStatus: true,
        extractionSummary: true, createdAt: true, updatedAt: true,
      },
    });
    if (duplicate) return { source: duplicate, duplicate: true };

    const source = await this.database.client.researchSource.create({
      data: {
        userId,
        sourceType: input.sourceType,
        title: input.title.trim(),
        canonicalUrl: input.canonicalUrl?.trim() || null,
        publisher: input.publisher?.trim() || null,
        author: input.author?.trim() || null,
        publishedAt: input.publishedAt ? new Date(input.publishedAt) : null,
        contentText,
        contentHash,
      },
      select: {
        id: true, sourceType: true, title: true, canonicalUrl: true, publisher: true,
        author: true, publishedAt: true, retrievedAt: true, extractionStatus: true,
        extractionSummary: true, createdAt: true, updatedAt: true,
      },
    });
    return { source, duplicate: false };
  }

  async listResearchSources(userId: string, rawStatus?: string) {
    const status = rawStatus?.trim().toUpperCase();
    if (status && !["PENDING", "PROCESSING", "COMPLETED", "FAILED"].includes(status)) {
      throw new BadRequestException("status must be PENDING, PROCESSING, COMPLETED, or FAILED.");
    }
    const sources = await this.database.client.researchSource.findMany({
      where: { userId, ...(status ? { extractionStatus: status } : {}) },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true, sourceType: true, title: true, canonicalUrl: true, publisher: true,
        author: true, publishedAt: true, retrievedAt: true, extractionStatus: true,
        extractionSummary: true, extractedTopics: true, extractionError: true,
        provider: true, model: true, promptVersion: true, createdAt: true, updatedAt: true,
      },
    });
    return { sources };
  }

  async extractResearchSource(userId: string, sourceId: string) {
    if (!isResearchSourceId(sourceId)) {
      throw new BadRequestException("sourceId must be a valid UUID.");
    }
    const source = await this.database.client.researchSource.findFirst({
      where: { id: sourceId, userId },
      select: {
        id: true, userId: true, sourceType: true, title: true, canonicalUrl: true,
        publisher: true, author: true, publishedAt: true, contentText: true,
      },
    });
    if (!source) throw new BadRequestException("Research source was not found.");
    const sourceType = source.sourceType;
    if (!isResearchSourceType(sourceType)) {
      throw new BadRequestException("Stored research source has unsupported sourceType.");
    }

    const runtime = this.provider.getRuntimeMetadata();
    if (!runtime.configured) {
      throw new ServiceUnavailableException(
        "AI provider is not configured. Configure the AI environment variables before extracting research topics and patterns.",
      );
    }
    const prompts = buildAiResearchExtractionPrompts({
      sourceType,
      title: source.title,
      canonicalUrl: source.canonicalUrl,
      publisher: source.publisher,
      author: source.author,
      publishedAt: source.publishedAt?.toISOString() ?? null,
      contentText: source.contentText,
    });
    const safeUserPrompt = validateAiUserPrompt(prompts.userPrompt);
    await this.database.client.researchSource.update({
      where: { id: source.id },
      data: { extractionStatus: "PROCESSING", extractionError: null },
    });

    try {
      const fallbackModel = process.env.AI_FALLBACK_MODEL?.trim() || undefined;
      const completion = await this.provider.complete(
        prompts.systemPrompt,
        safeUserPrompt,
        Math.min(prompts.maxOutputTokens, runtime.maxOutputTokens),
        fallbackModel,
      );
      const safeOutput = validateAiOutput(completion.output);
      const extraction: AiResearchExtractionResult = parseAiResearchExtraction(safeOutput);
      await this.database.client.$transaction(async (tx) => {
        await tx.researchPattern.deleteMany({ where: { sourceId: source.id, userId } });
        if (extraction.patterns.length > 0) {
          await tx.researchPattern.createMany({
            data: extraction.patterns.map((pattern) => ({
              userId,
              sourceId: source.id,
              title: pattern.title,
              topic: pattern.topic,
              patternType: pattern.patternType,
              summary: pattern.summary,
              evidence: pattern.evidence,
              tags: pattern.tags,
            })),
          });
        }
        await tx.researchSource.update({
          where: { id: source.id },
          data: {
            extractionStatus: "COMPLETED",
            extractionError: null,
            extractionSummary: extraction.summary,
            extractedTopics: extraction.topics,
            provider: completion.provider,
            model: completion.model,
            promptVersion: prompts.promptVersion || AI_RESEARCH_PROMPT_VERSION,
            promptTokens: completion.usage?.promptTokens ?? null,
            completionTokens: completion.usage?.completionTokens ?? null,
            totalTokens: completion.usage?.totalTokens ?? null,
          },
        });
      });
      return {
        sourceId: source.id,
        title: source.title,
        extractionStatus: "COMPLETED",
        summary: extraction.summary,
        topics: extraction.topics,
        patterns: extraction.patterns,
        provider: completion.provider,
        model: completion.model,
        promptVersion: prompts.promptVersion,
        usage: completion.usage ?? null,
      };
    } catch (error) {
      await this.database.client.researchSource.update({
        where: { id: source.id },
        data: { extractionStatus: "FAILED", extractionError: "Extraction failed. Check provider configuration and retry." },
      });
      throw error;
    }
  }

  async getResearchPatterns(userId: string, sourceId: string) {
    if (!isResearchSourceId(sourceId)) {
      throw new BadRequestException("sourceId must be a valid UUID.");
    }
    const source = await this.database.client.researchSource.findFirst({
      where: { id: sourceId, userId },
      select: { id: true, title: true, extractionStatus: true, extractionSummary: true, extractedTopics: true },
    });
    if (!source) throw new BadRequestException("Research source was not found.");
    const patterns = await this.database.client.researchPattern.findMany({
      where: { userId, sourceId },
      orderBy: [{ topic: "asc" }, { title: "asc" }],
      take: 100,
      select: { id: true, title: true, topic: true, patternType: true, summary: true, evidence: true, tags: true, createdAt: true },
    });
    return { source, patterns };
  }

  async generateProblemDna(userId: string, input: AiProblemDnaDto) {
    if (!isResearchSourceId(input.sourceId)) {
      throw new BadRequestException("sourceId must be a valid UUID.");
    }
    if (input.patternId && !isProblemDnaId(input.patternId)) {
      throw new BadRequestException("patternId must be a valid UUID.");
    }
    if (input.focus) {
      input.focus = validateAiUserPrompt(input.focus.trim());
    }

    const source = await this.database.client.researchSource.findFirst({
      where: { id: input.sourceId, userId },
      select: {
        id: true,
        title: true,
        sourceType: true,
        canonicalUrl: true,
        publisher: true,
        extractionStatus: true,
        extractionSummary: true,
        extractedTopics: true,
        contentText: true,
      },
    });
    if (!source) throw new BadRequestException("Research source was not found.");
    if (source.extractionStatus !== "COMPLETED") {
      throw new BadRequestException("Complete Day 39 research extraction before generating Problem DNA.");
    }

    const patterns = await this.database.client.researchPattern.findMany({
      where: {
        userId,
        sourceId: source.id,
        ...(input.patternId ? { id: input.patternId } : {}),
      },
      orderBy: [{ topic: "asc" }, { title: "asc" }],
      take: input.patternId ? 1 : 5,
      select: {
        id: true,
        title: true,
        topic: true,
        patternType: true,
        summary: true,
        evidence: true,
        tags: true,
      },
    });
    if (patterns.length === 0) {
      throw new BadRequestException("No extracted research patterns were found for this source and user.");
    }

    const runtime = this.provider.getRuntimeMetadata();
    if (!runtime.configured) {
      throw new ServiceUnavailableException(
        "AI provider is not configured. Configure AI environment variables before generating Problem DNA.",
      );
    }
    const prompts = buildAiProblemDnaPrompts({
      source,
      patterns,
      focus: input.focus,
      difficultyClass: input.difficultyClass,
    });
    const safeUserPrompt = validateAiUserPrompt(prompts.userPrompt);
    const fallbackModel = process.env.AI_FALLBACK_MODEL?.trim() || undefined;
    const completion = await this.provider.complete(
      prompts.systemPrompt,
      safeUserPrompt,
      Math.min(prompts.maxOutputTokens, runtime.maxOutputTokens),
      fallbackModel,
    );
    const safeOutput = validateAiOutput(completion.output);
    const dna = parseAiProblemDna(safeOutput);
    const selectedPatternId = input.patternId ?? (patterns.length === 1 ? (patterns[0]?.id ?? null) : null);

    return this.database.client.problemDNA.create({
      data: {
        userId,
        sourceId: source.id,
        patternId: selectedPatternId,
        title: dna.title,
        algorithm: dna.algorithm,
        dataStructures: dna.dataStructures,
        inputSpec: dna.inputSpec,
        outputSpec: dna.outputSpec,
        constraints: dna.constraints,
        objective: dna.objective,
        simulationModel: dna.simulationModel,
        interviewAngle: dna.interviewAngle,
        difficultyClass: dna.difficultyClass,
        status: "DRAFT",
        provider: completion.provider,
        model: completion.model,
        promptVersion: prompts.promptVersion || AI_PROBLEM_DNA_PROMPT_VERSION,
        promptTokens: completion.usage?.promptTokens ?? null,
        completionTokens: completion.usage?.completionTokens ?? null,
        totalTokens: completion.usage?.totalTokens ?? null,
      },
      select: {
        id: true,
        sourceId: true,
        patternId: true,
        title: true,
        algorithm: true,
        dataStructures: true,
        inputSpec: true,
        outputSpec: true,
        constraints: true,
        objective: true,
        simulationModel: true,
        interviewAngle: true,
        difficultyClass: true,
        status: true,
        provider: true,
        model: true,
        promptVersion: true,
        promptTokens: true,
        completionTokens: true,
        totalTokens: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async listProblemDna(userId: string, rawSourceId?: string) {
    const sourceId = rawSourceId?.trim();
    if (sourceId && !isResearchSourceId(sourceId)) {
      throw new BadRequestException("sourceId must be a valid UUID.");
    }
    const dnas = await this.database.client.problemDNA.findMany({
      where: { userId, ...(sourceId ? { sourceId } : {}) },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        sourceId: true,
        patternId: true,
        title: true,
        algorithm: true,
        dataStructures: true,
        inputSpec: true,
        outputSpec: true,
        constraints: true,
        objective: true,
        simulationModel: true,
        interviewAngle: true,
        difficultyClass: true,
        status: true,
        provider: true,
        model: true,
        promptVersion: true,
        promptTokens: true,
        completionTokens: true,
        totalTokens: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return { dnas };
  }

  async getProblemDna(userId: string, dnaId: string) {
    if (!isProblemDnaId(dnaId)) {
      throw new BadRequestException("dnaId must be a valid UUID.");
    }
    const dna = await this.database.client.problemDNA.findFirst({
      where: { id: dnaId, userId },
      select: {
        id: true,
        sourceId: true,
        patternId: true,
        title: true,
        algorithm: true,
        dataStructures: true,
        inputSpec: true,
        outputSpec: true,
        constraints: true,
        objective: true,
        simulationModel: true,
        interviewAngle: true,
        difficultyClass: true,
        status: true,
        provider: true,
        model: true,
        promptVersion: true,
        promptTokens: true,
        completionTokens: true,
        totalTokens: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!dna) throw new BadRequestException("Problem DNA record was not found.");
    return dna;
  }

  async generateProblemVariant(userId: string, dnaId: string, input: AiProblemVariantDto) {
    if (!isProblemDnaId(dnaId)) {
      throw new BadRequestException("dnaId must be a valid UUID.");
    }
    if (!isProblemVariantType(input.variantType)) {
      throw new BadRequestException("variantType must be DOMAIN, CONSTRAINT, OBJECTIVE, DATA_MODEL, SIMULATION, or INTERVIEW.");
    }
    if (input.focus) {
      input.focus = validateAiUserPrompt(input.focus.trim());
    }

    const dna = await this.database.client.problemDNA.findFirst({
      where: { id: dnaId, userId },
      select: {
        id: true,
        title: true,
        algorithm: true,
        dataStructures: true,
        inputSpec: true,
        outputSpec: true,
        constraints: true,
        objective: true,
        simulationModel: true,
        interviewAngle: true,
        difficultyClass: true,
      },
    });
    if (!dna) throw new BadRequestException("Problem DNA record was not found.");

    const runtime = this.provider.getRuntimeMetadata();
    if (!runtime.configured) {
      throw new ServiceUnavailableException(
        "AI provider is not configured. Configure AI environment variables before generating a Problem Variant.",
      );
    }
    const prompts = buildAiProblemVariantPrompts({
      dna,
      variantType: input.variantType,
      focus: input.focus,
      difficultyClass: input.difficultyClass,
    });
    const safeUserPrompt = validateAiUserPrompt(prompts.userPrompt);
    const fallbackModel = process.env.AI_FALLBACK_MODEL?.trim() || undefined;
    const completion = await this.provider.complete(
      prompts.systemPrompt,
      safeUserPrompt,
      Math.min(prompts.maxOutputTokens, runtime.maxOutputTokens),
      fallbackModel,
    );
    const safeOutput = validateAiOutput(completion.output);
    const variant = parseAiProblemVariant(safeOutput);

    return this.database.client.problemVariant.create({
      data: {
        userId,
        dnaId: dna.id,
        variantType: input.variantType,
        transformationSummary: variant.transformationSummary,
        title: variant.title,
        algorithm: variant.algorithm,
        dataStructures: variant.dataStructures,
        inputSpec: variant.inputSpec,
        outputSpec: variant.outputSpec,
        constraints: variant.constraints,
        objective: variant.objective,
        simulationModel: variant.simulationModel,
        interviewAngle: variant.interviewAngle,
        difficultyClass: variant.difficultyClass,
        status: "DRAFT",
        provider: completion.provider,
        model: completion.model,
        promptVersion: prompts.promptVersion || AI_PROBLEM_VARIANT_PROMPT_VERSION,
        promptTokens: completion.usage?.promptTokens ?? null,
        completionTokens: completion.usage?.completionTokens ?? null,
        totalTokens: completion.usage?.totalTokens ?? null,
      },
      select: {
        id: true,
        userId: false,
        dnaId: true,
        variantType: true,
        transformationSummary: true,
        title: true,
        algorithm: true,
        dataStructures: true,
        inputSpec: true,
        outputSpec: true,
        constraints: true,
        objective: true,
        simulationModel: true,
        interviewAngle: true,
        difficultyClass: true,
        status: true,
        provider: true,
        model: true,
        promptVersion: true,
        promptTokens: true,
        completionTokens: true,
        totalTokens: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async listProblemVariants(userId: string, dnaId: string) {
    if (!isProblemDnaId(dnaId)) {
      throw new BadRequestException("dnaId must be a valid UUID.");
    }
    const dna = await this.database.client.problemDNA.findFirst({
      where: { id: dnaId, userId },
      select: { id: true },
    });
    if (!dna) throw new BadRequestException("Problem DNA record was not found.");
    const variants = await this.database.client.problemVariant.findMany({
      where: { userId, dnaId },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        dnaId: true,
        variantType: true,
        transformationSummary: true,
        title: true,
        algorithm: true,
        dataStructures: true,
        inputSpec: true,
        outputSpec: true,
        constraints: true,
        objective: true,
        simulationModel: true,
        interviewAngle: true,
        difficultyClass: true,
        status: true,
        provider: true,
        model: true,
        promptVersion: true,
        promptTokens: true,
        completionTokens: true,
        totalTokens: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return { variants };
  }

  async getProblemVariant(userId: string, variantId: string) {
    if (!isProblemDnaId(variantId)) {
      throw new BadRequestException("variantId must be a valid UUID.");
    }
    const variant = await this.database.client.problemVariant.findFirst({
      where: { id: variantId, userId },
      select: {
        id: true,
        dnaId: true,
        variantType: true,
        transformationSummary: true,
        title: true,
        algorithm: true,
        dataStructures: true,
        inputSpec: true,
        outputSpec: true,
        constraints: true,
        objective: true,
        simulationModel: true,
        interviewAngle: true,
        difficultyClass: true,
        status: true,
        provider: true,
        model: true,
        promptVersion: true,
        promptTokens: true,
        completionTokens: true,
        totalTokens: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!variant) throw new BadRequestException("Problem Variant record was not found.");
    return variant;
  }

  private assertProblemReviewer(reviewerId: string, authorId?: string) {
    const allowSelfReviewInDevelopment = process.env.NODE_ENV !== "production" && process.env.AI_ALLOW_SELF_REVIEW === "true";
    const allowlistedReviewerIds = parseReviewerIds(process.env.AI_PROBLEM_REVIEWER_USER_IDS);
    if (!isAuthorizedProblemReviewer({ reviewerId, authorId, allowlistedReviewerIds, allowSelfReviewInDevelopment })) {
      throw new ForbiddenException("A configured human reviewer is required. Authors cannot review or publish their own variants.");
    }
  }

  async submitProblemVariantForReview(userId: string, variantId: string, input: AiProblemReviewSubmitDto) {
    if (!isProblemDnaId(variantId)) throw new BadRequestException("variantId must be a valid UUID.");
    const candidate = await this.database.client.problemVariant.findFirst({
      where: { id: variantId, userId },
      include: {
        testSuites: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: { validationRuns: { orderBy: { createdAt: "desc" }, take: 1 } },
        },
        similarityAssessments: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    });
    if (!candidate) throw new BadRequestException("Problem Variant record was not found in your workspace.");
    const latestValidation = candidate.testSuites[0]?.validationRuns[0] ?? null;
    const latestSimilarity = candidate.similarityAssessments[0] ?? null;
    const blocker = getReviewSubmissionBlocker({
      variantStatus: candidate.status,
      reviewStatus: candidate.reviewStatus,
      validationStatus: latestValidation?.status ?? null,
      similarityStatus: latestSimilarity?.status ?? null,
      independentComparisonCount: latestSimilarity?.comparisonCount ?? 0,
    });
    if (blocker) throw new BadRequestException(blocker);

    return this.database.client.$transaction(async (tx) => {
      const variant = await tx.problemVariant.update({
        where: { id: candidate.id },
        data: { reviewStatus: "PENDING_REVIEW", submittedAt: new Date() },
      });
      const event = await tx.problemVariantReview.create({
        data: {
          variantId: candidate.id,
          actorId: userId,
          action: "SUBMITTED",
          comment: input.comment?.trim() || null,
          metadataJson: JSON.stringify({ reviewVersion: AI_PROBLEM_REVIEW_VERSION }),
        },
      });
      return { variant, event };
    });
  }

  async listProblemVariantReviewQueue(reviewerId: string) {
    this.assertProblemReviewer(reviewerId);
    const allowSelfReviewInDevelopment = process.env.NODE_ENV !== "production" && process.env.AI_ALLOW_SELF_REVIEW === "true";
    const items = await this.database.client.problemVariant.findMany({
      where: {
        reviewStatus: { in: ["PENDING_REVIEW", "APPROVED"] },
        ...(allowSelfReviewInDevelopment ? {} : { userId: { not: reviewerId } }),
      },
      orderBy: [{ submittedAt: "asc" }, { createdAt: "asc" }],
      take: 50,
      include: {
        dna: { select: { title: true, sourceId: true, patternId: true } },
        testSuites: {
          orderBy: { createdAt: "desc" }, take: 1,
          include: { testCases: { orderBy: { ordinal: "asc" } }, validationRuns: { orderBy: { createdAt: "desc" }, take: 1 } },
        },
        similarityAssessments: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    });
    return { items };
  }

  async getProblemVariantReview(userId: string, variantId: string) {
    if (!isProblemDnaId(variantId)) throw new BadRequestException("variantId must be a valid UUID.");
    const variant = await this.database.client.problemVariant.findFirst({
      where: { id: variantId },
      include: {
        dna: { select: { title: true, sourceId: true, patternId: true } },
        testSuites: {
          orderBy: { createdAt: "desc" }, take: 1,
          include: { testCases: { orderBy: { ordinal: "asc" } }, validationRuns: { orderBy: { createdAt: "desc" }, take: 1 } },
        },
        similarityAssessments: { orderBy: { createdAt: "desc" }, take: 1, include: { comparisons: { orderBy: { createdAt: "asc" } } } },
        reviewEvents: { orderBy: { createdAt: "desc" }, take: 30, include: { actor: { select: { id: true } } } },
      },
    });
    if (!variant) throw new BadRequestException("Problem Variant record was not found.");
    if (variant.userId !== userId) this.assertProblemReviewer(userId, variant.userId);
    return { variant };
  }

  async decideProblemVariantReview(userId: string, variantId: string, input: AiProblemReviewDecisionDto) {
    if (!isProblemDnaId(variantId)) throw new BadRequestException("variantId must be a valid UUID.");
    const candidate = await this.database.client.problemVariant.findFirst({
      where: { id: variantId },
      select: { id: true, userId: true, reviewStatus: true },
    });
    if (!candidate) throw new BadRequestException("Problem Variant record was not found.");
    this.assertProblemReviewer(userId, candidate.userId);
    let nextStatus: "APPROVED" | "REJECTED";
    try {
      nextStatus = getDecisionTransition(candidate.reviewStatus, input.decision);
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : "Invalid review transition.");
    }
    const comment = input.comment.trim();
    if (comment.length < 10 || comment.length > 2000) throw new BadRequestException("Reviewer comment must contain 10 to 2000 characters.");
    return this.database.client.$transaction(async (tx) => {
      const variant = await tx.problemVariant.update({
        where: { id: candidate.id },
        data: { reviewStatus: nextStatus, reviewedAt: new Date() },
      });
      const event = await tx.problemVariantReview.create({
        data: {
          variantId: candidate.id,
          actorId: userId,
          action: nextStatus,
          comment,
          metadataJson: JSON.stringify({ reviewVersion: AI_PROBLEM_REVIEW_VERSION, decision: input.decision }),
        },
      });
      return { variant, event };
    });
  }

  async publishProblemVariant(userId: string, variantId: string, input: AiProblemPublishDto) {
    if (!isProblemDnaId(variantId)) throw new BadRequestException("variantId must be a valid UUID.");
    const candidate = await this.database.client.problemVariant.findFirst({
      where: { id: variantId },
      include: {
        testSuites: {
          orderBy: { createdAt: "desc" }, take: 1,
          include: { validationRuns: { orderBy: { createdAt: "desc" }, take: 1 } },
        },
        similarityAssessments: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    });
    if (!candidate) throw new BadRequestException("Problem Variant record was not found.");
    this.assertProblemReviewer(userId, candidate.userId);
    const latestValidation = candidate.testSuites[0]?.validationRuns[0] ?? null;
    const latestSimilarity = candidate.similarityAssessments[0] ?? null;
    const blocker = getPublishBlocker({
      reviewStatus: candidate.reviewStatus,
      confirmation: input.confirmation,
      validationStatus: latestValidation?.status ?? null,
      similarityStatus: latestSimilarity?.status ?? null,
    });
    if (blocker) throw new BadRequestException(blocker);

    return this.database.client.$transaction(async (tx) => {
      const variant = await tx.problemVariant.update({
        where: { id: candidate.id },
        data: { status: "PUBLISHED", reviewStatus: "PUBLISHED", publishedAt: new Date() },
        select: {
          id: true, title: true, variantType: true, algorithm: true, dataStructures: true,
          inputSpec: true, outputSpec: true, constraints: true, objective: true,
          simulationModel: true, interviewAngle: true, difficultyClass: true,
          status: true, reviewStatus: true, publishedAt: true,
        },
      });
      const event = await tx.problemVariantReview.create({
        data: {
          variantId: candidate.id,
          actorId: userId,
          action: "PUBLISHED",
          comment: "Final publish confirmation recorded.",
          metadataJson: JSON.stringify({ reviewVersion: AI_PROBLEM_REVIEW_VERSION, confirmation: input.confirmation }),
        },
      });
      return { variant, event };
    });
  }

  async getPublishedProblemVariant(variantId: string) {
    if (!isProblemDnaId(variantId)) throw new BadRequestException("variantId must be a valid UUID.");
    const variant = await this.database.client.problemVariant.findFirst({
      where: { id: variantId, status: "PUBLISHED", reviewStatus: "PUBLISHED" },
      select: {
        id: true, title: true, variantType: true, transformationSummary: true,
        algorithm: true, dataStructures: true, inputSpec: true, outputSpec: true,
        constraints: true, objective: true, simulationModel: true, interviewAngle: true,
        difficultyClass: true, status: true, publishedAt: true,
      },
    });
    if (!variant) throw new BadRequestException("Published Problem Variant was not found.");
    return { variant };
  }

  async assessProblemVariantSimilarity(userId: string, variantId: string) {
    if (!isProblemDnaId(variantId)) throw new BadRequestException("variantId must be a valid UUID.");
    const candidate = await this.database.client.problemVariant.findFirst({
      where: { id: variantId, userId },
      include: {
        dna: { select: {
          id: true, title: true, algorithm: true, dataStructures: true, inputSpec: true,
          outputSpec: true, constraints: true, objective: true, simulationModel: true,
          interviewAngle: true, sourceId: true, patternId: true, promptVersion: true,
        } },
      },
    });
    if (!candidate) throw new BadRequestException("Problem Variant record was not found.");

    const [dnaReferences, variantReferences] = await Promise.all([
      this.database.client.problemDNA.findMany({
        where: { userId, id: { not: candidate.dnaId } },
        orderBy: { createdAt: "desc" },
        take: AI_PROBLEM_SIMILARITY_THRESHOLDS.corpusPerType,
        select: {
          id: true, title: true, algorithm: true, dataStructures: true, inputSpec: true,
          outputSpec: true, constraints: true, objective: true, simulationModel: true, interviewAngle: true,
        },
      }),
      this.database.client.problemVariant.findMany({
        where: { userId, id: { not: candidate.id } },
        orderBy: { createdAt: "desc" },
        take: AI_PROBLEM_SIMILARITY_THRESHOLDS.corpusPerType,
        select: {
          id: true, variantType: true, transformationSummary: true, title: true, algorithm: true,
          dataStructures: true, inputSpec: true, outputSpec: true, constraints: true, objective: true,
          simulationModel: true, interviewAngle: true, difficultyClass: true,
        },
      }),
    ]);

    const candidateDocument = {
      id: candidate.id, entityType: "VARIANT" as const, title: candidate.title,
      algorithm: candidate.algorithm, dataStructures: candidate.dataStructures,
      inputSpec: candidate.inputSpec, outputSpec: candidate.outputSpec, constraints: candidate.constraints,
      objective: candidate.objective, simulationModel: candidate.simulationModel,
      interviewAngle: candidate.interviewAngle, transformationSummary: candidate.transformationSummary,
      variantType: candidate.variantType, difficultyClass: candidate.difficultyClass,
    };
    const parentDocument = {
      id: candidate.dna.id, entityType: "PARENT_DNA" as const, title: candidate.dna.title,
      algorithm: candidate.dna.algorithm, dataStructures: candidate.dna.dataStructures,
      inputSpec: candidate.dna.inputSpec, outputSpec: candidate.dna.outputSpec,
      constraints: candidate.dna.constraints, objective: candidate.dna.objective,
      simulationModel: candidate.dna.simulationModel, interviewAngle: candidate.dna.interviewAngle,
    };
    const peerDocuments = [
      ...dnaReferences.map((reference) => ({
        id: reference.id, entityType: "DNA" as const, title: reference.title,
        algorithm: reference.algorithm, dataStructures: reference.dataStructures,
        inputSpec: reference.inputSpec, outputSpec: reference.outputSpec, constraints: reference.constraints,
        objective: reference.objective, simulationModel: reference.simulationModel, interviewAngle: reference.interviewAngle,
      })),
      ...variantReferences.map((reference) => ({
        id: reference.id, entityType: "VARIANT" as const, title: reference.title,
        algorithm: reference.algorithm, dataStructures: reference.dataStructures,
        inputSpec: reference.inputSpec, outputSpec: reference.outputSpec, constraints: reference.constraints,
        objective: reference.objective, simulationModel: reference.simulationModel, interviewAngle: reference.interviewAngle,
        transformationSummary: reference.transformationSummary, variantType: reference.variantType,
        difficultyClass: reference.difficultyClass,
      })),
    ];
    const assessment = assessProblemVariantNovelty(candidateDocument, parentDocument, peerDocuments);
    const provenance = {
      algorithmVersion: AI_PROBLEM_SIMILARITY_VERSION,
      candidateVariantId: candidate.id,
      parentDnaId: candidate.dna.id,
      sourceId: candidate.dna.sourceId,
      patternId: candidate.dna.patternId,
      variantType: candidate.variantType,
      parentPromptVersion: candidate.dna.promptVersion,
      variantPromptVersion: candidate.promptVersion,
      corpusScope: "CURRENT_USER_WORKSPACE_ONLY",
      excludedParentFromIndependentCorpus: true,
      corpusDnaCount: dnaReferences.length,
      corpusVariantCount: variantReferences.length,
      scoringWeights: { text: 0.35, semanticProxy: 0.4, structural: 0.25 },
      thresholds: AI_PROBLEM_SIMILARITY_THRESHOLDS,
    };
    const persistedComparisons = [
      assessment.parentComparison,
      ...assessment.peerComparisons.slice(0, AI_PROBLEM_SIMILARITY_THRESHOLDS.persistedPeerComparisons),
    ];
    const created = await this.database.client.$transaction(async (tx) => tx.problemSimilarityAssessment.create({
      data: {
        userId,
        variantId: candidate.id,
        status: assessment.status,
        textSimilarity: assessment.textSimilarity,
        semanticSimilarity: assessment.semanticSimilarity,
        structuralSimilarity: assessment.structuralSimilarity,
        maxSimilarity: assessment.maxSimilarity,
        parentTextSimilarity: assessment.parentComparison.textSimilarity,
        parentSemanticSimilarity: assessment.parentComparison.semanticSimilarity,
        parentStructuralSimilarity: assessment.parentComparison.structuralSimilarity,
        noveltyScore: assessment.noveltyScore,
        comparisonCount: assessment.comparisonCount,
        corpusDnaCount: dnaReferences.length,
        corpusVariantCount: variantReferences.length,
        superficialRewrite: assessment.superficialRewrite,
        summary: assessment.summary,
        provenanceJson: JSON.stringify(provenance),
        algorithmVersion: assessment.algorithmVersion,
        comparisons: {
          create: persistedComparisons.map((item) => ({
            referenceType: item.referenceType,
            referenceEntityId: item.referenceEntityId,
            isParent: item.isParent,
            textSimilarity: item.textSimilarity,
            semanticSimilarity: item.semanticSimilarity,
            structuralSimilarity: item.structuralSimilarity,
            compositeSimilarity: item.compositeSimilarity,
            matchedSignals: item.matchedSignals,
            summary: item.summary,
          })),
        },
      },
      include: { comparisons: { orderBy: { createdAt: "asc" } } },
    }));
    return {
      assessment: created,
      summary: {
        status: assessment.status,
        superficialRewrite: assessment.superficialRewrite,
        comparisonCount: assessment.comparisonCount,
        maxSimilarity: assessment.maxSimilarity,
        noveltyScore: assessment.noveltyScore,
        summary: assessment.summary,
        note: "Similarity is a deterministic review signal. It is not proof of global originality and never publishes a draft automatically.",
      },
      variantStatus: "DRAFT",
    };
  }

  async listProblemVariantSimilarityAssessments(userId: string, variantId: string) {
    if (!isProblemDnaId(variantId)) throw new BadRequestException("variantId must be a valid UUID.");
    const variant = await this.database.client.problemVariant.findFirst({
      where: { id: variantId, userId },
      select: { id: true },
    });
    if (!variant) throw new BadRequestException("Problem Variant record was not found.");
    const assessments = await this.database.client.problemSimilarityAssessment.findMany({
      where: { userId, variantId },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { comparisons: { orderBy: { createdAt: "asc" } } },
    });
    return { assessments };
  }
  async validateProblemTestSuite(userId: string, suiteId: string) {
    if (!isProblemDnaId(suiteId)) throw new BadRequestException("suiteId must be a valid UUID.");
    const suite = await this.database.client.problemTestSuite.findFirst({
      where: { id: suiteId, userId },
      include: {
        variant: { select: { algorithm: true, inputSpec: true, outputSpec: true, constraints: true } },
        testCases: { orderBy: { ordinal: "asc" } },
      },
    });
    if (!suite) throw new BadRequestException("Problem Test Suite record was not found.");

    const validation = validateAiProblemTestSuite({
      algorithm: suite.variant.algorithm,
      inputSpec: suite.variant.inputSpec,
      outputSpec: suite.variant.outputSpec,
      constraints: suite.variant.constraints,
      testCases: suite.testCases.map((testCase) => ({
        id: testCase.id,
        category: testCase.category,
        title: testCase.title,
        inputDataJson: testCase.inputDataJson,
        expectedOutputJson: testCase.expectedOutputJson,
        oracleType: testCase.oracleType,
        property: testCase.property,
        assertions: testCase.assertions,
      })),
    });
    const suiteExecutionStatus = validation.status === "PASSED" ? "VALIDATED"
      : validation.status === "BLOCKED" ? "BLOCKED"
      : validation.status === "UNSUPPORTED" ? "UNSUPPORTED"
      : validation.status === "PARTIAL" ? "PARTIAL" : "FAILED";
    const summary = {
      strategy: AI_PROBLEM_TEST_VALIDATION_STRATEGY,
      status: validation.status,
      totalCases: validation.totalCases,
      passedCases: validation.passedCases,
      failedCases: validation.failedCases,
      invalidCases: validation.invalidCases,
      unsupportedCases: validation.unsupportedCases,
      contradictionCount: validation.contradictionCount,
      contradictionIssues: validation.contradictionIssues,
      summary: validation.summary,
    };

    const run = await this.database.client.$transaction(async (tx) => {
      const createdRun = await tx.problemTestValidationRun.create({
        data: {
          suiteId: suite.id,
          userId,
          strategy: validation.strategy,
          status: validation.status,
          totalCases: validation.totalCases,
          passedCases: validation.passedCases,
          failedCases: validation.failedCases,
          invalidCases: validation.invalidCases,
          unsupportedCases: validation.unsupportedCases,
          contradictionCount: validation.contradictionCount,
          summaryJson: JSON.stringify(summary),
          results: {
            create: validation.caseResults.map((item) => ({
              testCaseId: item.testCaseId,
              status: item.status,
              expectedOutputJson: item.expectedOutputJson,
              actualOutputJson: item.actualOutputJson,
              details: item.details,
              checkedAssertions: item.checkedAssertions,
            })),
          },
        },
        include: { results: { orderBy: { createdAt: "asc" } } },
      });
      for (const item of validation.caseResults) {
        await tx.aiGeneratedProblemTestCase.updateMany({
          where: { id: item.testCaseId, suiteId: suite.id },
          data: { status: item.status },
        });
      }
      await tx.problemTestSuite.update({
        where: { id: suite.id },
        data: { executionStatus: suiteExecutionStatus },
      });
      return createdRun;
    });
    return { run, summary, suiteStatus: "DRAFT", executionStatus: suiteExecutionStatus };
  }

  async listProblemTestValidationRuns(userId: string, suiteId: string) {
    if (!isProblemDnaId(suiteId)) throw new BadRequestException("suiteId must be a valid UUID.");
    const suite = await this.database.client.problemTestSuite.findFirst({
      where: { id: suiteId, userId },
      select: { id: true },
    });
    if (!suite) throw new BadRequestException("Problem Test Suite record was not found.");
    const runs = await this.database.client.problemTestValidationRun.findMany({
      where: { suiteId, userId },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { results: { orderBy: { createdAt: "asc" } } },
    });
    return { runs };
  }
  async generateProblemTests(userId: string, variantId: string, input: AiProblemTestGenerationDto) {
    if (!isProblemDnaId(variantId)) {
      throw new BadRequestException("variantId must be a valid UUID.");
    }
    if (input.focus) input.focus = validateAiUserPrompt(input.focus.trim());
    const categories = input.categories ?? [...AI_PROBLEM_TEST_CATEGORIES];
    const casesPerCategory = input.casesPerCategory ?? 2;
    if (!categories.length || categories.some((category) => !isProblemTestCategory(category)) || new Set(categories).size !== categories.length) {
      throw new BadRequestException("Choose one or more unique supported test categories.");
    }
    if (!Number.isInteger(casesPerCategory) || casesPerCategory < 1 || casesPerCategory > 4) {
      throw new BadRequestException("casesPerCategory must be an integer from 1 through 4.");
    }

    const variant = await this.database.client.problemVariant.findFirst({
      where: { id: variantId, userId },
      select: {
        id: true,
        dnaId: true,
        title: true,
        algorithm: true,
        dataStructures: true,
        inputSpec: true,
        outputSpec: true,
        constraints: true,
        objective: true,
        simulationModel: true,
        interviewAngle: true,
        difficultyClass: true,
      },
    });
    if (!variant) throw new BadRequestException("Problem Variant record was not found.");

    const runtime = this.provider.getRuntimeMetadata();
    if (!runtime.configured) {
      throw new ServiceUnavailableException("AI provider is not configured. Configure AI environment variables before generating test cases.");
    }
    const prompts = buildAiProblemTestPrompts({ variant, categories, casesPerCategory, focus: input.focus });
    const safeUserPrompt = validateAiUserPrompt(prompts.userPrompt);
    const fallbackModel = process.env.AI_FALLBACK_MODEL?.trim() || undefined;
    const completion = await this.provider.complete(
      prompts.systemPrompt,
      safeUserPrompt,
      Math.min(prompts.maxOutputTokens, runtime.maxOutputTokens),
      fallbackModel,
    );
    const safeOutput = validateAiOutput(completion.output);
    const generatedCases = parseAiProblemTests(safeOutput, categories, casesPerCategory);

    return this.database.client.problemTestSuite.create({
      data: {
        userId,
        dnaId: variant.dnaId,
        variantId: variant.id,
        categories,
        caseCount: generatedCases.length,
        status: "DRAFT",
        executionStatus: "NOT_RUN",
        provider: completion.provider,
        model: completion.model,
        promptVersion: prompts.promptVersion || AI_PROBLEM_TEST_PROMPT_VERSION,
        promptTokens: completion.usage?.promptTokens ?? null,
        completionTokens: completion.usage?.completionTokens ?? null,
        totalTokens: completion.usage?.totalTokens ?? null,
        testCases: {
          create: generatedCases.map((testCase, index) => ({
            ordinal: index + 1,
            category: testCase.category,
            title: testCase.title,
            purpose: testCase.purpose,
            inputDataJson: JSON.stringify(testCase.inputData),
            expectedOutputJson: JSON.stringify(testCase.expectedOutput),
            oracleType: testCase.oracleType,
            property: testCase.property,
            assertions: testCase.assertions,
            tags: testCase.tags,
            status: "UNVERIFIED",
          })),
        },
      },
      include: { testCases: { orderBy: { ordinal: "asc" } } },
    });
  }

  async listProblemTestSuites(userId: string, variantId: string) {
    if (!isProblemDnaId(variantId)) throw new BadRequestException("variantId must be a valid UUID.");
    const variant = await this.database.client.problemVariant.findFirst({
      where: { id: variantId, userId },
      select: { id: true },
    });
    if (!variant) throw new BadRequestException("Problem Variant record was not found.");
    const suites = await this.database.client.problemTestSuite.findMany({
      where: { userId, variantId },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { testCases: { orderBy: { ordinal: "asc" } } },
    });
    return { suites };
  }

  async getProblemTestSuite(userId: string, suiteId: string) {
    if (!isProblemDnaId(suiteId)) throw new BadRequestException("suiteId must be a valid UUID.");
    const suite = await this.database.client.problemTestSuite.findFirst({
      where: { id: suiteId, userId },
      include: { testCases: { orderBy: { ordinal: "asc" } } },
    });
    if (!suite) throw new BadRequestException("Problem Test Suite record was not found.");
    return suite;
  }

  async generate(input: AiGenerateDto) {
    const userPrompt = validateAiUserPrompt(input.prompt);
    const runtime = this.provider.getRuntimeMetadata();
    if (!runtime.configured) {
      throw new ServiceUnavailableException(
        "AI provider is not configured. Configure the AI environment variables before generating content.",
      );
    }

    const promptKey = input.promptKey?.trim() || DEFAULT_PROMPT_KEY;
    const prompt = await this.database.client.aiPromptTemplate.findFirst({
      where: { key: promptKey, enabled: true },
      orderBy: { version: "desc" },
      select: { key: true, version: true, name: true, systemPrompt: true },
    });
    if (!prompt) {
      throw new NotFoundException("No active prompt template was found for this promptKey.");
    }

    await this.upsertModelMetadata(runtime.provider, runtime.model, runtime.baseUrl);

    const completion = await this.provider.complete(
      prompt.systemPrompt,
      userPrompt,
      input.maxOutputTokens ?? runtime.maxOutputTokens,
    );

    return {
      output: completion.output,
      provider: completion.provider,
      model: completion.model,
      prompt: { key: prompt.key, version: prompt.version, name: prompt.name },
      usage: completion.usage,
    };
  }

  async submitJob(userId: string, input: AiGenerateDto, rawIdempotencyKey?: string) {
    const userPrompt = validateAiUserPrompt(input.prompt);
    const runtime = this.provider.getRuntimeMetadata();
    if (!runtime.configured) {
      throw new ServiceUnavailableException(
        "AI provider is not configured. Configure the AI environment variables before submitting a job.",
      );
    }

    const promptKey = input.promptKey?.trim() || DEFAULT_PROMPT_KEY;
    const maxOutputTokens = input.maxOutputTokens ?? runtime.maxOutputTokens;
    const idempotencyKey = normalizeIdempotencyKey(rawIdempotencyKey);
    const requestHash = createAiRequestHash({
      prompt: userPrompt,
      promptKey,
      maxOutputTokens,
    });

    const existing = await this.database.client.aiJob.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey } },
    });
    if (existing) {
      if (existing.requestHash !== requestHash) {
        throw new ConflictException(
          "This Idempotency-Key was already used with a different AI request.",
        );
      }
      return this.toPublicJob(existing);
    }

    const dailyLimit = readBoundedPositiveInt(
      process.env.AI_DAILY_JOB_LIMIT,
      AI_JOB_DEFAULT_DAILY_LIMIT,
      1,
      10_000,
    );
    const windowStart = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const usedInWindow = await this.database.client.aiJob.count({
      where: { userId, createdAt: { gte: windowStart } },
    });
    if (usedInWindow >= dailyLimit) {
      throw new HttpException(`AI daily job limit reached (${dailyLimit} jobs per rolling 24-hour window).`, HttpStatus.TOO_MANY_REQUESTS);
    }

    const prompt = await this.database.client.aiPromptTemplate.findFirst({
      where: { key: promptKey, enabled: true },
      orderBy: { version: "desc" },
      select: { key: true, version: true, name: true, systemPrompt: true },
    });
    if (!prompt) {
      throw new NotFoundException("No active prompt template was found for this promptKey.");
    }

    const maxAttempts = readBoundedPositiveInt(
      process.env.AI_MAX_JOB_ATTEMPTS,
      AI_JOB_DEFAULT_MAX_ATTEMPTS,
      1,
      5,
    );
    const configuredFallback = process.env.AI_FALLBACK_MODEL?.trim() || null;
    const fallbackModel = configuredFallback && configuredFallback !== runtime.model
      ? configuredFallback
      : null;

    await this.upsertModelMetadata(runtime.provider, runtime.model, runtime.baseUrl);

    const job = await this.database.client.aiJob.create({
      data: {
        userId,
        promptKey: prompt.key,
        promptVersion: prompt.version,
        systemPromptSnapshot: prompt.systemPrompt,
        userPrompt,
        maxOutputTokens,
        status: "QUEUED",
        provider: runtime.provider,
        model: runtime.model,
        fallbackModel,
        idempotencyKey,
        requestHash,
        maxAttempts,
      },
    });

    try {
      await this.aiJobQueue.enqueue(job.id, maxAttempts);
    } catch {
      await this.database.client.aiJob.update({
        where: { id: job.id },
        data: {
          status: "FAILED",
          errorCode: "QUEUE_UNAVAILABLE",
          errorMessage: "AI job queue is temporarily unavailable.",
          completedAt: new Date(),
        },
      });
      throw new ServiceUnavailableException("AI job queue is temporarily unavailable.");
    }

    return {
      ...this.toPublicJob(job),
      usageLimit: {
        limit: dailyLimit,
        used: usedInWindow + 1,
        remaining: Math.max(0, dailyLimit - usedInWindow - 1),
        window: "rolling-24-hours",
      },
    };
  }

  async getJob(userId: string, id: string) {
    const job = await this.database.client.aiJob.findFirst({
      where: { id, userId },
    });
    if (!job) throw new NotFoundException("AI job was not found.");
    return this.toPublicJob(job);
  }

  private async upsertModelMetadata(provider: string, model: string, baseUrl: string) {
    await this.database.client.aiModelMetadata.upsert({
      where: { key: "default" },
      update: { provider, modelId: model, displayName: model, baseUrl, enabled: true },
      create: { key: "default", provider, modelId: model, displayName: model, baseUrl, enabled: true },
    });
  }

  private toPublicJob(job: any) {
    const completed = job.status === "COMPLETED";
    const failed = job.status === "FAILED";
    return {
      id: job.id,
      idempotencyKey: job.idempotencyKey,
      status: job.status,
      provider: job.provider,
      model: job.model,
      fallbackUsed: job.fallbackUsed,
      attempts: job.attempts,
      maxAttempts: job.maxAttempts,
      output: completed ? job.output : null,
      error: failed ? { code: job.errorCode, message: job.errorMessage || AI_JOB_PUBLIC_ERROR } : null,
      usage: {
        promptTokens: job.promptTokens,
        completionTokens: job.completionTokens,
        totalTokens: job.totalTokens,
        estimatedCostUsd: job.estimatedCostUsd === null ? null : String(job.estimatedCostUsd),
      },
      prompt: { key: job.promptKey, version: job.promptVersion },
      createdAt: job.createdAt,
      startedAt: job.startedAt,
      completedAt: job.completedAt,
    };
  }
}
