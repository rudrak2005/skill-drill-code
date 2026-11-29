import { BadRequestException, Injectable, Inject, NotFoundException, Optional } from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import { AiProviderClient } from "../ai-gateway/ai-provider.client.js";
import {
  buildSystemDesignScoringPrompt,
  CANVAS_COMPONENT_PALETTE,
  computeDeterministicSystemScore,
  DEFAULT_CANVAS_EDGES,
  DEFAULT_CANVAS_NODES,
  DIAGRAM_EDITOR_VERSION,
  generateDeterministicDiagramAssist,
  slugifyCanvasTitle,
  SYSTEM_DESIGN_CANVAS_VERSION,
  SYSTEM_DESIGN_DIMENSIONS,
  SYSTEM_DESIGN_SCORING_VERSION,
  type CanvasEdge,
  type CanvasGroup,
  type CanvasNode,
  type DiagramAssistResult,
  type SystemDesignDimension,
  type SystemDesignScorecard,
} from "./system-design.utils.js";

export interface UpsertCanvasInput {
  title: string;
  description?: string;
  isPublic?: boolean;
  nodes?: CanvasNode[];
  edges?: CanvasEdge[];
  groups?: CanvasGroup[];
  notesText?: string;
}

@Injectable()
export class SystemDesignService {
  private readonly prisma = getPrismaClient();

  constructor(
    @Optional()
    @Inject(AiProviderClient)
    private readonly aiClient?: AiProviderClient,
  ) {}

  getPalette() {
    return {
      version: SYSTEM_DESIGN_CANVAS_VERSION,
      components: CANVAS_COMPONENT_PALETTE,
      starterTemplate: {
        title: "Scalable Web Architecture",
        nodes: DEFAULT_CANVAS_NODES,
        edges: DEFAULT_CANVAS_EDGES,
        groups: [
          { id: "g1", title: "Edge & Ingress", x: 40, y: 120, width: 570, height: 150 },
          { id: "g2", title: "Application & Data Tier", x: 640, y: 70, width: 380, height: 240 },
        ],
        notesText:
          "Requirements: 10M DAU, <150ms p95 read latency.\nAPIs: POST /v1/items, GET /v1/items/:id.\nTrade-offs: Redis read-through cache improves p95 latency at the cost of eventual cache invalidation.",
      },
    };
  }

