import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import { getPrismaClient } from "@algoarenaai/database";
import {
  ASSESSMENT_BUILDER_VERSION,
  ASSESSMENT_CONTROLS_VERSION,
  ASSESSMENT_RESULTS_VERSION,
  autoGradeAttemptAnswers,
  autoSelectQuestions,
  computeAssessmentAnalytics,
  computeAssessmentDistribution,
  DEFAULT_ALLOWED_LANGUAGES,
  DEFAULT_EXECUTION_RESTRICTIONS,
  defaultMinutesForDifficulty,
  defaultPointsForDifficulty,
  evaluateAssessmentAccess,
  exportAssessmentResultsCsv,
  slugifyAssessmentTitle,
  type AttemptQuestionAnswerInput,
  type AutoSelectRequest,
  type BankQuestionItem,
  type ExecutionRestrictions,
  type SelectedAssessmentQuestionInput,
} from "./assessments.utils.js";

export interface UpdateControlsInput {
  visibility?: "PUBLIC" | "PRIVATE" | "INVITE_ONLY";
  maxAttempts?: number;
  startsAt?: string | null;
  endsAt?: string | null;
  allowedLanguages?: string[];
  executionRestrictions?: Partial<ExecutionRestrictions>;
}

export interface UpsertAssessmentInput {
  title: string;
  description?: string;
  durationMinutes?: number;
  status?: "DRAFT" | "READY" | "ARCHIVED";
  targetDifficultyMix?: Record<string, number>;
  targetTopics?: string[];
  questions?: SelectedAssessmentQuestionInput[];
}

@Injectable()
export class AssessmentsService {
  private readonly prisma = getPrismaClient();

