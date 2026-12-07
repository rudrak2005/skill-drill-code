import { createHash } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DatabaseService } from "../../database/database.service.js";
import { INITIAL_COMPANIES, SIMULATION_TEMPLATES } from "./company-bank.constants.js";
import { INITIAL_COMPANY_QUESTIONS } from "./company-bank.seed.js";

export function computeQuestionContentHash(title: string, statement: string): string {
  const normalized = `${title.trim().toLowerCase()}::${statement.trim().toLowerCase().replace(/\s+/g, " ")}`;
  return createHash("sha256").update(normalized).digest("hex");
}

export function validateAuthorizedSourceUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new BadRequestException("Invalid sourceUrl format.");
  }
  if (parsed.protocol !== "https:") {
    throw new BadRequestException("Only HTTPS source URLs are permitted.");
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.startsWith("127.") ||
    host.startsWith("10.") ||
    host.startsWith("192.168.") ||
    host === "169.254.169.254"
  ) {
    throw new BadRequestException("Private or local network source URLs are forbidden.");
  }
  return parsed.toString();
}

@Injectable()
export class CompanyBankService {
  private seeded = false;

  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async ensureSeeded(): Promise<void> {
    if (this.seeded) return;
    const companyCount = await this.database.client.company.count();
    if (companyCount === 0) {
      for (const comp of INITIAL_COMPANIES) {
        await this.database.client.company.upsert({
          where: { slug: comp.slug },
          update: {},
          create: {
            slug: comp.slug,
            name: comp.name,
            industry: comp.industry,
            headquarters: comp.headquarters,
            description: comp.description,
          },
        });
      }
    }

    const qCount = await this.database.client.companyQuestion.count();
    if (qCount === 0) {
      const companies = await this.database.client.company.findMany();
      const companyBySlug = new Map(companies.map((c) => [c.slug, c.id]));
      const engChallenges = await this.database.client.engineeringChallenge.findMany({
        select: { id: true, slug: true },
      });
      const engBySlug = new Map(engChallenges.map((e) => [e.slug, e.id]));

      for (const q of INITIAL_COMPANY_QUESTIONS) {
        const companyId = companyBySlug.get(q.companySlug);
        if (!companyId) continue;
        const contentHash = computeQuestionContentHash(q.title, q.questionStatement);
        await this.database.client.companyQuestion.upsert({
          where: { companyId_contentHash: { companyId, contentHash } },
          update: {},
          create: {
            companyId,
            linkedEngineeringChallengeId: q.linkedEngineeringSlug
              ? (engBySlug.get(q.linkedEngineeringSlug) ?? null)
              : null,
            jobRole: q.jobRole,
            experienceLevel: q.experienceLevel,
            interviewType: q.interviewType,
            campusType: q.campusType,
            interviewYear: q.interviewYear,
            roundNumber: q.roundNumber,
            roundType: q.roundType,
            category: q.category,
            difficulty: q.difficulty,
            title: q.title,
            questionStatement: q.questionStatement,
            constraintsText: q.constraintsText,
            examplesJson: q.examples,
            expectedSkillsJson: q.expectedSkills,
            sourceType: q.sourceType,
            attribution: q.attribution,
            verificationStatus: q.verificationStatus,
            lastVerifiedAt: new Date(),
            isPublished: true,
            contentHash,
          },
        });
      }
    }

    this.seeded = true;
  }