  async listCanvases(userId: string) {
    const canvases = await this.prisma.systemDesignCanvas.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        isPublic: true,
        currentVersion: true,
        nodesJson: true,
        edgesJson: true,
        updatedAt: true,
      },
    });

    return {
      version: SYSTEM_DESIGN_CANVAS_VERSION,
      canvases: canvases.map((c) => ({
        id: c.id,
        slug: c.slug,
        title: c.title,
        description: c.description,
        isPublic: c.isPublic,
        currentVersion: c.currentVersion,
        nodeCount: Array.isArray(c.nodesJson) ? c.nodesJson.length : 0,
        edgeCount: Array.isArray(c.edgesJson) ? c.edgesJson.length : 0,
        updatedAt: c.updatedAt,
      })),
    };
  }

  async createCanvas(userId: string, input: UpsertCanvasInput) {
    const title = input.title?.trim();
    if (!title) {
      throw new BadRequestException("Canvas title is required.");
    }

    const nodes = input.nodes ?? DEFAULT_CANVAS_NODES;
    const edges = input.edges ?? DEFAULT_CANVAS_EDGES;
    const groups = input.groups ?? [];
    const notesText = input.notesText ?? "";

    const created = await this.prisma.systemDesignCanvas.create({
      data: {
        userId,
        slug: slugifyCanvasTitle(title),
        title,
        description: input.description?.trim() || null,
        isPublic: Boolean(input.isPublic),
        nodesJson: nodes as any,
        edgesJson: edges as any,
        groupsJson: groups as any,
        notesText: notesText || null,
        currentVersion: 1,
        versions: {
          create: {
            versionNumber: 1,
            label: "v1 — Initial design",
            nodesJson: nodes as any,
            edgesJson: edges as any,
            groupsJson: groups as any,
            notesText: notesText || null,
          },
        },
      },
    });

    return {
      version: SYSTEM_DESIGN_CANVAS_VERSION,
      canvas: created,
    };
  }

  async getCanvas(id: string, userId: string) {
    const canvas = await this.prisma.systemDesignCanvas.findFirst({
      where: {
        id,
        OR: [{ userId }, { isPublic: true }],
      },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 20,
          select: {
            id: true,
            versionNumber: true,
            label: true,
            createdAt: true,
          },
        },
        evaluations: {
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
    });

    if (!canvas) {
      throw new NotFoundException(`System design canvas "${id}" not found.`);
    }

    return {
      version: DIAGRAM_EDITOR_VERSION,
      canvas,
    };
  }

  async getPublicCanvasBySlug(slug: string) {
    const canvas = await this.prisma.systemDesignCanvas.findUnique({
      where: { slug },
      include: {
        user: { select: { displayName: true } },
      },
    });

    if (!canvas || !canvas.isPublic) {
      throw new NotFoundException("Public system design diagram not found or is private.");
    }

    return {
      version: DIAGRAM_EDITOR_VERSION,
      canvas,
    };
  }

  async updateCanvas(
    id: string,
    userId: string,
    input: Partial<UpsertCanvasInput>,
  ) {
    const existing = await this.prisma.systemDesignCanvas.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw new NotFoundException(`System design canvas "${id}" not found.`);
    }

    const updated = await this.prisma.systemDesignCanvas.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.description !== undefined
          ? { description: input.description?.trim() || null }
          : {}),
        ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
        ...(input.nodes !== undefined ? { nodesJson: input.nodes as any } : {}),
        ...(input.edges !== undefined ? { edgesJson: input.edges as any } : {}),
        ...(input.groups !== undefined ? { groupsJson: input.groups as any } : {}),
        ...(input.notesText !== undefined
          ? { notesText: input.notesText || null }
          : {}),
      },
    });

    return {
      version: DIAGRAM_EDITOR_VERSION,
      canvas: updated,
    };
  }

  // --- Day 57: Diagram Versions ---

  async saveVersion(id: string, userId: string, label?: string) {
    const existing = await this.prisma.systemDesignCanvas.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw new NotFoundException(`System design canvas "${id}" not found.`);
    }

    const nextVersion = existing.currentVersion + 1;
    const versionLabel = label?.trim() || `v${nextVersion} — Checkpoint`;

    const [createdVersion] = await this.prisma.$transaction([
      this.prisma.systemDesignCanvasVersion.create({
        data: {
          canvasId: id,
          versionNumber: nextVersion,
          label: versionLabel,
          nodesJson: existing.nodesJson as any,
          edgesJson: existing.edgesJson as any,
          groupsJson: existing.groupsJson as any,
          notesText: existing.notesText,
        },
      }),
      this.prisma.systemDesignCanvas.update({
        where: { id },
        data: { currentVersion: nextVersion },
      }),
    ]);

    return {
      version: DIAGRAM_EDITOR_VERSION,
      savedVersion: createdVersion,
    };
  }

  async listVersions(id: string, userId: string) {
    const existing = await this.prisma.systemDesignCanvas.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException(`System design canvas "${id}" not found.`);
    }

    const versions = await this.prisma.systemDesignCanvasVersion.findMany({
      where: { canvasId: id },
      orderBy: { versionNumber: "desc" },
    });

    return {
      version: DIAGRAM_EDITOR_VERSION,
      versions,
    };
  }

  async restoreVersion(id: string, versionId: string, userId: string) {
    const existing = await this.prisma.systemDesignCanvas.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException(`System design canvas "${id}" not found.`);
    }

    const targetVersion = await this.prisma.systemDesignCanvasVersion.findFirst({
      where: { id: versionId, canvasId: id },
    });
    if (!targetVersion) {
      throw new NotFoundException(`Version "${versionId}" not found.`);
    }

    const updated = await this.prisma.systemDesignCanvas.update({
      where: { id },
      data: {
        nodesJson: targetVersion.nodesJson as any,
        edgesJson: targetVersion.edgesJson as any,
        groupsJson: targetVersion.groupsJson as any,
        notesText: targetVersion.notesText,
      },
    });

    return {
      version: DIAGRAM_EDITOR_VERSION,
      restoredFromVersion: targetVersion.versionNumber,
      canvas: updated,
    };
  }

  async deleteCanvas(id: string, userId: string) {
    const existing = await this.prisma.systemDesignCanvas.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw new NotFoundException(`System design canvas "${id}" not found.`);
    }

    await this.prisma.systemDesignCanvas.delete({ where: { id } });
    return { deleted: true, id };
  }

  // --- Day 58: AI System Design Scoring ---

  async scoreCanvas(id: string, userId: string, designBrief?: string) {
    const canvas = await this.prisma.systemDesignCanvas.findFirst({
      where: { id, userId },
    });

    if (!canvas) {
      throw new NotFoundException(`System design canvas "${id}" not found.`);
    }

    const nodes = (canvas.nodesJson as unknown as CanvasNode[]) || [];
    const edges = (canvas.edgesJson as unknown as CanvasEdge[]) || [];
    const groups = (canvas.groupsJson as unknown as CanvasGroup[]) || [];

    let scorecard: SystemDesignScorecard | null = null;
    let providerUsed = "deterministic-fallback";

    // Attempt AI evaluation if AiProviderClient is configured
    if (this.aiClient?.getRuntimeMetadata?.().configured) {
      try {
        const { systemPrompt, userPrompt } = buildSystemDesignScoringPrompt({
          title: canvas.title,
          designBrief,
          notesText: canvas.notesText,
          nodes,
          edges,
          groups,
        });
        const completion = await this.aiClient.complete(systemPrompt, userPrompt, 900);
        const jsonMatch = completion.output.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]) as Partial<SystemDesignScorecard>;
          if (parsed && parsed.dimensionScores && typeof parsed.overallScore === "number") {
            const normalizedDims = {} as Record<SystemDesignDimension, number>;
            for (const dim of SYSTEM_DESIGN_DIMENSIONS) {
              const rawVal = Number(parsed.dimensionScores[dim] ?? 50);
              normalizedDims[dim] = Math.max(0, Math.min(100, Math.round(rawVal)));
            }
            scorecard = {
              overallScore: Math.max(0, Math.min(100, Math.round(parsed.overallScore))),
              dimensionScores: normalizedDims,
              strengths: Array.isArray(parsed.strengths) ? parsed.strengths.map(String) : [],
              gaps: Array.isArray(parsed.gaps) ? parsed.gaps.map(String) : [],
              recommendations: Array.isArray(parsed.recommendations)
                ? parsed.recommendations.map(String)
                : [],
            };
            providerUsed = `${completion.provider}:${completion.model}`;
          }
        }
      } catch {
        // Gracefully fall back to deterministic scoring below
      }
    }

    if (!scorecard) {
      scorecard = computeDeterministicSystemScore({
        title: canvas.title,
        notesText: canvas.notesText,
        designBrief,
        nodes,
        edges,
        groups,
      });
    }

    const evaluation = await this.prisma.systemDesignEvaluation.create({
      data: {
        canvasId: id,
        userId,
        designBrief: designBrief?.trim() || null,
        overallScore: scorecard.overallScore,
        dimensionScoresJson: scorecard.dimensionScores as any,
        strengthsJson: scorecard.strengths as any,
        gapsJson: scorecard.gaps as any,
        recommendationsJson: scorecard.recommendations as any,
        providerUsed,
      },
    });

    return {
      version: SYSTEM_DESIGN_SCORING_VERSION,
      evaluation,
    };
  }

  async listEvaluations(id: string, userId: string) {
    const existing = await this.prisma.systemDesignCanvas.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException(`System design canvas "${id}" not found.`);
    }

    const evaluations = await this.prisma.systemDesignEvaluation.findMany({
      where: { canvasId: id },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    return {
      version: SYSTEM_DESIGN_SCORING_VERSION,
      evaluations,
    };
  }

  // --- Diagram Editor AI Copilot ---

  async assistDiagram(input: {
    prompt: string;
    currentNodes?: CanvasNode[];
    currentEdges?: CanvasEdge[];
    currentGroups?: CanvasGroup[];
    notesText?: string;
  }): Promise<DiagramAssistResult> {
    const prompt = input.prompt?.trim();
    if (!prompt) {
      throw new BadRequestException("Prompt is required.");
    }

    const currentNodes = input.currentNodes ?? [];
    const currentEdges = input.currentEdges ?? [];
    const currentGroups = input.currentGroups ?? [];

    if (this.aiClient?.getRuntimeMetadata?.().configured) {
      try {
        const systemPrompt =
          "You are a System Design Diagram Copilot. Return ONLY valid JSON with: { reply: string, proposedDiagram?: { title?: string, notesText?: string, nodes: [{ id, type (one of: client, load_balancer, api, service, db, cache, queue, storage, search, external_provider, monitoring), label, x (number 40-1000), y (number 40-600), width (156), height (62), shape (one of: card, pill, cylinder, gateway, dashed) }], edges: [{ id, sourceId, targetId, label }], groups: [{ id, title, x, y, width, height }] } }. Only include proposedDiagram if the user asks to create, generate, or modify a diagram.";

        const userPrompt = JSON.stringify({
          prompt,
          currentDiagram: {
            nodes: currentNodes,
            edges: currentEdges,
            groups: currentGroups,
            notesText: input.notesText || "",
          },
        });

        const completion = await this.aiClient.complete(systemPrompt, userPrompt, 1200);
        const match = completion.output.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]) as Partial<DiagramAssistResult>;
          if (parsed && typeof parsed.reply === "string") {
            return {
              reply: parsed.reply,
              provider: `${completion.provider}:${completion.model}`,
              ...(parsed.proposedDiagram?.nodes
                ? { proposedDiagram: parsed.proposedDiagram }
                : {}),
            };
          }
        }
      } catch {
        // Fall back to deterministic diagram generator below
      }
    }

    return generateDeterministicDiagramAssist({
      prompt,
      currentNodes,
      currentEdges,
      currentGroups,
      notesText: input.notesText,
    });
  }
}
