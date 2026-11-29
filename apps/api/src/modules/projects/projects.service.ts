import { Injectable, Inject, Optional } from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import { AiProviderClient } from "../ai-gateway/ai-provider.client.js";
import {
  DSA_CONCEPT_PROJECT_CATALOG,
  DSA_PROJECT_MAPPING_VERSION,
  buildDeterministicProjectExplanation,
  mapConceptsToProjects,
} from "./projects.utils.js";
import {
  PROJECT_ARCHITECTURE_VERSION,
  buildProjectArchitecture,
} from "./project-architecture.utils.js";
import {
  PROJECT_BUILDER_VERSION,
  buildDeterministicCodeReview,
  executeBuilderCode,
  getBuilderSpecForProject,
} from "./project-builder.utils.js";

@Injectable()
export class ProjectsService {
  private readonly prisma = getPrismaClient();

  constructor(
    @Optional()
    @Inject(AiProviderClient)
    private readonly aiClient?: AiProviderClient,
  ) {}

  async getConceptProjectMapping(
    userId: string,
    filters?: { concept?: string; level?: string },
  ) {
    const levelFilter = filters?.level?.trim().toUpperCase();
    const conceptFilter = filters?.concept?.trim().toLowerCase();

    const catalog = DSA_CONCEPT_PROJECT_CATALOG.filter((item) => {
      const levelOk =
        !levelFilter || levelFilter === "ALL" || item.level === levelFilter;
      const conceptOk =
        !conceptFilter ||
        item.dsaConcepts.some((c) => c.toLowerCase().includes(conceptFilter)) ||
        item.title.toLowerCase().includes(conceptFilter);
      return levelOk && conceptOk;
    });

    const allConcepts = Array.from(
      new Set(DSA_CONCEPT_PROJECT_CATALOG.flatMap((item) => item.dsaConcepts)),
    ).sort();

    const savedBlueprints = await this.prisma.dsaProjectBlueprint.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
    });

    return {
      version: DSA_PROJECT_MAPPING_VERSION,
      concepts: allConcepts,
      levels: ["FOUNDATION", "INTERMEDIATE", "PRODUCTION"],
      catalog,
      savedBlueprints,
    };
  }

  async recommendProject(
    userId: string,
    input: { concepts?: string[]; level?: string; goal?: string },
  ) {
    const ranked = mapConceptsToProjects({
      concepts: input.concepts,
      level: input.level,
    });
    const top = ranked[0];
    const alternatives = ranked.slice(1, 3);

    let aiExplanation = buildDeterministicProjectExplanation({
      project: top,
      concepts: input.concepts,
      goal: input.goal,
    });
    let providerUsed = "deterministic-project-mapper";

    if (this.aiClient?.getRuntimeMetadata?.().configured) {
      try {
        const systemPrompt =
          "You are a senior staff engineer mentoring developers on turning DSA concepts into real systems.";
        const userPrompt = `User wants a ${input.level ?? "ANY"} level coding project mapping DSA concepts [${(input.concepts ?? top.dsaConcepts).join(", ")}]. Goal: "${input.goal ?? "master DSA in real systems"}". Recommended project: "${top.title}" (${top.summary}). Explain in 3 concise sentences how each DSA concept powers a concrete component of this project and what invariant to watch out for.`;
        const aiRes = await this.aiClient.complete(systemPrompt, userPrompt, 240);
        if (aiRes?.output?.trim()) {
          aiExplanation = aiRes.output.trim();
          providerUsed = aiRes.provider ?? "ai-gateway";
        }
      } catch {
        // Keep deterministic explanation fallback
      }
    }

    return {
      version: DSA_PROJECT_MAPPING_VERSION,
      userId,
      recommended: {
        ...top,
        aiExplanation,
        providerUsed,
      },
      alternatives,
    };
  }

  async saveProjectBlueprint(
    userId: string,
    input: {
      slug?: string;
      title: string;
      level?: string;
      dsaConcepts?: string[];
      summary?: string;
      whyThisProject?: string;
      aiExplanation?: string;
      milestones?: string[];
      estimatedHours?: number;
    },
  ) {
    const catalogMatch = DSA_CONCEPT_PROJECT_CATALOG.find(
      (c) => c.slug === input.slug || c.title === input.title,
    );

    const slug =
      input.slug?.trim() ||
      catalogMatch?.slug ||
      input.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const title = input.title?.trim() || catalogMatch?.title || "Custom DSA Project";
    const level = input.level?.trim().toUpperCase() || catalogMatch?.level || "FOUNDATION";
    const dsaConcepts =
      input.dsaConcepts && input.dsaConcepts.length > 0
        ? input.dsaConcepts
        : catalogMatch?.dsaConcepts ?? ["Hash Map"];
    const summary =
      input.summary?.trim() || catalogMatch?.summary || "Applied DSA engineering project.";
    const whyThisProject =
      input.whyThisProject?.trim() ||
      catalogMatch?.whyThisProject ||
      "Connects algorithmic data structures to production architecture.";
    const aiExplanation =
      input.aiExplanation?.trim() ||
      buildDeterministicProjectExplanation({
        project: catalogMatch ?? {
          slug,
          title,
          level: level as "FOUNDATION" | "INTERMEDIATE" | "PRODUCTION",
          dsaConcepts,
          summary,
          whyThisProject,
          milestones: input.milestones ?? ["Design core data structures"],
          estimatedHours: input.estimatedHours ?? 6,
          realWorldUseCase: "Production system component",
        },
        concepts: dsaConcepts,
      });
    const milestones =
      input.milestones && input.milestones.length > 0
        ? input.milestones
        : catalogMatch?.milestones ?? ["Define core data structures", "Implement & benchmark"];
    const estimatedHours = input.estimatedHours ?? catalogMatch?.estimatedHours ?? 6;

    const blueprint = await this.prisma.dsaProjectBlueprint.create({
      data: {
        userId,
        slug,
        title,
        level,
        dsaConceptsJson: dsaConcepts as any,
        summary,
        whyThisProject,
        aiExplanation,
        milestonesJson: milestones as any,
        estimatedHours,
        status: "SAVED",
      },
    });

    return {
      version: DSA_PROJECT_MAPPING_VERSION,
      blueprint,
    };
  }

  // Day 62: Project Architecture
  async getProjectArchitecture(userId: string, slug: string) {
    const saved = await this.prisma.dsaProjectBlueprint.findFirst({
      where: { userId, slug },
      orderBy: { updatedAt: "desc" },
    });
    const architecture = buildProjectArchitecture(
      slug,
      (saved?.architectureJson as Record<string, unknown> | null) ?? null,
    );
    return {
      version: PROJECT_ARCHITECTURE_VERSION,
      architecture,
      savedBlueprintId: saved?.id ?? null,
    };
  }

  async saveProjectArchitecture(
    userId: string,
    slug: string,
    input: { overview?: string; customNotes?: string },
  ) {
    const base = buildProjectArchitecture(slug);
    const architectureJson = {
      overview: input.overview?.trim() || base.overview,
      customNotes: input.customNotes?.trim() || "",
      updatedAt: new Date().toISOString(),
    };

    const existing = await this.prisma.dsaProjectBlueprint.findFirst({
      where: { userId, slug },
      orderBy: { updatedAt: "desc" },
    });

    let blueprint;
    if (existing) {
      blueprint = await this.prisma.dsaProjectBlueprint.update({
        where: { id: existing.id },
        data: { architectureJson: architectureJson as any },
      });
    } else {
      const cat =
        DSA_CONCEPT_PROJECT_CATALOG.find((c) => c.slug === slug) ??
        DSA_CONCEPT_PROJECT_CATALOG[0];
      blueprint = await this.prisma.dsaProjectBlueprint.create({
        data: {
          userId,
          slug: cat.slug,
          title: cat.title,
          level: cat.level,
          dsaConceptsJson: cat.dsaConcepts as any,
          summary: cat.summary,
          whyThisProject: cat.whyThisProject,
          aiExplanation: base.overview,
          milestonesJson: cat.milestones as any,
          architectureJson: architectureJson as any,
          estimatedHours: cat.estimatedHours,
          status: "SAVED",
        },
      });
    }

    return {
      version: PROJECT_ARCHITECTURE_VERSION,
      architecture: buildProjectArchitecture(slug, architectureJson),
      blueprint,
    };
  }

  // Day 63: Project Builder
  async getBuilderSession(userId: string, slug: string) {
    const spec = getBuilderSpecForProject(slug);
    let session = await this.prisma.projectBuildSession.findUnique({
      where: { userId_projectSlug: { userId, projectSlug: spec.slug } },
    });

    if (!session) {
      const initialCode: Record<string, string> = {};
      for (const s of spec.steps) {
        initialCode[String(s.stepIndex)] = s.starterCode;
      }
      session = await this.prisma.projectBuildSession.create({
        data: {
          userId,
          projectSlug: spec.slug,
          title: spec.title,
          currentStep: 0,
          completedStepsJson: [] as any,
          codeByStepJson: initialCode as any,
          status: "IN_PROGRESS",
        },
      });
    }

    return {
      version: PROJECT_BUILDER_VERSION,
      spec,
      session,
    };
  }

  async saveBuilderCheckpoint(
    userId: string,
    slug: string,
    input: { stepIndex: number; code: string; markCompleted?: boolean },
  ) {
    const { spec, session } = await this.getBuilderSession(userId, slug);
    const codeByStep = {
      ...((session.codeByStepJson as Record<string, string>) ?? {}),
      [String(input.stepIndex)]: input.code,
    };
    const completedSet = new Set<number>(
      Array.isArray(session.completedStepsJson)
        ? (session.completedStepsJson as number[])
        : [],
    );
    if (input.markCompleted) {
      completedSet.add(input.stepIndex);
    }
    const completedSteps = Array.from(completedSet).sort((a, b) => a - b);
    const nextStep = Math.min(
      spec.steps.length - 1,
      input.markCompleted ? input.stepIndex + 1 : input.stepIndex,
    );
    const allDone = completedSteps.length >= spec.steps.length;

    const updated = await this.prisma.projectBuildSession.update({
      where: { id: session.id },
      data: {
        currentStep: nextStep,
        completedStepsJson: completedSteps as any,
        codeByStepJson: codeByStep as any,
        status: allDone ? "COMPLETED" : "IN_PROGRESS",
      },
    });

    return {
      version: PROJECT_BUILDER_VERSION,
      session: updated,
    };
  }

  async runAndReviewStep(
    userId: string,
    slug: string,
    input: { stepIndex: number; code: string },
  ) {
    const { spec, session } = await this.getBuilderSession(userId, slug);
    const stepSpec =
      spec.steps.find((s) => s.stepIndex === input.stepIndex) ?? spec.steps[0];
    const runResult = executeBuilderCode(input.code, stepSpec.sampleTestCode);

    let aiReview = buildDeterministicCodeReview({
      title: spec.title,
      stepTitle: stepSpec.title,
      code: input.code,
      runResult,
    });

    if (this.aiClient?.getRuntimeMetadata?.().configured) {
      try {
        const systemPrompt =
          "You are a concise senior engineer reviewing a developer's DSA project checkpoint.";
        const userPrompt = `Project: ${spec.title} (${stepSpec.title}). Tests passed: ${runResult.passed}. Code:\n${input.code.slice(0, 1200)}\nGive a 2-sentence review noting one strength and one improvement.`;
        const completion = await this.aiClient.complete(systemPrompt, userPrompt, 180);
        if (completion?.output?.trim()) {
          aiReview = {
            ...aiReview,
            summary: completion.output.trim(),
            providerUsed: completion.provider ?? "ai-gateway",
          };
        }
      } catch {
        // Keep deterministic review fallback
      }
    }

    const codeByStep = {
      ...((session.codeByStepJson as Record<string, string>) ?? {}),
      [String(stepSpec.stepIndex)]: input.code,
    };
    const completedSet = new Set<number>(
      Array.isArray(session.completedStepsJson)
        ? (session.completedStepsJson as number[])
        : [],
    );
    if (runResult.passed) {
      completedSet.add(stepSpec.stepIndex);
    }
    const completedSteps = Array.from(completedSet).sort((a, b) => a - b);

    const updated = await this.prisma.projectBuildSession.update({
      where: { id: session.id },
      data: {
        codeByStepJson: codeByStep as any,
        completedStepsJson: completedSteps as any,
        lastRunOutputJson: runResult as any,
        aiReviewJson: aiReview as any,
        status: completedSteps.length >= spec.steps.length ? "COMPLETED" : "IN_PROGRESS",
      },
    });

    return {
      version: PROJECT_BUILDER_VERSION,
      runResult,
      aiReview,
      session: updated,
    };
  }
}
