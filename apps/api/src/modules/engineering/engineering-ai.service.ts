import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DatabaseService } from "../../database/database.service.js";
import { AiProviderClient } from "../ai-gateway/ai-provider.client.js";
import { validateAiOutput, validateAiUserPrompt } from "../ai-gateway/ai-safety.js";
import type { EngineeringAiMode } from "./engineering.constants.js";
import type { EngineeringProjectFile } from "./engineering-seed-challenges.js";

@Injectable()
export class EngineeringAiService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AiProviderClient) private readonly aiProvider: AiProviderClient,
  ) {}

  async assist(params: {
    userId: string;
    sessionId: string;
    mode: EngineeringAiMode;
    prompt: string;
    activeFilePath?: string;
    hintLevel?: number;
  }) {
    const session = await this.database.client.engineeringSession.findUnique({
      where: { id: params.sessionId },
      include: { challenge: true },
    });

    if (!session || session.userId !== params.userId) {
      throw new NotFoundException("Engineering session not found.");
    }

    const policy = session.challenge.aiPolicy;
    if (policy === "DISABLED") {
      throw new ForbiddenException("AI assistance is disabled for this challenge.");
    }
    if (params.mode === "AGENT" && policy !== "AGENT_ALLOWED") {
      throw new ForbiddenException(
        "AI Agent mode is not permitted for this challenge (policy: ASSISTED).",
      );
    }

    const safePrompt = validateAiUserPrompt(params.prompt || params.mode);

    const files = Array.isArray(session.filesJson)
      ? (session.filesJson as unknown as EngineeringProjectFile[])
      : [];
    const activeFile =
      files.find((f) => f.path === (params.activeFilePath || session.activeFilePath)) ?? files[0];

    const runtime = this.aiProvider.getRuntimeMetadata();
    if (!runtime.configured) {
      throw new ForbiddenException(
        "AI provider credentials are not configured on the server.",
      );
    }

    const systemPrompt = this.buildSystemPrompt(params.mode, params.hintLevel);
    const userPrompt = [
      `Challenge: ${session.challenge.title} (${session.challenge.category})`,
      `Task Instructions:\n${session.challenge.taskInstructions}`,
      activeFile
        ? `Active File (${activeFile.path}):\n\`\`\`${activeFile.language}\n${activeFile.content.slice(0, 6000)}\n\`\`\``
        : "",
      session.gitDiffText ? `Current Diff:\n${session.gitDiffText.slice(0, 3000)}` : "",
      `Candidate Request (${params.mode}):\n${safePrompt}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    const completion = await this.aiProvider.complete(
      systemPrompt,
      userPrompt,
      Math.min(1024, runtime.maxOutputTokens),
    );

    const finalText = validateAiOutput(completion.output);

    const log = await this.database.client.engineeringAiLog.create({
      data: {
        sessionId: session.id,
        userId: params.userId,
        challengeId: session.challengeId,
        mode: params.mode,
        model: completion.model,
        promptSummary: params.prompt.slice(0, 500),
        responseText: finalText,
        changedFilesJson: params.mode === "AGENT" && activeFile ? [activeFile.path] : [],
        promptTokens: completion.usage.promptTokens,
        completionTokens: completion.usage.completionTokens,
      },
    });

    return {
      logId: log.id,
      mode: params.mode,
      model: completion.model,
      response: finalText,
      usage: completion.usage,
    };
  }

  async recordAgentDecision(params: {
    userId: string;
    logId: string;
    accepted: boolean;
  }) {
    const log = await this.database.client.engineeringAiLog.findUnique({
      where: { id: params.logId },
    });
    if (!log || log.userId !== params.userId) {
      throw new NotFoundException("AI log entry not found.");
    }
    return this.database.client.engineeringAiLog.update({
      where: { id: log.id },
      data: { accepted: params.accepted },
    });
  }

  private buildSystemPrompt(mode: EngineeringAiMode, hintLevel = 1): string {
    switch (mode) {
      case "EXPLAIN":
        return "You are a Principal Software Engineer. Explain the code's responsibilities, data flow, execution flow, dependencies, complexity, and potential edge-case risks clearly without writing the full solution.";
      case "DEBUG":
        return "You are a Senior Debugging Engineer. Analyze the error context and code, identify likely root causes, and suggest step-by-step debugging actions without revealing hidden test cases.";
      case "HINT":
        return `You are an Engineering Coach providing progressive Hint Level ${Math.min(3, Math.max(1, hintLevel))}. Level 1: conceptual direction; Level 2: relevant function/file; Level 3: implementation approach. Never reveal complete solutions.`;
      case "REVIEW":
        return "You are a Staff Engineer performing a code review. Evaluate correctness, readability, maintainability, security, performance, error handling, edge cases, and regression risk.";
      case "OPTIMIZE":
        return "You are a Performance Engineer. Suggest concrete improvements to algorithmic complexity, database queries, memory, CPU, caching, and concurrency.";
      case "AGENT":
        return "You are an AI Coding Agent inside an isolated candidate workspace. Propose minimal, well-tested code changes and explain each modification clearly for candidate review.";
    }
  }
}
