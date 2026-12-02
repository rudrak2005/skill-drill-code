import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import { AiProviderClient } from "../ai-gateway/ai-provider.client.js";

const UNLOCK_DELAY_MS = 24 * 60 * 60 * 1000;

export interface RequestOopSolutionInput {
  challengeId: string;
  language: string;
  title: string;
  pillar: string;
  difficulty: string;
  summary: string;
  requirements?: string[];
  solutionCode?: string;
}

@Injectable()
export class OopService {
  private readonly prisma = getPrismaClient();

  constructor(
    @Inject(AiProviderClient)
    private readonly aiProvider: AiProviderClient,
  ) {}

  async listRequests(userId: string) {
    const rows = await this.prisma.oopSolutionRequest.findMany({
      where: { userId },
      orderBy: { requestedAt: "desc" },
    });
    const now = Date.now();
    return {
      requests: rows.map((row) => {
        const unlocked = now >= row.unlockAt.getTime();
        return {
          challengeId: row.challengeId,
          language: row.language,
          requestedAt: row.requestedAt.toISOString(),
          unlockAt: row.unlockAt.toISOString(),
          unlocked,
          remainingMs: Math.max(0, row.unlockAt.getTime() - now),
          aiExplanation: unlocked ? row.aiExplanation : null,
        };
      }),
    };
  }

  async getRequestStatus(userId: string, challengeId: string, language: string) {
    const cleanId = challengeId.trim();
    const cleanLang = (language || "Java").trim();
    if (!cleanId) {
      throw new BadRequestException("challengeId is required.");
    }

    const row = await this.prisma.oopSolutionRequest.findUnique({
      where: {
        userId_challengeId_language: {
          userId,
          challengeId: cleanId,
          language: cleanLang,
        },
      },
    });

    if (!row) {
      return {
        requested: false,
        unlocked: false,
        requestedAt: null,
        unlockAt: null,
        remainingMs: 0,
        aiExplanation: null,
      };
    }

    const now = Date.now();
    const unlocked = now >= row.unlockAt.getTime();
    return {
      requested: true,
      unlocked,
      requestedAt: row.requestedAt.toISOString(),
      unlockAt: row.unlockAt.toISOString(),
      remainingMs: Math.max(0, row.unlockAt.getTime() - now),
      aiExplanation: unlocked ? row.aiExplanation : null,
    };
  }

  async requestSolution(userId: string, body: RequestOopSolutionInput) {
    const challengeId = String(body?.challengeId ?? "").trim();
    const language = String(body?.language ?? "Java").trim();
    if (!challengeId || !body?.title) {
      throw new BadRequestException("challengeId and title are required.");
    }

    const existing = await this.prisma.oopSolutionRequest.findUnique({
      where: {
        userId_challengeId_language: {
          userId,
          challengeId,
          language,
        },
      },
    });

    if (existing) {
      let aiExplanation = existing.aiExplanation;
      if (!aiExplanation) {
        aiExplanation = await this.generateAiExplanation(body);
        await this.prisma.oopSolutionRequest.update({
          where: { id: existing.id },
          data: { aiExplanation },
        });
      }
      const now = Date.now();
      const unlocked = now >= existing.unlockAt.getTime();
      return {
        requested: true,
        unlocked,
        requestedAt: existing.requestedAt.toISOString(),
        unlockAt: existing.unlockAt.toISOString(),
        remainingMs: Math.max(0, existing.unlockAt.getTime() - now),
        aiExplanation: unlocked ? aiExplanation : null,
      };
    }

    const requestedAt = new Date();
    const unlockAt = new Date(requestedAt.getTime() + UNLOCK_DELAY_MS);
    const aiExplanation = await this.generateAiExplanation(body);

    const created = await this.prisma.oopSolutionRequest.create({
      data: {
        userId,
        challengeId,
        language,
        requestedAt,
        unlockAt,
        aiExplanation,
      },
    });

    return {
      requested: true,
      unlocked: false,
      requestedAt: created.requestedAt.toISOString(),
      unlockAt: created.unlockAt.toISOString(),
      remainingMs: UNLOCK_DELAY_MS,
      aiExplanation: null,
    };
  }

  private async generateAiExplanation(body: RequestOopSolutionInput): Promise<string> {
    const reqList = (body.requirements ?? []).map((r) => `- ${r}`).join("\n");
    const systemPrompt =
      "You are a senior software architect and OOP instructor. Explain the OOP design clearly in concise structured Markdown: 1) Core OOP Principle / Pattern, 2) Class & Responsibility Breakdown, 3) Key Edge Cases & Trade-offs, 4) Time & Space Complexity.";
    const userPrompt = [
      `Challenge: ${body.title} (${body.pillar}, ${body.difficulty})`,
      `Language: ${body.language}`,
      `Summary: ${body.summary}`,
      reqList ? `Requirements:\n${reqList}` : "",
      body.solutionCode ? `Reference Implementation:\n${body.solutionCode.slice(0, 2000)}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    try {
      const completion = await this.aiProvider.complete(systemPrompt, userPrompt, 700);
      if (completion?.output?.trim()) {
        return completion.output.trim();
      }
    } catch {
      // Fallback to deterministic structured OOP explanation when AI provider is unconfigured/unavailable.
    }

    return [
      `### Core OOP Principle (${body.pillar})`,
      `${body.title} applies **${body.pillar}** in **${body.language}** to keep state invariants protected and responsibilities cleanly decoupled.`,
      "",
      `### Design & Class Breakdown`,
      ...(body.requirements ?? []).map((r) => `- **Requirement:** ${r}`),
      "",
      `### Why This Structure Works`,
      `- **Encapsulation & Cohesion:** Internal state is kept private/readonly and mutated only through validated public methods.`,
      `- **Extensibility:** New variants can be added without modifying callers or breaking existing contracts.`,
      `- **Complexity:** Core operations run in \`O(1)\` time per method call (or \`O(N)\` when iterating registered subscribers/spots).`,
    ].join("\n");
  }
}