  async listCompanies() {
    await this.ensureSeeded();
    const companies = await this.database.client.company.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: { questions: { where: { isPublished: true } } },
        },
      },
    });
    return companies;
  }

  async createCompany(input: {
    slug: string;
    name: string;
    industry?: string;
    headquarters?: string;
    description: string;
  }) {
    const slug = input.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-");
    if (!slug || !input.name.trim()) {
      throw new BadRequestException("Company slug and name are required.");
    }
    const existing = await this.database.client.company.findFirst({
      where: { OR: [{ slug }, { name: input.name.trim() }] },
    });
    if (existing) {
      throw new ConflictException("Company already exists.");
    }
    return this.database.client.company.create({
      data: {
        slug,
        name: input.name.trim(),
        industry: input.industry?.trim() || "Technology",
        headquarters: input.headquarters?.trim() || null,
        description: input.description.trim(),
      },
    });
  }

  async listQuestions(query: {
    companySlug?: string;
    role?: string;
    experienceLevel?: string;
    interviewYear?: number;
    roundNumber?: number;
    category?: string;
    difficulty?: string;
    interviewType?: string;
    campusType?: string;
    verificationStatus?: string;
    search?: string;
    page?: number;
    limit?: number;
    includeUnpublished?: boolean;
    userId?: string;
  }) {
    await this.ensureSeeded();
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 20));
    const where: Record<string, unknown> = {};

    if (!query.includeUnpublished) {
      where.isPublished = true;
    }
    if (query.companySlug) {
      where.company = { slug: query.companySlug };
    }
    if (query.role?.trim()) {
      where.jobRole = { contains: query.role.trim(), mode: "insensitive" };
    }
    if (query.experienceLevel) where.experienceLevel = query.experienceLevel;
    if (query.interviewYear) where.interviewYear = Number(query.interviewYear);
    if (query.roundNumber) where.roundNumber = Number(query.roundNumber);
    if (query.category) where.category = query.category;
    if (query.difficulty) where.difficulty = query.difficulty;
    if (query.interviewType) where.interviewType = query.interviewType;
    if (query.campusType) where.campusType = query.campusType;
    if (query.verificationStatus) where.verificationStatus = query.verificationStatus;
    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { questionStatement: { contains: q, mode: "insensitive" } },
        { roundType: { contains: q, mode: "insensitive" } },
      ];
    }

    const [items, total] = await Promise.all([
      this.database.client.companyQuestion.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ interviewYear: "desc" }, { roundNumber: "asc" }, { createdAt: "desc" }],
        include: {
          company: { select: { id: true, slug: true, name: true } },
          ...(query.userId
            ? {
                bookmarks: { where: { userId: query.userId }, select: { id: true } },
                progress: { where: { userId: query.userId }, select: { status: true } },
              }
            : {}),
        },
      }),
      this.database.client.companyQuestion.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async createQuestion(
    actorUserId: string,
    input: {
      companyId: string;
      linkedProblemId?: string;
      linkedEngineeringChallengeId?: string;
      jobRole: string;
      experienceLevel?: string;
      interviewType?: string;
      campusType?: string;
      interviewYear?: number;
      roundNumber?: number;
      roundType: string;
      category: string;
      difficulty?: string;
      title: string;
      questionStatement: string;
      constraintsText?: string;
      examples?: Array<{ input: string; output: string }>;
      expectedSkills?: string[];
      sourceUrl?: string;
      sourceType?: string;
      attribution?: string;
      verificationStatus?: string;
    },
  ) {
    const company = await this.database.client.company.findUnique({
      where: { id: input.companyId },
    });
    if (!company) throw new NotFoundException("Company not found.");

    const safeUrl = validateAuthorizedSourceUrl(input.sourceUrl);
    const contentHash = computeQuestionContentHash(input.title, input.questionStatement);

    const dup = await this.database.client.companyQuestion.findUnique({
      where: { companyId_contentHash: { companyId: input.companyId, contentHash } },
    });
    if (dup) {
      throw new ConflictException("Duplicate question detected for this company.");
    }

    return this.database.client.companyQuestion.create({
      data: {
        companyId: input.companyId,
        linkedProblemId: input.linkedProblemId || null,
        linkedEngineeringChallengeId: input.linkedEngineeringChallengeId || null,
        jobRole: input.jobRole.trim(),
        experienceLevel: (input.experienceLevel ?? "ENTRY") as never,
        interviewType: (input.interviewType ?? "FULL_TIME") as never,
        campusType: (input.campusType ?? "OFF_CAMPUS") as never,
        interviewYear: input.interviewYear ?? new Date().getFullYear(),
        roundNumber: input.roundNumber ?? 1,
        roundType: input.roundType.trim(),
        category: input.category as never,
        difficulty: (input.difficulty ?? "CORE") as never,
        title: input.title.trim(),
        questionStatement: input.questionStatement.trim(),
        constraintsText: input.constraintsText?.trim() || null,
        examplesJson: input.examples ?? [],
        expectedSkillsJson: input.expectedSkills ?? [],
        sourceUrl: safeUrl,
        sourceType: (input.sourceType ?? "ADMIN_CREATED") as never,
        attribution: input.attribution?.trim() || null,
        verificationStatus: (input.verificationStatus ?? "UNVERIFIED") as never,
        isPublished: false,
        contentHash,
        createdById: actorUserId,
      },
      include: { company: true },
    });
  }

  async bulkImportQuestions(
    actorUserId: string,
    companyId: string,
    questions: Array<{
      jobRole: string;
      roundType: string;
      category: string;
      title: string;
      questionStatement: string;
      sourceUrl?: string;
      sourceType?: string;
      attribution?: string;
    }>,
  ) {
    let created = 0;
    let skippedDuplicates = 0;
    for (const q of questions.slice(0, 100)) {
      try {
        await this.createQuestion(actorUserId, {
          companyId,
          ...q,
          verificationStatus:
            q.sourceType === "PUBLIC_CANDIDATE_REPORT" ? "CANDIDATE_REPORTED" : "UNVERIFIED",
        });
        created++;
      } catch (err) {
        if (err instanceof ConflictException) {
          skippedDuplicates++;
        } else {
          throw err;
        }
      }
    }
    return { created, skippedDuplicates };
  }

  async verifyQuestion(
    questionId: string,
    reviewerId: string,
    newStatus:
      | "UNVERIFIED"
      | "CANDIDATE_REPORTED"
      | "SOURCE_VERIFIED"
      | "ADMIN_REVIEWED"
      | "OUTDATED"
      | "DISPUTED",
    notes?: string,
  ) {
    const question = await this.database.client.companyQuestion.findUnique({
      where: { id: questionId },
    });
    if (!question) throw new NotFoundException("Question not found.");

    const [audit, updated] = await this.database.client.$transaction([
      this.database.client.companyQuestionVerification.create({
        data: {
          questionId,
          reviewerId,
          previousStatus: question.verificationStatus,
          newStatus,
          notes: notes ?? null,
        },
      }),
      this.database.client.companyQuestion.update({
        where: { id: questionId },
        data: {
          verificationStatus: newStatus,
          lastVerifiedAt: new Date(),
        },
      }),
    ]);

    return { audit, question: updated };
  }

  async publishQuestion(questionId: string) {
    const question = await this.database.client.companyQuestion.findUnique({
      where: { id: questionId },
    });
    if (!question) throw new NotFoundException("Question not found.");
    if (
      question.verificationStatus === "UNVERIFIED" ||
      question.verificationStatus === "DISPUTED"
    ) {
      throw new ForbiddenException(
        "Question must be reviewed/verified before publication.",
      );
    }
    return this.database.client.companyQuestion.update({
      where: { id: questionId },
      data: { isPublished: true },
    });
  }

  async toggleBookmark(userId: string, questionId: string) {
    const existing = await this.database.client.companyQuestionBookmark.findUnique({
      where: { userId_questionId: { userId, questionId } },
    });
    if (existing) {
      await this.database.client.companyQuestionBookmark.delete({ where: { id: existing.id } });
      return { bookmarked: false };
    }
    await this.database.client.companyQuestionBookmark.create({
      data: { userId, questionId },
    });
    return { bookmarked: true };
  }

  async updateProgress(
    userId: string,
    questionId: string,
    status: "TODO" | "ATTEMPTED" | "SOLVED",
  ) {
    const question = await this.database.client.companyQuestion.findUnique({
      where: { id: questionId },
      select: { id: true, companyId: true },
    });
    if (!question) throw new NotFoundException("Question not found.");

    return this.database.client.companyQuestionProgress.upsert({
      where: { userId_questionId: { userId, questionId } },
      update: { status },
      create: {
        userId,
        companyId: question.companyId,
        questionId,
        status,
      },
    });
  }

  async getDashboardSummary(userId: string) {
    await this.ensureSeeded();
    const [companies, progressRows, bookmarksCount, simulations] = await Promise.all([
      this.database.client.company.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        include: {
          _count: { select: { questions: { where: { isPublished: true } } } },
        },
      }),
      this.database.client.companyQuestionProgress.findMany({
        where: { userId },
        include: { question: { select: { category: true, companyId: true } } },
      }),
      this.database.client.companyQuestionBookmark.count({ where: { userId } }),
      this.database.client.companyMockSimulation.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { company: { select: { slug: true, name: true } } },
      }),
    ]);

    const solvedCount = progressRows.filter((p) => p.status === "SOLVED").length;
    const attemptedCount = progressRows.filter((p) => p.status === "ATTEMPTED").length;

    return {
      totalCompanies: companies.length,
      solvedCount,
      attemptedCount,
      bookmarksCount,
      simulations,
      simulationTemplates: SIMULATION_TEMPLATES,
    };
  }

  async startSimulation(
    userId: string,
    companySlug: string,
    templateId: string,
  ) {
    const company = await this.database.client.company.findUnique({
      where: { slug: companySlug },
    });
    if (!company) throw new NotFoundException("Company not found.");

    const template =
      SIMULATION_TEMPLATES.find((t) => t.id === templateId) ?? SIMULATION_TEMPLATES[0];

    return this.database.client.companyMockSimulation.create({
      data: {
        userId,
        companyId: company.id,
        title: `${company.name}-Style ${template.label}`,
        roundSequenceJson: template.rounds as unknown as object,
        currentRoundIndex: 0,
        status: "ACTIVE",
      },
      include: { company: true },
    });
  }

  async advanceSimulation(userId: string, simulationId: string, complete = false) {
    const sim = await this.database.client.companyMockSimulation.findUnique({
      where: { id: simulationId },
    });
    if (!sim || sim.userId !== userId) {
      throw new NotFoundException("Simulation not found.");
    }
    const rounds = Array.isArray(sim.roundSequenceJson) ? sim.roundSequenceJson : [];
    const nextIndex = Math.min(rounds.length, sim.currentRoundIndex + 1);
    const isDone = complete || nextIndex >= rounds.length;

    return this.database.client.companyMockSimulation.update({
      where: { id: simulationId },
      data: {
        currentRoundIndex: isDone ? rounds.length : nextIndex,
        status: isDone ? "COMPLETED" : "ACTIVE",
        ...(isDone ? { completedAt: new Date() } : {}),
      },
    });
  }
}
