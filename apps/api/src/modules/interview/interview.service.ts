import { BadRequestException, Injectable, Inject, NotFoundException, Optional } from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import { AiProviderClient } from "../ai-gateway/ai-provider.client.js";
import {
  AI_INTERVIEWER_VERSION,
  buildDeterministicInterviewReport,
  buildOpeningPrompt,
  determineNextInterviewPhase,
  generateDeterministicInterviewerTurn,
  type InterviewFinalReport,
  type InterviewPhase,
  type InterviewTurnMessage,
} from "./interview.utils.js";

@Injectable()
export class InterviewService {
  private readonly prisma = getPrismaClient();

  constructor(
    @Optional()
    @Inject(AiProviderClient)
    private readonly aiClient?: AiProviderClient,
  ) {}

  async listSessions(userId: string) {
    const sessions = await this.prisma.interviewSession.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        topic: true,
        interviewType: true,
        difficulty: true,
        status: true,
        currentTurn: true,
        reportJson: true,
        updatedAt: true,
      },
    });

    return {
      version: AI_INTERVIEWER_VERSION,
      sessions,
    };
  }

  async startSession(
    userId: string,
    input: { topic?: string; interviewType?: string; difficulty?: string },
  ) {
    const topic = input.topic?.trim() || "Distributed Rate Limiter";
    const interviewType = input.interviewType?.trim() || "SYSTEM_DESIGN";
    const difficulty = input.difficulty?.trim() || "CORE";

    const openingMessage: InterviewTurnMessage = {
      id: `msg-${Date.now()}`,
      role: "interviewer",
      phase: "OPENING",
      content: buildOpeningPrompt(topic, interviewType, difficulty),
      createdAt: new Date().toISOString(),
    };

    const session = await this.prisma.interviewSession.create({
      data: {
        userId,
        topic,
        interviewType,
        difficulty,
        status: "IN_PROGRESS",
        currentTurn: 1,
        messagesJson: [openingMessage] as any,
      },
    });

    return {
      version: AI_INTERVIEWER_VERSION,
      session,
    };
  }

  async getSession(id: string, userId: string) {
    const session = await this.prisma.interviewSession.findFirst({
      where: { id, userId },
    });
    if (!session) {
      throw new NotFoundException(`Interview session "${id}" not found.`);
    }
    return {
      version: AI_INTERVIEWER_VERSION,
      session,
    };
  }

  async sendTurn(id: string, userId: string, candidateMessage: string) {
    const cleanMsg = candidateMessage?.trim();
    if (!cleanMsg) {
      throw new BadRequestException("Message cannot be empty.");
    }

    const session = await this.prisma.interviewSession.findFirst({
      where: { id, userId },
    });
    if (!session) {
      throw new NotFoundException(`Interview session "${id}" not found.`);
    }
    if (session.status === "COMPLETED") {
      throw new BadRequestException("Interview session is already completed.");
    }

    const existingMessages = (session.messagesJson as unknown as InterviewTurnMessage[]) || [];
    const nextPhase: InterviewPhase = determineNextInterviewPhase(
      session.currentTurn,
      cleanMsg,
    );

    const candidateTurn: InterviewTurnMessage = {
      id: `msg-c-${Date.now()}`,
      role: "candidate",
      phase: nextPhase,
      content: cleanMsg,
      createdAt: new Date().toISOString(),
    };

    let interviewerReply = "";
    if (this.aiClient?.getRuntimeMetadata?.().configured) {
      try {
        const systemPrompt = `You are a Staff Engineer conducting a ${session.difficulty} ${session.interviewType} interview on "${session.topic}". Current interview phase: ${nextPhase}. Respond concisely (under 110 words) in character: ${
          nextPhase === "CLARIFICATION"
            ? "Answer or probe clarifying constraints."
            : nextPhase === "FOLLOW_UP"
            ? "Ask a sharp technical follow-up question."
            : nextPhase === "PUSHBACK"
            ? "Politely push back on a potential bottleneck or single point of failure."
            : "Ask about explicit engineering trade-offs."
        }`;

        const transcript = [...existingMessages, candidateTurn]
          .slice(-8)
          .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
          .join("\n");

        const completion = await this.aiClient.complete(systemPrompt, transcript, 300);
        if (completion.output?.trim()) {
          interviewerReply = completion.output.trim();
        }
      } catch {
        // Fall back below
      }
    }

    if (!interviewerReply) {
      interviewerReply = generateDeterministicInterviewerTurn({
        topic: session.topic,
        phase: nextPhase,
        candidateMessage: cleanMsg,
      });
    }

    const interviewerTurn: InterviewTurnMessage = {
      id: `msg-i-${Date.now() + 1}`,
      role: "interviewer",
      phase: nextPhase,
      content: interviewerReply,
      createdAt: new Date().toISOString(),
    };

    const updatedMessages = [...existingMessages, candidateTurn, interviewerTurn];

    const updated = await this.prisma.interviewSession.update({
      where: { id },
      data: {
        currentTurn: session.currentTurn + 1,
        messagesJson: updatedMessages as any,
      },
    });

    return {
      version: AI_INTERVIEWER_VERSION,
      phase: nextPhase,
      interviewerTurn,
      session: updated,
    };
  }

  async completeAndGenerateReport(id: string, userId: string) {
    const session = await this.prisma.interviewSession.findFirst({
      where: { id, userId },
    });
    if (!session) {
      throw new NotFoundException(`Interview session "${id}" not found.`);
    }

    const messages = (session.messagesJson as unknown as InterviewTurnMessage[]) || [];
    let report: InterviewFinalReport | null = null;

    if (this.aiClient?.getRuntimeMetadata?.().configured) {
      try {
        const systemPrompt =
          'You are an Engineering Hiring Committee evaluator. Return ONLY valid JSON with: { overallScore (0-100), hireSignal ("STRONG_HIRE"|"HIRE"|"LEAN_HIRE"|"NO_HIRE"), communicationScore (0-100), problemSolvingScore (0-100), tradeOffsScore (0-100), strengths (string[]), areasToImprove (string[]), summary (string) }.';

        const transcript = messages
          .map((m) => `${m.role.toUpperCase()} (${m.phase}): ${m.content}`)
          .join("\n");

        const completion = await this.aiClient.complete(
          systemPrompt,
          `Topic: ${session.topic}\n\n${transcript}`,
          600,
        );
        const match = completion.output.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]) as Partial<InterviewFinalReport>;
          if (parsed && typeof parsed.overallScore === "number") {
            report = {
              overallScore: Math.max(0, Math.min(100, Math.round(parsed.overallScore))),
              hireSignal: parsed.hireSignal || "HIRE",
              communicationScore: Math.max(0, Math.min(100, Math.round(parsed.communicationScore ?? 75))),
              problemSolvingScore: Math.max(0, Math.min(100, Math.round(parsed.problemSolvingScore ?? 75))),
              tradeOffsScore: Math.max(0, Math.min(100, Math.round(parsed.tradeOffsScore ?? 75))),
              strengths: Array.isArray(parsed.strengths) ? parsed.strengths.map(String) : [],
              areasToImprove: Array.isArray(parsed.areasToImprove) ? parsed.areasToImprove.map(String) : [],
              summary: String(parsed.summary || "Interview evaluation completed."),
              providerUsed: `${completion.provider}:${completion.model}`,
            };
          }
        }
      } catch {
        // Fall back below
      }
    }

    if (!report) {
      report = buildDeterministicInterviewReport({
        topic: session.topic,
        messages,
      });
    }

    const updated = await this.prisma.interviewSession.update({
      where: { id },
      data: {
        status: "COMPLETED",
        reportJson: report as any,
      },
    });

    return {
      version: AI_INTERVIEWER_VERSION,
      report,
      session: updated,
    };
  }
}
