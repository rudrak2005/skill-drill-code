import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import {
  RECRUITER_VERSION,
  RECRUITER_WORKFLOW_VERSION,
  computeOrgAnalytics,
  generateAssessmentInviteCode,
  generateCandidateInviteToken,
  permissionsForRole,
  type RecruiterRole,
} from "./recruiter.utils.js";

@Injectable()
export class RecruiterService {
  private readonly prisma = getPrismaClient();

  async getRecruiterWorkspace(userId: string) {
    const org = await this.prisma.recruiterOrg.findFirst({
      where: { ownerId: userId },
      include: {
        members: { orderBy: { createdAt: "asc" } },
        assessments: { orderBy: { createdAt: "desc" } },
      },
    });

    return {
      version: RECRUITER_VERSION,
      org,
    };
  }

  async createOrUpdateOrg(
    userId: string,
    email: string,
    input: { name: string; domain?: string },
  ) {
    const name = input.name?.trim();
    if (!name) throw new BadRequestException("Organization name is required.");
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const domain = input.domain?.trim() || `${slug}.com`;

    let org = await this.prisma.recruiterOrg.findFirst({
      where: { ownerId: userId },
    });

    if (org) {
      org = await this.prisma.recruiterOrg.update({
        where: { id: org.id },
        data: { name, domain },
      });
    } else {
      org = await this.prisma.recruiterOrg.create({
        data: {
          ownerId: userId,
          name,
          slug: `${slug}-${Date.now().toString().slice(-4)}`,
          domain,
          planTier: "STARTER",
        },
      });
      await this.prisma.recruiterMember.create({
        data: {
          orgId: org.id,
          userId,
          email: email.toLowerCase(),
          role: "ADMIN",
          permissionsJson: permissionsForRole("ADMIN") as any,
        },
      });
    }

    return this.getRecruiterWorkspace(userId);
  }

  async addOrgMember(
    userId: string,
    input: { email: string; role?: RecruiterRole },
  ) {
    const org = await this.prisma.recruiterOrg.findFirst({
      where: { ownerId: userId },
    });
    if (!org) throw new NotFoundException("Create your recruiter organization first.");

    const email = input.email?.trim().toLowerCase();
    if (!email) throw new BadRequestException("Member email is required.");
    const role: RecruiterRole =
      input.role === "ADMIN" || input.role === "REVIEWER" ? input.role : "RECRUITER";

    const member = await this.prisma.recruiterMember.upsert({
      where: { orgId_email: { orgId: org.id, email } },
      update: {
        role,
        permissionsJson: permissionsForRole(role) as any,
      },
      create: {
        orgId: org.id,
        email,
        role,
        permissionsJson: permissionsForRole(role) as any,
      },
    });

    return {
      version: RECRUITER_VERSION,
      member,
    };
  }

  async searchCandidates(filters: { q?: string; minScore?: number }) {
    const minScore = Number(filters.minScore) || 0;
    const q = filters.q?.trim().toLowerCase();

    const passports = await this.prisma.skillPassport.findMany({
      where: {
        overallScore: { gte: minScore },
      },
      include: {
        user: { select: { id: true, email: true } },
      },
      orderBy: { overallScore: "desc" },
      take: 25,
    });

    const filtered = passports.filter((p) => {
      if (!q) return true;
      const email = p.user?.email?.toLowerCase() ?? "";
      const slug = p.shareSlug?.toLowerCase() ?? "";
      return email.includes(q) || slug.includes(q);
    });

    return {
      version: RECRUITER_VERSION,
      candidates: filtered.map((p) => ({
        userId: p.userId,
        displayName: p.user?.email ?? "Candidate",
        overallScore: p.overallScore,
        verificationCode: p.verificationCode,
        shareSlug: p.shareSlug,
        isPublic: p.isPublic,
        headline: p.headline,
      })),
    };
  }

  async createRecruiterAssessment(
    userId: string,
    input: {
      title: string;
      roleTitle?: string;
      skills?: string[];
      difficulty?: string;
      durationMinutes?: number;
    },
  ) {
    const org = await this.prisma.recruiterOrg.findFirst({
      where: { ownerId: userId },
    });
    if (!org) throw new NotFoundException("Create your recruiter organization first.");

    const title = input.title?.trim();
    if (!title) throw new BadRequestException("Assessment title is required.");

    const assessment = await this.prisma.recruiterAssessment.create({
      data: {
        orgId: org.id,
        createdById: userId,
        title,
        roleTitle: input.roleTitle?.trim() || "Software Engineer",
        skillsJson: (Array.isArray(input.skills) && input.skills.length > 0
          ? input.skills
          : ["DSA", "System Design"]) as any,
        difficulty: input.difficulty?.trim().toUpperCase() || "CORE",
        durationMinutes: Math.max(15, Math.min(180, Number(input.durationMinutes) || 60)),
        inviteCode: generateAssessmentInviteCode(),
      },
    });

    return {
      version: RECRUITER_VERSION,
      assessment,
    };
  }

