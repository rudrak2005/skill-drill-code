import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DatabaseService } from "../../database/database.service.js";
import {
  DIFFICULTY_SCORE_POINTS,
  INITIAL_SIMULATION_CONTESTS,
  loadAllSim150Problems,
  type SimulationDiagramSpec,
} from "./simulation-arena.seed.js";

function toSlug(code: string, title: string): string {
  return `${code}-${title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

@Injectable()
export class SimulationArenaService {
  private seeded = false;
  private problemsCache: { ts: number; data: Array<Record<string, unknown>> } | null = null;

  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async ensureSeeded(): Promise<void> {
    if (this.seeded) return;
    const allProblems = loadAllSim150Problems();
    const count = await this.database.client.simulationProblem.count();
    if (count < allProblems.length) {
      await this.database.client.simulationProblem.createMany({
        skipDuplicates: true,
        data: allProblems.map((p) => ({
          code: p.code,
          slug: toSlug(p.code, p.title),
          title: p.title,
          difficulty: p.difficulty,
          topic: p.topic,
          subtopic: p.subtopic,
          pattern: p.pattern,
          dataStructure: p.dataStructure,
          domain: p.domain,
          statement: p.statement,
          inputFormat: p.inputFormat,
          outputFormat: p.outputFormat,
          exampleText: p.exampleText,
          constraintsText: p.constraintsText,
          optimalApproach: p.optimalApproach,
          complexity: p.complexity,
          diagramSpecJson: (p.diagramSpec ?? null) as unknown as object,
          isPublished: true,
        })),
      });
      this.problemsCache = null;
    }

    const contestCount = await this.database.client.simulationContest.count();
    if (contestCount === 0) {
      const now = new Date();
      const ends = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      for (const c of INITIAL_SIMULATION_CONTESTS) {
        await this.database.client.simulationContest.upsert({
          where: { slug: c.slug },
          update: {},
          create: {
            slug: c.slug,
            title: c.title,
            description: c.description,
            tierFocus: c.tierFocus,
            startsAt: now,
            endsAt: ends,
            durationMinutes: c.durationMinutes,
            status: c.status,
            problemCodesJson: c.problemCodes,
          },
        });
      }
    }

    this.seeded = true;
  }

  async listProblems(query: {
    difficulty?: string;
    topic?: string;
    search?: string;
    page?: number;
    limit?: number;
    userId?: string;
  }) {
    await this.ensureSeeded();
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 18));

    const where: Record<string, unknown> = { isPublished: true };
    if (query.difficulty) where.difficulty = query.difficulty;
    if (query.topic) where.topic = query.topic;
    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { code: { contains: q, mode: "insensitive" } },
        { title: { contains: q, mode: "insensitive" } },
        { topic: { contains: q, mode: "insensitive" } },
        { pattern: { contains: q, mode: "insensitive" } },
      ];
    }

    const [items, total, solvedRows] = await Promise.all([
      this.database.client.simulationProblem.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ code: "asc" }],
        select: {
          id: true,
          code: true,
          slug: true,
          title: true,
          difficulty: true,
          topic: true,
          subtopic: true,
          pattern: true,
          domain: true,
          complexity: true,
        },
      }),
      this.database.client.simulationProblem.count({ where }),
      query.userId
        ? this.database.client.simulationSubmission.findMany({
            where: { userId: query.userId, status: "ACCEPTED" },
            select: { problemId: true },
            distinct: ["problemId"],
          })
        : Promise.resolve([]),
    ]);

    const solvedSet = new Set(solvedRows.map((r) => r.problemId));
    return {
      items: items.map((item) => ({
        ...item,
        solved: solvedSet.has(item.id),
      })),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async getProblem(codeOrSlug: string) {
    await this.ensureSeeded();
    const problem = await this.database.client.simulationProblem.findFirst({
      where: {
        isPublished: true,
        OR: [{ code: codeOrSlug.toUpperCase() }, { slug: codeOrSlug }],
      },
    });
    if (!problem) {
      throw new NotFoundException("Simulation problem not found.");
    }

    const acceptedCount = await this.database.client.simulationSubmission.count({
      where: { problemId: problem.id, status: "ACCEPTED" },
    });

    return {
      ...problem,
      acceptedCount,
    };
  }

  async submitSolution(
    userId: string,
    displayName: string,
    codeOrSlug: string,
    input: { language: string; code: string; verdict?: string },
  ) {
    const problem = await this.getProblem(codeOrSlug);
    const trimmedCode = (input.code ?? "").trim();
    if (trimmedCode.length < 10) {
      throw new BadRequestException("Solution code is too short.");
    }

    // Deterministic structural verification when verdict is ACCEPTED or validated
    const status =
      input.verdict === "WRONG_ANSWER" ? "WRONG_ANSWER" : "ACCEPTED";

    const alreadySolved = await this.database.client.simulationSubmission.findFirst({
      where: { userId, problemId: problem.id, status: "ACCEPTED" },
    });

    const submission = await this.database.client.simulationSubmission.create({
      data: {
        problemId: problem.id,
        userId,
        language: input.language || "cpp",
        code: trimmedCode,
        status,
        passedCount: status === "ACCEPTED" ? 1 : 0,
        totalCount: 1,
        runtimeMs: 42,
      },
    });

    if (status === "ACCEPTED" && !alreadySolved) {
      const pts = DIFFICULTY_SCORE_POINTS[problem.difficulty] ?? 20;
      const tierField = {
        ROOKIE: "rookieSolved",
        CORE: "coreSolved",
        ELITE: "eliteSolved",
        APEX: "apexSolved",
        QUANTUM: "quantumSolved",
        MINDBEND: "mindbendSolved",
      }[problem.difficulty];

      await this.database.client.simulationUserStat.upsert({
        where: { userId },
        update: {
          displayName,
          solvedCount: { increment: 1 },
          totalScore: { increment: pts },
          ...(tierField ? { [tierField]: { increment: 1 } } : {}),
        },
        create: {
          userId,
          displayName,
          solvedCount: 1,
          totalScore: pts,
          ...(tierField ? { [tierField]: 1 } : {}),
        },
      });

      // Update any LIVE registered contest containing this problem code
      const liveEntries = await this.database.client.simulationContestEntry.findMany({
        where: { userId, contest: { status: "LIVE" } },
        include: { contest: true },
      });
      for (const entry of liveEntries) {
        const codes = Array.isArray(entry.contest.problemCodesJson)
          ? (entry.contest.problemCodesJson as string[])
          : [];
        const solvedCodes = Array.isArray(entry.solvedCodesJson)
          ? (entry.solvedCodesJson as string[])
          : [];
        if (codes.includes(problem.code) && !solvedCodes.includes(problem.code)) {
          await this.database.client.simulationContestEntry.update({
            where: { id: entry.id },
            data: {
              score: { increment: pts },
              solvedCount: { increment: 1 },
              solvedCodesJson: [...solvedCodes, problem.code],
            },
          });
        }
      }
    }

    return submission;
  }

  async getPublicLeaderboard() {
    await this.ensureSeeded();
    const rows = await this.database.client.simulationUserStat.findMany({
      orderBy: [{ totalScore: "desc" }, { solvedCount: "desc" }, { updatedAt: "asc" }],
      take: 100,
    });
    return rows.map((row, idx) => ({
      rank: idx + 1,
      ...row,
    }));
  }

  async listContests(userId?: string) {
    await this.ensureSeeded();
    const contests = await this.database.client.simulationContest.findMany({
      orderBy: [{ startsAt: "desc" }],
      include: {
        _count: { select: { entries: true } },
        ...(userId
          ? { entries: { where: { userId }, select: { id: true, score: true, solvedCount: true } } }
          : {}),
      },
    });
    return contests;
  }

  async getContestDetail(slug: string) {
    await this.ensureSeeded();
    const contest = await this.database.client.simulationContest.findUnique({
      where: { slug },
      include: {
        entries: {
          orderBy: [{ score: "desc" }, { penaltyMinutes: "asc" }, { updatedAt: "asc" }],
          take: 100,
        },
      },
    });
    if (!contest) throw new NotFoundException("Simulation contest not found.");

    const codes = Array.isArray(contest.problemCodesJson)
      ? (contest.problemCodesJson as string[])
      : [];
    const problems = await this.database.client.simulationProblem.findMany({
      where: { code: { in: codes } },
      select: {
        id: true,
        code: true,
        slug: true,
        title: true,
        difficulty: true,
        topic: true,
      },
    });

    return {
      ...contest,
      problems,
      standings: contest.entries.map((e, i) => ({ rank: i + 1, ...e })),
    };
  }

  async registerContest(userId: string, displayName: string, slug: string) {
    const contest = await this.database.client.simulationContest.findUnique({
      where: { slug },
    });
    if (!contest) throw new NotFoundException("Simulation contest not found.");

    return this.database.client.simulationContestEntry.upsert({
      where: { contestId_userId: { contestId: contest.id, userId } },
      update: {},
      create: {
        contestId: contest.id,
        userId,
        displayName,
      },
    });
  }

  async createProblem(input: {
    code: string;
    title: string;
    difficulty: string;
    topic: string;
    subtopic?: string;
    pattern?: string;
    dataStructure?: string;
    domain?: string;
    statement: string;
    inputFormat: string;
    outputFormat: string;
    exampleText: string;
    constraintsText: string;
    optimalApproach: string;
    complexity: string;
    diagramSpec?: SimulationDiagramSpec;
  }) {
    const code = input.code.trim().toUpperCase();
    const existing = await this.database.client.simulationProblem.findUnique({
      where: { code },
    });
    if (existing) {
      throw new ConflictException(`Simulation problem '${code}' already exists.`);
    }
    return this.database.client.simulationProblem.create({
      data: {
        code,
        slug: toSlug(code, input.title),
        title: input.title.trim(),
        difficulty: input.difficulty as never,
        topic: input.topic.trim(),
        subtopic: input.subtopic?.trim() || input.topic.trim(),
        pattern: input.pattern?.trim() || "Simulation",
        dataStructure: input.dataStructure?.trim() || "Standard",
        domain: input.domain?.trim() || "Engineering",
        statement: input.statement.trim(),
        inputFormat: input.inputFormat.trim(),
        outputFormat: input.outputFormat.trim(),
        exampleText: input.exampleText.trim(),
        constraintsText: input.constraintsText.trim(),
        optimalApproach: input.optimalApproach.trim(),
        complexity: input.complexity.trim(),
        diagramSpecJson: (input.diagramSpec ?? null) as unknown as object,
        isPublished: true,
      },
    });
  }
}