  async getQuestionBank(): Promise<{
    version: string;
    questions: BankQuestionItem[];
  }> {
    const [problems, sqlChallenges] = await Promise.all([
      this.prisma.problem.findMany({
        where: {
          status: "PUBLISHED",
          visibility: "PUBLIC",
          publishedVersionId: { not: null },
        },
        select: {
          id: true,
          slug: true,
          publishedVersion: {
            select: {
              title: true,
              difficulty: true,
              topics: {
                select: {
                  topic: {
                    select: {
                      slug: true,
                      name: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.sqlChallenge.findMany({
        where: { isPublished: true },
        select: {
          id: true,
          slug: true,
          title: true,
          difficulty: true,
          topic: true,
        },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    const dsaItems: BankQuestionItem[] = problems
      .filter((p) => p.publishedVersion)
      .map((p) => {
        const pv = p.publishedVersion!;
        const diff = String(pv.difficulty || "CORE").toUpperCase();
        return {
          id: p.id,
          questionType: "DSA",
          slug: p.slug,
          title: pv.title,
          difficulty: diff,
          topics: pv.topics.map((tl) => tl.topic.slug),
          defaultPoints: defaultPointsForDifficulty(diff),
          defaultEstimatedMinutes: defaultMinutesForDifficulty(diff),
        };
      });

    const sqlItems: BankQuestionItem[] = sqlChallenges.map((s) => {
      const diff = String(s.difficulty || "CORE").toUpperCase();
      return {
        id: s.id,
        questionType: "SQL",
        slug: s.slug,
        title: s.title,
        difficulty: diff,
        topics: [s.topic.toLowerCase()],
        defaultPoints: defaultPointsForDifficulty(diff),
        defaultEstimatedMinutes: defaultMinutesForDifficulty(diff),
      };
    });

    return {
      version: ASSESSMENT_BUILDER_VERSION,
      questions: [...dsaItems, ...sqlItems],
    };
  }

  async autoSelect(request: AutoSelectRequest) {
    const { questions } = await this.getQuestionBank();
    const selected = autoSelectQuestions(questions, request);
    const distribution = computeAssessmentDistribution(
      selected.map((q) => ({
        questionType: q.questionType,
        difficulty: q.difficulty,
        topics: q.topics,
        points: q.defaultPoints,
        estimatedMinutes: q.defaultEstimatedMinutes,
      })),
    );

    return {
      version: ASSESSMENT_BUILDER_VERSION,
      selected,
      distribution,
    };
  }

  async listAssessments(creatorId: string) {
    const assessments = await this.prisma.assessment.findMany({
      where: { creatorId },
      orderBy: { updatedAt: "desc" },
      include: {
        questions: {
          orderBy: { orderIndex: "asc" },
        },
      },
    });

    return {
      version: ASSESSMENT_BUILDER_VERSION,
      assessments: assessments.map((a) => ({
        id: a.id,
        slug: a.slug,
        title: a.title,
        description: a.description,
        durationMinutes: a.durationMinutes,
        status: a.status,
        totalPoints: a.totalPoints,
        questionCount: a.questions.length,
        distribution: computeAssessmentDistribution(
          a.questions.map((q) => ({
            questionType: q.questionType,
            difficulty: q.difficultySnapshot,
            topics: (q.topicsSnapshotJson as string[]) || [],
            points: q.points,
            estimatedMinutes: q.estimatedMinutes,
          })),
        ),
        updatedAt: a.updatedAt,
      })),
    };
  }

  private async resolveQuestionSnapshots(inputs: SelectedAssessmentQuestionInput[]) {
    if (!inputs || inputs.length === 0) return [];

    const { questions: bank } = await this.getQuestionBank();
    const bankByDsaId = new Map(
      bank.filter((b) => b.questionType === "DSA").map((b) => [b.id, b]),
    );
    const bankBySqlId = new Map(
      bank.filter((b) => b.questionType === "SQL").map((b) => [b.id, b]),
    );

    return inputs.map((item, idx) => {
      const bankItem =
        item.questionType === "SQL"
          ? item.sqlChallengeId
            ? bankBySqlId.get(item.sqlChallengeId)
            : undefined
          : item.problemId
          ? bankByDsaId.get(item.problemId)
          : undefined;

      if (!bankItem) {
        throw new BadRequestException(
          `Selected ${item.questionType} question at index ${idx} was not found in the published question bank.`,
        );
      }

      return {
        questionType: bankItem.questionType,
        problemId: bankItem.questionType === "DSA" ? bankItem.id : null,
        sqlChallengeId: bankItem.questionType === "SQL" ? bankItem.id : null,
        orderIndex: idx,
        points: item.points ?? bankItem.defaultPoints,
        estimatedMinutes: item.estimatedMinutes ?? bankItem.defaultEstimatedMinutes,
        titleSnapshot: bankItem.title,
        slugSnapshot: bankItem.slug,
        difficultySnapshot: bankItem.difficulty,
        topicsSnapshotJson: bankItem.topics,
      };
    });
  }

  async createAssessment(creatorId: string, input: UpsertAssessmentInput) {
    const title = input.title?.trim();
    if (!title) {
      throw new BadRequestException("Assessment title is required.");
    }

    const snapshots = await this.resolveQuestionSnapshots(input.questions ?? []);
    const totalPoints = snapshots.reduce((sum, q) => sum + q.points, 0);

    const created = await this.prisma.assessment.create({
      data: {
        creatorId,
        slug: slugifyAssessmentTitle(title),
        title,
        description: input.description?.trim() || null,
        durationMinutes: Math.max(10, Math.min(300, input.durationMinutes ?? 60)),
        status: input.status ?? "DRAFT",
        totalPoints,
        targetDifficultyMixJson: (input.targetDifficultyMix ?? {}) as any,
        targetTopicsJson: (input.targetTopics ?? []) as any,
        questions: {
          create: snapshots as any,
        },
      },
      include: {
        questions: {
          orderBy: { orderIndex: "asc" },
        },
      },
    });

    return this.formatAssessmentDetail(created);
  }

  async getAssessmentById(id: string, creatorId: string) {
    const assessment = await this.prisma.assessment.findFirst({
      where: { id, creatorId },
      include: {
        questions: {
          orderBy: { orderIndex: "asc" },
        },
      },
    });

    if (!assessment) {
      throw new NotFoundException(`Assessment "${id}" not found.`);
    }

    return this.formatAssessmentDetail(assessment);
  }

  async updateAssessment(
    id: string,
    creatorId: string,
    input: Partial<UpsertAssessmentInput>,
  ) {
    const existing = await this.prisma.assessment.findFirst({
      where: { id, creatorId },
    });

    if (!existing) {
      throw new NotFoundException(`Assessment "${id}" not found.`);
    }

    let totalPoints = existing.totalPoints;
    let snapshots: Awaited<ReturnType<typeof this.resolveQuestionSnapshots>> | undefined;

    if (input.questions !== undefined) {
      snapshots = await this.resolveQuestionSnapshots(input.questions);
      totalPoints = snapshots.reduce((sum, q) => sum + q.points, 0);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (snapshots !== undefined) {
        await tx.assessmentQuestion.deleteMany({
          where: { assessmentId: id },
        });
      }

      return tx.assessment.update({
        where: { id },
        data: {
          ...(input.title !== undefined ? { title: input.title.trim() } : {}),
          ...(input.description !== undefined
            ? { description: input.description?.trim() || null }
            : {}),
          ...(input.durationMinutes !== undefined
            ? { durationMinutes: Math.max(10, Math.min(300, input.durationMinutes)) }
            : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.targetDifficultyMix !== undefined
            ? { targetDifficultyMixJson: input.targetDifficultyMix as any }
            : {}),
          ...(input.targetTopics !== undefined
            ? { targetTopicsJson: input.targetTopics as any }
            : {}),
          totalPoints,
          ...(snapshots !== undefined
            ? {
                questions: {
                  create: snapshots as any,
                },
              }
            : {}),
        },
        include: {
          questions: {
            orderBy: { orderIndex: "asc" },
          },
        },
      });
    });

    return this.formatAssessmentDetail(updated);
  }

  async deleteAssessment(id: string, creatorId: string) {
    const existing = await this.prisma.assessment.findFirst({
      where: { id, creatorId },
    });

    if (!existing) {
      throw new NotFoundException(`Assessment "${id}" not found.`);
    }

    await this.prisma.assessment.delete({ where: { id } });
    return { deleted: true, id };
  }

  // --- Day 52: Assessment Controls ---

  async updateControls(
    id: string,
    creatorId: string,
    input: UpdateControlsInput,
  ) {
    const existing = await this.prisma.assessment.findFirst({
      where: { id, creatorId },
    });

    if (!existing) {
      throw new NotFoundException(`Assessment "${id}" not found.`);
    }

    const startsAtDate =
      input.startsAt === null
        ? null
        : input.startsAt
        ? new Date(input.startsAt)
        : existing.startsAt;
    const endsAtDate =
      input.endsAt === null
        ? null
        : input.endsAt
        ? new Date(input.endsAt)
        : existing.endsAt;

    if (startsAtDate && endsAtDate && endsAtDate <= startsAtDate) {
      throw new BadRequestException("End window must be after start window.");
    }

    const currentRestrictions =
      (existing.executionRestrictionsJson as unknown as ExecutionRestrictions) ||
      DEFAULT_EXECUTION_RESTRICTIONS;

    const mergedRestrictions: ExecutionRestrictions = {
      ...DEFAULT_EXECUTION_RESTRICTIONS,
      ...currentRestrictions,
      ...(input.executionRestrictions ?? {}),
    };

    const updated = await this.prisma.assessment.update({
      where: { id },
      data: {
        ...(input.visibility ? { visibility: input.visibility } : {}),
        ...(input.maxAttempts !== undefined
          ? { maxAttempts: Math.max(1, Math.min(20, input.maxAttempts)) }
          : {}),
        ...(input.startsAt !== undefined ? { startsAt: startsAtDate } : {}),
        ...(input.endsAt !== undefined ? { endsAt: endsAtDate } : {}),
        ...(input.allowedLanguages !== undefined
          ? { allowedLanguagesJson: input.allowedLanguages as any }
          : {}),
        ...(input.executionRestrictions !== undefined
          ? { executionRestrictionsJson: mergedRestrictions as any }
          : {}),
      },
      include: {
        questions: {
          orderBy: { orderIndex: "asc" },
        },
      },
    });

    return this.formatAssessmentDetail(updated);
  }

  async listInvitations(id: string, creatorId: string) {
    const existing = await this.prisma.assessment.findFirst({
      where: { id, creatorId },
    });

    if (!existing) {
      throw new NotFoundException(`Assessment "${id}" not found.`);
    }

    const invitations = await this.prisma.assessmentInvitation.findMany({
      where: { assessmentId: id },
      orderBy: { createdAt: "desc" },
    });

    return {
      version: ASSESSMENT_CONTROLS_VERSION,
      invitations,
    };
  }

  async createInvitation(
    id: string,
    creatorId: string,
    input: { email: string; expiresAt?: string | null },
  ) {
    const existing = await this.prisma.assessment.findFirst({
      where: { id, creatorId },
    });

    if (!existing) {
      throw new NotFoundException(`Assessment "${id}" not found.`);
    }

    const normalizedEmail = input.email?.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      throw new BadRequestException("Valid candidate email is required.");
    }

    const token = randomBytes(16).toString("hex");
    const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;

    const invitation = await this.prisma.assessmentInvitation.upsert({
      where: {
        assessmentId_email: {
          assessmentId: id,
          email: normalizedEmail,
        },
      },
      create: {
        assessmentId: id,
        email: normalizedEmail,
        inviteToken: token,
        status: "PENDING",
        expiresAt,
      },
      update: {
        inviteToken: token,
        status: "PENDING",
        expiresAt,
      },
    });

    return {
      version: ASSESSMENT_CONTROLS_VERSION,
      invitation,
    };
  }

  async revokeInvitation(id: string, invitationId: string, creatorId: string) {
    const existing = await this.prisma.assessment.findFirst({
      where: { id, creatorId },
    });

    if (!existing) {
      throw new NotFoundException(`Assessment "${id}" not found.`);
    }

    const updated = await this.prisma.assessmentInvitation.update({
      where: { id: invitationId },
      data: { status: "REVOKED" },
    });

    return {
      version: ASSESSMENT_CONTROLS_VERSION,
      invitation: updated,
    };
  }

  async checkAccess(
    id: string,
    userId: string,
    userEmail: string,
    inviteToken?: string,
  ) {
    const assessment = await this.prisma.assessment.findUnique({
      where: { id },
      include: {
        invitations: true,
        attempts: {
          where: { userId },
          orderBy: { attemptNumber: "desc" },
        },
      },
    });

    if (!assessment) {
      throw new NotFoundException(`Assessment "${id}" not found.`);
    }

    const now = new Date();
    const isCreator = assessment.creatorId === userId;
    const hasValidInvitation = assessment.invitations.some((inv) => {
      if (inv.status === "REVOKED") return false;
      if (inv.expiresAt && now > inv.expiresAt) return false;
      if (inviteToken && inv.inviteToken === inviteToken) return true;
      return inv.email.toLowerCase() === userEmail.toLowerCase();
    });

    const activeAttempt = assessment.attempts.find((a) => a.status === "IN_PROGRESS");
    const completedCount = assessment.attempts.filter(
      (a) => a.status !== "IN_PROGRESS",
    ).length;

    const evaluation = evaluateAssessmentAccess({
      visibility: assessment.visibility,
      status: assessment.status,
      maxAttempts: assessment.maxAttempts,
      startsAt: assessment.startsAt,
      endsAt: assessment.endsAt,
      isCreator,
      hasValidInvitation,
      completedAttemptsCount: completedCount,
      hasActiveAttempt: Boolean(activeAttempt),
      now,
    });

    return {
      version: ASSESSMENT_CONTROLS_VERSION,
      ...evaluation,
      attemptsUsed: completedCount,
      maxAttempts: assessment.maxAttempts,
      activeAttemptId: activeAttempt?.id ?? null,
      controls: {
        visibility: assessment.visibility,
        startsAt: assessment.startsAt,
        endsAt: assessment.endsAt,
        allowedLanguages:
          (assessment.allowedLanguagesJson as string[]) ||
          DEFAULT_ALLOWED_LANGUAGES,
        executionRestrictions:
          (assessment.executionRestrictionsJson as unknown as ExecutionRestrictions) ||
          DEFAULT_EXECUTION_RESTRICTIONS,
      },
    };
  }

  async startAttempt(
    id: string,
    userId: string,
    userEmail: string,
    inviteToken?: string,
  ) {
    const access = await this.checkAccess(id, userId, userEmail, inviteToken);
    if (!access.allowed) {
      throw new ForbiddenException(access.message);
    }

    if (access.activeAttemptId) {
      const active = await this.prisma.assessmentAttempt.findUnique({
        where: { id: access.activeAttemptId },
      });
      return {
        version: ASSESSMENT_CONTROLS_VERSION,
        resumed: true,
        attempt: active,
        controls: access.controls,
      };
    }

    const attempt = await this.prisma.assessmentAttempt.create({
      data: {
        assessmentId: id,
        userId,
        attemptNumber: access.attemptsUsed + 1,
        status: "IN_PROGRESS",
      },
    });

    if (inviteToken) {
      await this.prisma.assessmentInvitation
        .updateMany({
          where: { assessmentId: id, inviteToken, status: "PENDING" },
          data: { status: "ACCEPTED" },
        })
        .catch(() => {});
    }

    return {
      version: ASSESSMENT_CONTROLS_VERSION,
      resumed: false,
      attempt,
      controls: access.controls,
    };
  }

  // --- Day 53: Assessment Results & Grading ---

  async submitAttempt(
    assessmentId: string,
    attemptId: string,
    userId: string,
    input: { answers?: AttemptQuestionAnswerInput[]; tabSwitchCount?: number },
  ) {
    const attempt = await this.prisma.assessmentAttempt.findFirst({
      where: { id: attemptId, assessmentId, userId },
      include: {
        assessment: {
          include: {
            questions: { orderBy: { orderIndex: "asc" } },
          },
        },
      },
    });

    if (!attempt) {
      throw new NotFoundException(`Attempt "${attemptId}" not found.`);
    }

    const graded = autoGradeAttemptAnswers(
      attempt.assessment.questions,
      input.answers ?? [],
    );

    const updated = await this.prisma.assessmentAttempt.update({
      where: { id: attemptId },
      data: {
        status: "SUBMITTED",
        submittedAt: new Date(),
        autoScore: graded.autoScore,
        totalScore: graded.autoScore + attempt.manualScore,
        gradingStatus: "AUTO_GRADED",
        tabSwitchCount: input.tabSwitchCount ?? attempt.tabSwitchCount,
        answersJson: {
          rawAnswers: input.answers ?? [],
          breakdown: graded.breakdown,
        } as any,
      },
    });

    return {
      version: ASSESSMENT_RESULTS_VERSION,
      attempt: updated,
      grading: graded,
    };
  }

  async manualGradeAttempt(
    assessmentId: string,
    attemptId: string,
    creatorId: string,
    input: { manualScore: number; reviewerNote?: string },
  ) {
    const assessment = await this.prisma.assessment.findFirst({
      where: { id: assessmentId, creatorId },
    });

    if (!assessment) {
      throw new NotFoundException(`Assessment "${assessmentId}" not found.`);
    }

    const attempt = await this.prisma.assessmentAttempt.findFirst({
      where: { id: attemptId, assessmentId },
    });

    if (!attempt) {
      throw new NotFoundException(`Attempt "${attemptId}" not found.`);
    }

    const manualScore = Number(input.manualScore) || 0;
    const totalScore = Math.max(0, attempt.autoScore + manualScore);

    const updated = await this.prisma.assessmentAttempt.update({
      where: { id: attemptId },
      data: {
        manualScore,
        totalScore,
        gradingStatus: "MANUAL_REVIEWED",
        reviewerNote: input.reviewerNote?.trim() || null,
        gradedAt: new Date(),
      },
    });

    return {
      version: ASSESSMENT_RESULTS_VERSION,
      attempt: updated,
    };
  }

  async getAssessmentResults(assessmentId: string, creatorId: string) {
    const assessment = await this.prisma.assessment.findFirst({
      where: { id: assessmentId, creatorId },
      include: {
        questions: { orderBy: { orderIndex: "asc" } },
        attempts: {
          orderBy: { createdAt: "desc" },
          include: {
            user: {
              select: { id: true, email: true, displayName: true },
            },
          },
        },
      },
    });

    if (!assessment) {
      throw new NotFoundException(`Assessment "${assessmentId}" not found.`);
    }

    const analytics = computeAssessmentAnalytics(
      assessment.totalPoints,
      assessment.attempts,
    );

    const candidateReports = assessment.attempts.map((a) => ({
      attemptId: a.id,
      userId: a.user.id,
      candidateEmail: a.user.email,
      candidateUsername: a.user.displayName,
      attemptNumber: a.attemptNumber,
      status: a.status,
      gradingStatus: a.gradingStatus,
      autoScore: a.autoScore,
      manualScore: a.manualScore,
      totalScore: a.totalScore,
      maxPossibleScore: assessment.totalPoints,
      percentage:
        assessment.totalPoints > 0
          ? Math.round((a.totalScore / assessment.totalPoints) * 100)
          : 0,
      tabSwitchCount: a.tabSwitchCount,
      reviewerNote: a.reviewerNote,
      startedAt: a.startedAt,
      submittedAt: a.submittedAt,
      gradedAt: a.gradedAt,
      answers: a.answersJson,
    }));

    return {
      version: ASSESSMENT_RESULTS_VERSION,
      assessmentId: assessment.id,
      assessmentTitle: assessment.title,
      totalPoints: assessment.totalPoints,
      analytics,
      candidateReports,
    };
  }

  async exportResults(
    assessmentId: string,
    creatorId: string,
    format: "csv" | "json" = "csv",
  ) {
    const results = await this.getAssessmentResults(assessmentId, creatorId);

    if (format === "json") {
      return {
        format: "json",
        filename: `${assessmentId}-results.json`,
        content: JSON.stringify(results, null, 2),
      };
    }

    const csv = exportAssessmentResultsCsv(
      results.assessmentTitle,
      results.candidateReports.map((r) => ({
        candidateEmail: r.candidateEmail,
        attemptNumber: r.attemptNumber,
        status: r.status,
        gradingStatus: r.gradingStatus,
        autoScore: r.autoScore,
        manualScore: r.manualScore,
        totalScore: r.totalScore,
        tabSwitchCount: r.tabSwitchCount,
        submittedAt: r.submittedAt ? new Date(r.submittedAt).toISOString() : null,
      })),
    );

    return {
      format: "csv",
      filename: `${assessmentId}-results.csv`,
      content: csv,
    };
  }

  private formatAssessmentDetail(assessment: {
    id: string;
    slug: string;
    title: string;
    description: string | null;
    durationMinutes: number;
    status: string;
    totalPoints: number;
    targetDifficultyMixJson: unknown;
    targetTopicsJson: unknown;
    visibility: string;
    maxAttempts: number;
    startsAt: Date | null;
    endsAt: Date | null;
    allowedLanguagesJson: unknown;
    executionRestrictionsJson: unknown;
    createdAt: Date;
    updatedAt: Date;
    questions: Array<{
      id: string;
      questionType: string;
      problemId: string | null;
      sqlChallengeId: string | null;
      orderIndex: number;
      points: number;
      estimatedMinutes: number;
      titleSnapshot: string;
      slugSnapshot: string;
      difficultySnapshot: string;
      topicsSnapshotJson: unknown;
    }>;
  }) {
    const formattedQuestions = assessment.questions.map((q) => ({
      id: q.id,
      questionType: q.questionType as "DSA" | "SQL",
      problemId: q.problemId,
      sqlChallengeId: q.sqlChallengeId,
      orderIndex: q.orderIndex,
      points: q.points,
      estimatedMinutes: q.estimatedMinutes,
      title: q.titleSnapshot,
      slug: q.slugSnapshot,
      difficulty: q.difficultySnapshot,
      topics: (q.topicsSnapshotJson as string[]) || [],
    }));

    const distribution = computeAssessmentDistribution(formattedQuestions);

    return {
      version: ASSESSMENT_BUILDER_VERSION,
      assessment: {
        id: assessment.id,
        slug: assessment.slug,
        title: assessment.title,
        description: assessment.description,
        durationMinutes: assessment.durationMinutes,
        status: assessment.status,
        totalPoints: assessment.totalPoints,
        targetDifficultyMix: assessment.targetDifficultyMixJson,
        targetTopics: assessment.targetTopicsJson,
        controls: {
          visibility: assessment.visibility,
          maxAttempts: assessment.maxAttempts,
          startsAt: assessment.startsAt,
          endsAt: assessment.endsAt,
          allowedLanguages:
            (assessment.allowedLanguagesJson as string[]) ||
            DEFAULT_ALLOWED_LANGUAGES,
          executionRestrictions:
            (assessment.executionRestrictionsJson as unknown as ExecutionRestrictions) ||
            DEFAULT_EXECUTION_RESTRICTIONS,
        },
        createdAt: assessment.createdAt,
        updatedAt: assessment.updatedAt,
        questions: formattedQuestions,
      },
      distribution,
      preview: {
        title: assessment.title,
        description: assessment.description,
        durationMinutes: assessment.durationMinutes,
        totalPoints: assessment.totalPoints,
        questionCount: formattedQuestions.length,
        recommendedMinutes: distribution.estimatedTotalMinutes,
        durationFit:
          distribution.estimatedTotalMinutes <= assessment.durationMinutes
            ? "BALANCED"
            : "TIGHT",
        sections: formattedQuestions.map((q, idx) => ({
          stepNumber: idx + 1,
          title: q.title,
          questionType: q.questionType,
          difficulty: q.difficulty,
          points: q.points,
          estimatedMinutes: q.estimatedMinutes,
        })),
      },
    };
  }
}