  // Day 80: Recruiter Workflow (Invites, Results, Shortlist, Pipeline, Audit Trail & Org Analytics)
  async getWorkflowDashboard(userId: string) {
    const org = await this.prisma.recruiterOrg.findFirst({
      where: { ownerId: userId },
    });
    if (!org) {
      return {
        version: RECRUITER_WORKFLOW_VERSION,
        pipeline: [],
        auditLogs: [],
        analytics: computeOrgAnalytics([]),
      };
    }

    const [pipeline, auditLogs] = await Promise.all([
      this.prisma.recruiterCandidatePipeline.findMany({
        where: { orgId: org.id },
        orderBy: { updatedAt: "desc" },
      }),
      this.prisma.recruiterAuditLog.findMany({
        where: { orgId: org.id },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
    ]);

    return {
      version: RECRUITER_WORKFLOW_VERSION,
      pipeline,
      auditLogs,
      analytics: computeOrgAnalytics(pipeline),
    };
  }

  async inviteCandidate(
    userId: string,
    actorEmail: string,
    input: { candidateEmail: string; candidateName?: string; assessmentId?: string },
  ) {
    const org = await this.prisma.recruiterOrg.findFirst({
      where: { ownerId: userId },
    });
    if (!org) throw new NotFoundException("Create your recruiter organization first.");

    const candidateEmail = input.candidateEmail?.trim().toLowerCase();
    if (!candidateEmail) throw new BadRequestException("Candidate email is required.");

    const entry = await this.prisma.recruiterCandidatePipeline.create({
      data: {
        orgId: org.id,
        assessmentId: input.assessmentId || null,
        candidateEmail,
        candidateName: input.candidateName?.trim() || candidateEmail.split("@")[0],
        stage: "INVITED",
        shortlisted: false,
        inviteToken: generateCandidateInviteToken(),
      },
    });

    await this.prisma.recruiterAuditLog.create({
      data: {
        orgId: org.id,
        actorId: userId,
        actorEmail,
        action: "INVITED_CANDIDATE",
        target: candidateEmail,
        metadataJson: { inviteToken: entry.inviteToken } as any,
      },
    });

    return {
      version: RECRUITER_WORKFLOW_VERSION,
      candidate: entry,
    };
  }

  async updatePipelineStage(
    pipelineId: string,
    userId: string,
    actorEmail: string,
    input: { stage?: string; score?: number; shortlisted?: boolean; notes?: string },
  ) {
    const entry = await this.prisma.recruiterCandidatePipeline.findUnique({
      where: { id: pipelineId },
      include: { org: true },
    });
    if (!entry || entry.org.ownerId !== userId) {
      throw new NotFoundException(`Pipeline candidate "${pipelineId}" not found.`);
    }

    const nextStage = input.stage?.trim().toUpperCase() || entry.stage;
    const nextShortlisted =
      typeof input.shortlisted === "boolean"
        ? input.shortlisted
        : nextStage === "SHORTLISTED" || nextStage === "INTERVIEW_SCHEDULED" || nextStage === "OFFER"
        ? true
        : entry.shortlisted;

    const updated = await this.prisma.recruiterCandidatePipeline.update({
      where: { id: entry.id },
      data: {
        stage: nextStage,
        ...(typeof input.score === "number" ? { score: input.score } : {}),
        shortlisted: nextShortlisted,
        ...(typeof input.notes === "string" ? { notes: input.notes } : {}),
      },
    });

    await this.prisma.recruiterAuditLog.create({
      data: {
        orgId: entry.orgId,
        actorId: userId,
        actorEmail,
        action: `STAGE_${nextStage}`,
        target: entry.candidateEmail,
        metadataJson: {
          score: updated.score,
          shortlisted: updated.shortlisted,
        } as any,
      },
    });

    return {
      version: RECRUITER_WORKFLOW_VERSION,
      candidate: updated,
    };
  }
}
