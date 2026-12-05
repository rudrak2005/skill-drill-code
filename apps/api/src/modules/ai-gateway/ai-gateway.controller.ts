import {
  Body,
  Controller,
  Get,
  Inject,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";

import { Public } from "../../common/decorators/public.decorator.js";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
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
import { AiGatewayService } from "./ai-gateway.service.js";
import { AiUserThrottlerGuard } from "./ai-user-throttler.guard.js";

@Controller("ai")
@UseGuards(AuthOriginGuard)
export class AiGatewayController {
  constructor(@Inject(AiGatewayService) private readonly gateway: AiGatewayService) {}

  @Get("status")
  @Public()
  status() {
    return this.gateway.getStatus();
  }

  @Post("hints")
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  generateHint(@Body() input: AiHintDto) {
    return this.gateway.generateHint(input);
  }

  @Post("explanations")
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  explainProblem(@Body() input: AiExplanationDto) {
    return this.gateway.explainProblem(input);
  }
  @Post("translations")
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  translateProblem(@Body() input: AiTranslationDto) {
    return this.gateway.translateProblem(input);
  }
  @Post("code-reviews")
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  reviewCode(@Body() input: AiCodeReviewDto, @Req() request: AuthenticatedRequest) {
    return this.gateway.reviewCode(request.user!.id, input);
  }

  @Get("code-reviews")
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  getCodeReviewHistory(
    @Req() request: AuthenticatedRequest,
    @Query("problemSlug") problemSlug?: string,
  ) {
    return this.gateway.listCodeReviews(request.user!.id, problemSlug);
  }

  @Post("optimization-reviews")
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  reviewOptimizationCode(@Body() input: AiOptimizationReviewDto, @Req() request: AuthenticatedRequest) {
    return this.gateway.reviewOptimizationCode(request.user!.id, input);
  }

  @Get("optimization-reviews")
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  getOptimizationReviewHistory(
    @Req() request: AuthenticatedRequest,
    @Query("problemSlug") problemSlug?: string,
  ) {
    return this.gateway.listOptimizationReviews(request.user!.id, problemSlug);
  }

  @Post("research/sources")
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  createResearchSource(@Body() input: AiResearchSourceDto, @Req() request: AuthenticatedRequest) {
    return this.gateway.createResearchSource(request.user!.id, input);
  }

  @Get("research/sources")
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  listResearchSources(@Req() request: AuthenticatedRequest, @Query("status") status?: string) {
    return this.gateway.listResearchSources(request.user!.id, status);
  }

  @Post("research/sources/:sourceId/extract")
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  extractResearchSource(@Param("sourceId") sourceId: string, @Req() request: AuthenticatedRequest) {
    return this.gateway.extractResearchSource(request.user!.id, sourceId);
  }

  @Get("research/sources/:sourceId/patterns")
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  getResearchPatterns(@Param("sourceId") sourceId: string, @Req() request: AuthenticatedRequest) {
    return this.gateway.getResearchPatterns(request.user!.id, sourceId);
  }

  @Post("problem-dna")
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  generateProblemDna(@Body() input: AiProblemDnaDto, @Req() request: AuthenticatedRequest) {
    return this.gateway.generateProblemDna(request.user!.id, input);
  }

  @Get("problem-dna")
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  listProblemDna(@Req() request: AuthenticatedRequest, @Query("sourceId") sourceId?: string) {
    return this.gateway.listProblemDna(request.user!.id, sourceId);
  }

  @Get("problem-dna/:dnaId")
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  getProblemDna(@Param("dnaId") dnaId: string, @Req() request: AuthenticatedRequest) {
    return this.gateway.getProblemDna(request.user!.id, dnaId);
  }

  @Post("problem-dna/:dnaId/variants")
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  generateProblemVariant(@Param("dnaId") dnaId: string, @Body() input: AiProblemVariantDto, @Req() request: AuthenticatedRequest) {
    return this.gateway.generateProblemVariant(request.user!.id, dnaId, input);
  }

  @Get("problem-dna/:dnaId/variants")
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  listProblemVariants(@Param("dnaId") dnaId: string, @Req() request: AuthenticatedRequest) {
    return this.gateway.listProblemVariants(request.user!.id, dnaId);
  }

  @Post("problem-variants/:variantId/review/submit")
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  submitProblemVariantForReview(@Param("variantId") variantId: string, @Body() input: AiProblemReviewSubmitDto, @Req() request: AuthenticatedRequest) {
    return this.gateway.submitProblemVariantForReview(request.user!.id, variantId, input);
  }

  @Get("problem-review/queue")
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  listProblemVariantReviewQueue(@Req() request: AuthenticatedRequest) {
    return this.gateway.listProblemVariantReviewQueue(request.user!.id);
  }

  @Get("problem-variants/:variantId/review")
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  getProblemVariantReview(@Param("variantId") variantId: string, @Req() request: AuthenticatedRequest) {
    return this.gateway.getProblemVariantReview(request.user!.id, variantId);
  }

  @Post("problem-variants/:variantId/review/decision")
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  decideProblemVariantReview(@Param("variantId") variantId: string, @Body() input: AiProblemReviewDecisionDto, @Req() request: AuthenticatedRequest) {
    return this.gateway.decideProblemVariantReview(request.user!.id, variantId, input);
  }

  @Post("problem-variants/:variantId/publish")
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  publishProblemVariant(@Param("variantId") variantId: string, @Body() input: AiProblemPublishDto, @Req() request: AuthenticatedRequest) {
    return this.gateway.publishProblemVariant(request.user!.id, variantId, input);
  }

  @Get("published-problem-variants/:variantId")
  @Public()
  getPublishedProblemVariant(@Param("variantId") variantId: string) {
    return this.gateway.getPublishedProblemVariant(variantId);
  }

  @Post("problem-variants/:variantId/similarity-assessments")
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  assessProblemVariantSimilarity(@Param("variantId") variantId: string, @Req() request: AuthenticatedRequest) {
    return this.gateway.assessProblemVariantSimilarity(request.user!.id, variantId);
  }

  @Get("problem-variants/:variantId/similarity-assessments")
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  listProblemVariantSimilarityAssessments(@Param("variantId") variantId: string, @Req() request: AuthenticatedRequest) {
    return this.gateway.listProblemVariantSimilarityAssessments(request.user!.id, variantId);
  }
  @Get("problem-variants/:variantId")
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  getProblemVariant(@Param("variantId") variantId: string, @Req() request: AuthenticatedRequest) {
    return this.gateway.getProblemVariant(request.user!.id, variantId);
  }

  @Post("problem-variants/:variantId/tests")
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  generateProblemTests(@Param("variantId") variantId: string, @Body() input: AiProblemTestGenerationDto, @Req() request: AuthenticatedRequest) {
    return this.gateway.generateProblemTests(request.user!.id, variantId, input);
  }

  @Get("problem-variants/:variantId/tests")
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  listProblemTestSuites(@Param("variantId") variantId: string, @Req() request: AuthenticatedRequest) {
    return this.gateway.listProblemTestSuites(request.user!.id, variantId);
  }

  @Post("problem-test-suites/:suiteId/validate")
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  validateProblemTestSuite(@Param("suiteId") suiteId: string, @Req() request: AuthenticatedRequest) {
    return this.gateway.validateProblemTestSuite(request.user!.id, suiteId);
  }

  @Get("problem-test-suites/:suiteId/validation-runs")
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  listProblemTestValidationRuns(@Param("suiteId") suiteId: string, @Req() request: AuthenticatedRequest) {
    return this.gateway.listProblemTestValidationRuns(request.user!.id, suiteId);
  }
  @Get("problem-test-suites/:suiteId")
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  getProblemTestSuite(@Param("suiteId") suiteId: string, @Req() request: AuthenticatedRequest) {
    return this.gateway.getProblemTestSuite(request.user!.id, suiteId);
  }

  // Day 31 synchronous endpoint remains available for backward compatibility.
  @Post("generate")
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  generate(@Body() input: AiGenerateDto) {
    return this.gateway.generate(input);
  }

  @Post("jobs")
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  submitJob(
    @Body() input: AiGenerateDto,
    @Req() request: AuthenticatedRequest,
    @Headers("idempotency-key") idempotencyKey?: string,
  ) {
    return this.gateway.submitJob(request.user!.id, input, idempotencyKey);
  }

  @Get("jobs/:id")
  @UseGuards(AuthenticationGuard, AiUserThrottlerGuard)
  getJob(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.gateway.getJob(request.user!.id, id);
  }
}