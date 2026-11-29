import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import {
  computePassportAchievements,
  computePassportOverallScore,
  generateShareSlug,
  generateVerificationCode,
  PASSPORT_VISIBILITY_VERSION,
  SKILL_PASSPORT_VERSION,
  type PassportCertificate,
  type PassportInterviewPracticeInput,
  type PassportLanguageStat,
  type PassportProjectInput,
} from "./passport.utils.js";

@Injectable()
export class PassportService {
  private readonly prisma = getPrismaClient();

  async getUserPassport(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        displayName: true,
        email: true,
        profile: {
          select: { bio: true, githubUrl: true, linkedinUrl: true, websiteUrl: true },
        },
        skillPassport: true,
      },
    });

    if (!user) {
      throw new NotFoundException("User not found.");
    }

    const [
      problemSubmissions,
      topicMasteries,
      sqlAccepted,
      dbmsMastered,
      contestRegistrations,
      contestSubmissions,
      roadmap,
      assessmentAttempts,
    ] = await Promise.all([
      this.prisma.problemSubmission.findMany({
        where: { userId },
        select: { problemId: true, language: true, verdict: true },
      }),
      this.prisma.userTopicMastery.findMany({
        where: { userId },
        orderBy: { masteryScore: "desc" },
        include: { topic: { select: { slug: true, name: true } } },
      }),
      this.prisma.sqlSubmission.findMany({
        where: { userId, verdict: "ACCEPTED" },
        select: { challengeId: true },
      }),
      this.prisma.dbmsScenarioAttempt.findMany({
        where: { userId, isCorrect: true },
        select: { scenarioId: true },
      }),
      this.prisma.contestRegistration.count({ where: { userId } }),
      this.prisma.contestSubmission.count({ where: { userId } }),
      this.prisma.userRoadmap.findUnique({
        where: { userId },
        select: { readinessScore: true, targetRole: true },
      }),
      this.prisma.assessmentAttempt.findMany({
        where: { userId, status: { not: "IN_PROGRESS" } },
        include: {
          assessment: { select: { title: true, totalPoints: true } },
        },
        orderBy: { submittedAt: "desc" },
      }),
    ]);

    // 1. DSA
    const solvedProblemIds = new Set(
      problemSubmissions.filter((s) => s.verdict === "ACCEPTED").map((s) => s.problemId),
    );
    const avgTopicMastery =
      topicMasteries.length > 0
        ? Math.round(
            topicMasteries.reduce((sum, t) => sum + t.masteryScore, 0) /
              topicMasteries.length,
          )
        : 0;

    // 2. Languages
    const langMap = new Map<string, { total: number; accepted: number }>();
    for (const sub of problemSubmissions) {
      const lang = sub.language || "unknown";
      const cur = langMap.get(lang) || { total: 0, accepted: 0 };
      cur.total += 1;
      if (sub.verdict === "ACCEPTED") cur.accepted += 1;
      langMap.set(lang, cur);
    }
    const languages: PassportLanguageStat[] = Array.from(langMap.entries())
      .map(([language, st]) => ({
        language,
        submissions: st.total,
        accepted: st.accepted,
        acceptanceRatePercent: st.total > 0 ? Math.round((st.accepted / st.total) * 100) : 0,
      }))
      .sort((a, b) => b.accepted - a.accepted);

    // 3. SQL & DBMS
    const sqlSolvedCount = new Set(sqlAccepted.map((s) => s.challengeId)).size;
    const dbmsMasteredCount = new Set(dbmsMastered.map((d) => d.scenarioId)).size;

    // 4. Projects & Interview Practice
    const projects =
      (user.skillPassport?.projectsJson as unknown as PassportProjectInput[]) || [];
    const interviewPractice =
      (user.skillPassport?.interviewPracticeJson as unknown as PassportInterviewPracticeInput[]) ||
      [];

    // 5. Assessments
    const assessmentPercents = assessmentAttempts.map((a) =>
      a.assessment.totalPoints > 0
        ? Math.round((a.totalScore / a.assessment.totalPoints) * 100)
        : 0,
    );
    const avgAssessmentScorePercent =
      assessmentPercents.length > 0
        ? Math.round(
            assessmentPercents.reduce((s, p) => s + p, 0) / assessmentPercents.length,
          )
        : 0;

    const interviewReadinessScore = roadmap?.readinessScore ?? 0;

    const snapshotInput = {
      dsaSolvedCount: solvedProblemIds.size,
      avgTopicMastery,
      languages,
      sqlSolvedCount,
      dbmsMasteredCount,
      contestsParticipated: contestRegistrations,
      projectsCount: projects.length,
      interviewReadinessScore,
      assessmentsCompletedCount: assessmentAttempts.length,
      avgAssessmentScorePercent,
    };

    const { overallScore, tierLabel } = computePassportOverallScore(snapshotInput);
    const achievements = computePassportAchievements(snapshotInput);
    const certificates =
      (user.skillPassport?.certificatesJson as unknown as PassportCertificate[]) || [];
    const shareSlug =
      user.skillPassport?.shareSlug || generateShareSlug(user.displayName);
    const verificationCode =
      user.skillPassport?.verificationCode || generateVerificationCode();

    const snapshot = {
      dsa: {
        solvedCount: solvedProblemIds.size,
        totalSubmissions: problemSubmissions.length,
        avgTopicMastery,
        topTopics: topicMasteries.slice(0, 5).map((t) => ({
          slug: t.topic.slug,
          name: t.topic.name,
          masteryScore: Math.round(t.masteryScore),
        })),
      },
      languages,
      sqlDbms: {
        sqlChallengesSolved: sqlSolvedCount,
        dbmsScenariosMastered: dbmsMasteredCount,
      },
      contests: {
        contestsJoined: contestRegistrations,
        contestSubmissions,
      },
      projects,
      interviewPractice: {
        targetRole: roadmap?.targetRole ?? "Full Stack / SDE",
        readinessScore: Math.round(interviewReadinessScore),
        sessions: interviewPractice,
      },
      assessments: {
        completedCount: assessmentAttempts.length,
        averageScorePercent: avgAssessmentScorePercent,
        recent: assessmentAttempts.slice(0, 5).map((a) => ({
          id: a.id,
          title: a.assessment.title,
          totalScore: a.totalScore,
          maxPoints: a.assessment.totalPoints,
          submittedAt: a.submittedAt,
        })),
      },
    };

    const passport = await this.prisma.skillPassport.upsert({
      where: { userId },
      create: {
        userId,
        headline: user.skillPassport?.headline || "Software & Algorithms Engineer",
        summaryBio: user.profile?.bio || null,
        isPublic: user.skillPassport?.isPublic ?? false,
        shareSlug,
        verificationCode,
        projectsJson: projects as any,
        interviewPracticeJson: interviewPractice as any,
        achievementsJson: achievements as any,
        certificatesJson: certificates as any,
        snapshotJson: snapshot as any,
        overallScore,
        lastSyncedAt: new Date(),
      },
      update: {
        shareSlug,
        verificationCode,
        achievementsJson: achievements as any,
        snapshotJson: snapshot as any,
        overallScore,
        lastSyncedAt: new Date(),
      },
    });

    return {
      version: SKILL_PASSPORT_VERSION,
      identity: {
        username: user.displayName,
        email: user.email,
        headline: passport.headline,
        summaryBio: passport.summaryBio,
        githubUrl: user.profile?.githubUrl ?? null,
        linkedinUrl: user.profile?.linkedinUrl ?? null,
        websiteUrl: user.profile?.websiteUrl ?? null,
      },
      visibility: {
        isPublic: passport.isPublic,
        shareSlug: passport.shareSlug,
        verificationCode: passport.verificationCode,
      },
      overallScore,
      tierLabel,
      lastSyncedAt: passport.lastSyncedAt,
      achievements,
      certificates,
      pillars: snapshot,
    };
  }

  // --- Day 55: Passport Visibility, Verification & Certificates ---

  async updateVisibilityAndCredentials(
    userId: string,
    input: {
      isPublic?: boolean;
      shareSlug?: string;
      certificates?: PassportCertificate[];
    },
  ) {
    const existing = await this.prisma.skillPassport.findUnique({
      where: { userId },
    });

    if (!existing) {
      await this.getUserPassport(userId);
    }

    let cleanedSlug: string | undefined;
    if (input.shareSlug !== undefined) {
      cleanedSlug = input.shareSlug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "");
      if (!cleanedSlug || cleanedSlug.length < 3) {
        throw new BadRequestException("Share slug must be at least 3 characters.");
      }
    }

    await this.prisma.skillPassport.update({
      where: { userId },
      data: {
        ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
        ...(cleanedSlug ? { shareSlug: cleanedSlug } : {}),
        ...(input.certificates !== undefined
          ? { certificatesJson: input.certificates as any }
          : {}),
      },
    });

    return this.getUserPassport(userId);
  }

  async getPublicPassportBySlug(shareSlug: string) {
    const passport = await this.prisma.skillPassport.findUnique({
      where: { shareSlug },
      include: {
        user: {
          select: {
            displayName: true,
            profile: {
              select: { githubUrl: true, linkedinUrl: true, websiteUrl: true },
            },
          },
        },
      },
    });

    if (!passport || !passport.isPublic) {
      throw new NotFoundException("Public Skill Passport not found or is set to private.");
    }

    return {
      version: PASSPORT_VISIBILITY_VERSION,
      identity: {
        username: passport.user.displayName,
        headline: passport.headline,
        summaryBio: passport.summaryBio,
        githubUrl: passport.user.profile?.githubUrl ?? null,
        linkedinUrl: passport.user.profile?.linkedinUrl ?? null,
        websiteUrl: passport.user.profile?.websiteUrl ?? null,
      },
      verificationCode: passport.verificationCode,
      overallScore: passport.overallScore,
      lastSyncedAt: passport.lastSyncedAt,
      achievements: passport.achievementsJson ?? [],
      certificates: passport.certificatesJson ?? [],
      pillars: passport.snapshotJson,
    };
  }

  async verifyPassportByCode(code: string) {
    const cleanCode = code.trim().toUpperCase();
    const passport = await this.prisma.skillPassport.findUnique({
      where: { verificationCode: cleanCode },
      include: {
        user: {
          select: { displayName: true },
        },
      },
    });

    if (!passport) {
      return {
        verified: false,
        verificationCode: cleanCode,
        message: "No Skill Passport found matching this verification code.",
      };
    }

    const achievements = (passport.achievementsJson as unknown as Array<{ earned: boolean }>) || [];
    const certificates = (passport.certificatesJson as unknown as Array<unknown>) || [];

    return {
      verified: true,
      verificationCode: passport.verificationCode,
      holderName: passport.user.displayName,
      headline: passport.headline,
      overallScore: passport.overallScore,
      isPublic: passport.isPublic,
      shareSlug: passport.isPublic ? passport.shareSlug : null,
      earnedAchievementsCount: achievements.filter((a) => a.earned).length,
      certificatesCount: certificates.length,
      lastSyncedAt: passport.lastSyncedAt,
    };
  }

  async updatePortfolio(
    userId: string,
    input: {
      headline?: string;
      summaryBio?: string;
      projects?: PassportProjectInput[];
      interviewPractice?: PassportInterviewPracticeInput[];
    },
  ) {
    const existing = await this.prisma.skillPassport.findUnique({
      where: { userId },
    });

    if (!existing) {
      await this.getUserPassport(userId);
    }

    await this.prisma.skillPassport.update({
      where: { userId },
      data: {
        ...(input.headline !== undefined ? { headline: input.headline.trim() } : {}),
        ...(input.summaryBio !== undefined
          ? { summaryBio: input.summaryBio.trim() || null }
          : {}),
        ...(input.projects !== undefined ? { projectsJson: input.projects as any } : {}),
        ...(input.interviewPractice !== undefined
          ? { interviewPracticeJson: input.interviewPractice as any }
          : {}),
      },
    });

    return this.getUserPassport(userId);
  }
}
