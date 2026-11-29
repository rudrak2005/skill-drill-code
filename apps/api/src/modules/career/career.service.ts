import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import {
  CAREER_VERSION,
  SEED_JOB_POSTINGS,
  computeJobSkillMatch,
  filterJobPostings,
  isJobExpired,
} from "./career.utils.js";

const ALLOWED_STATUSES = new Set([
  "SAVED",
  "APPLIED",
  "INTERVIEWING",
  "OFFER",
  "REJECTED",
]);

@Injectable()
export class CareerService {
  private readonly prisma = getPrismaClient();

  private async ensureSeedJobs() {
    const count = await this.prisma.jobPosting.count();
    if (count > 0) return;

    const now = Date.now();
    await this.prisma.jobPosting.createMany({
      data: SEED_JOB_POSTINGS.map((j) => ({
        slug: j.slug,
        title: j.title,
        company: j.company,
        roleType: j.roleType,
        location: j.location,
        workMode: j.workMode,
        skillsJson: j.skills as any,
        salaryRange: j.salaryRange,
        applyUrl: j.applyUrl,
        expiresAt: new Date(now + j.daysUntilExpiry * 86_400_000),
        isActive: true,
      })),
      skipDuplicates: true,
    });
  }

  // Day 76: Job Board
  async listJobs(
    userId: string,
    filters: {
      q?: string;
      roleType?: string;
      location?: string;
      workMode?: string;
      skill?: string;
    },
  ) {
    await this.ensureSeedJobs();
    const allJobs = await this.prisma.jobPosting.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
    });

    const filtered = filterJobPostings(allJobs, filters);
    const apps = await this.prisma.jobApplication.findMany({
      where: { userId },
    });
    const appByJobId = new Map(apps.map((a) => [a.jobId, a]));

    return {
      version: CAREER_VERSION,
      jobs: filtered.map((job) => {
        const app = appByJobId.get(job.id);
        return {
          ...job,
          isExpired: isJobExpired(job.expiresAt),
          applicationStatus: app?.status ?? null,
          applicationId: app?.id ?? null,
        };
      }),
    };
  }

  // Day 77: Refresh expired job postings
  async refreshExpiredJobs() {
    const nextExpiry = new Date(Date.now() + 30 * 86_400_000);
    const res = await this.prisma.jobPosting.updateMany({
      where: { expiresAt: { lt: new Date() } },
      data: { expiresAt: nextExpiry, isActive: true },
    });
    return {
      version: CAREER_VERSION,
      refreshedCount: res.count,
      nextExpiry: nextExpiry.toISOString(),
    };
  }

  // Day 77: Applications Tracker
  async listApplications(userId: string) {
    const applications = await this.prisma.jobApplication.findMany({
      where: { userId },
      include: { job: true },
      orderBy: { updatedAt: "desc" },
    });

    return {
      version: CAREER_VERSION,
      applications: applications.map((a) => ({
        ...a,
        isJobExpired: isJobExpired(a.job.expiresAt),
      })),
    };
  }

  async upsertApplication(
    userId: string,
    input: { jobId: string; status?: string; notes?: string },
  ) {
    const job = await this.prisma.jobPosting.findUnique({
      where: { id: input.jobId },
    });
    if (!job) {
      throw new NotFoundException(`Job "${input.jobId}" not found.`);
    }

    const status = (input.status ?? "SAVED").toUpperCase();
    if (!ALLOWED_STATUSES.has(status)) {
      throw new BadRequestException(`Invalid application status "${status}".`);
    }

    const existing = await this.prisma.jobApplication.findUnique({
      where: { userId_jobId: { userId, jobId: job.id } },
    });

    const appliedAt =
      status === "APPLIED"
        ? existing?.appliedAt ?? new Date()
        : existing?.appliedAt ?? null;

    const application = await this.prisma.jobApplication.upsert({
      where: { userId_jobId: { userId, jobId: job.id } },
      update: {
        status,
        ...(typeof input.notes === "string" ? { notes: input.notes } : {}),
        appliedAt,
      },
      create: {
        userId,
        jobId: job.id,
        status,
        notes: input.notes ?? "",
        appliedAt,
      },
      include: { job: true },
    });

    return {
      version: CAREER_VERSION,
      application,
    };
  }

  async deleteApplication(id: string, userId: string) {
    const app = await this.prisma.jobApplication.findFirst({
      where: { id, userId },
    });
    if (!app) {
      throw new NotFoundException(`Application "${id}" not found.`);
    }
    await this.prisma.jobApplication.delete({ where: { id: app.id } });
    return {
      version: CAREER_VERSION,
      deletedId: id,
    };
  }

  // Day 78: Skill Gap -> Job Match + Skill Passport Linkage
  async analyzeSkillMatch(userId: string, jobId: string) {
    const job = await this.prisma.jobPosting.findUnique({ where: { id: jobId } });
    if (!job) throw new NotFoundException(`Job "${jobId}" not found.`);

    const p: any = this.prisma;
    const safeCount = async (fn: (() => Promise<number>) | undefined) => {
      if (!fn) return 0;
      try {
        return await fn();
      } catch {
        return 0;
      }
    };

    const [
      passport,
      dsaCount,
      sqlCount,
      dbmsCount,
      designCount,
      projectCount,
    ] = await Promise.all([
      p.skillPassport?.findUnique({ where: { userId } }).catch(() => null),
      safeCount(() => p.problemSubmission?.count({ where: { userId, verdict: "ACCEPTED" } })),
      safeCount(() => p.sqlSubmission?.count({ where: { userId, verdict: "ACCEPTED" } })),
      safeCount(() => p.dbmsScenarioAttempt?.count({ where: { userId } })),
      safeCount(() => p.systemDesignCanvas?.count({ where: { userId } })),
      safeCount(() => p.dsaProjectBlueprint?.count({ where: { userId } })),
    ]);

    const currentSkills: string[] = [];
    if (dsaCount > 0) currentSkills.push("DSA", "TypeScript", "Node.js");
    if (sqlCount > 0) currentSkills.push("SQL", "PostgreSQL");
    if (dbmsCount > 0) currentSkills.push("DBMS", "Indexing");
    if (designCount > 0) currentSkills.push("System Design", "Distributed Systems", "Redis", "Caching");
    if (projectCount > 0) currentSkills.push("React", "Next.js", "Concurrency");

    const requiredSkills = (job.skillsJson as string[]) ?? [];
    const evalRes = computeJobSkillMatch({
      requiredSkills,
      currentSkills,
      passportOverallScore: passport?.overallScore ?? null,
    });

    const snapshot = await this.prisma.jobSkillGapSnapshot.create({
      data: {
        userId,
        jobId: job.id,
        matchPercent: evalRes.matchPercent,
        requiredSkillsJson: requiredSkills as any,
        currentSkillsJson: currentSkills as any,
        missingSkillsJson: evalRes.missingSkills as any,
        recommendationsJson: evalRes.recommendations as any,
        passportLinked: Boolean(passport),
      },
    });

    return {
      version: CAREER_VERSION,
      job: { id: job.id, title: job.title, company: job.company },
      passport: passport
        ? {
            overallScore: passport.overallScore,
            verificationCode: passport.verificationCode,
            shareSlug: passport.shareSlug,
          }
        : null,
      match: evalRes,
      snapshot,
    };
  }
}
