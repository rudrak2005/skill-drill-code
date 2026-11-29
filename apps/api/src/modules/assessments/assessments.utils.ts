export const ASSESSMENT_BUILDER_VERSION = "day51-assessment-builder-v1";

export interface BankQuestionItem {
  id: string;
  questionType: "DSA" | "SQL";
  slug: string;
  title: string;
  difficulty: string;
  topics: string[];
  defaultPoints: number;
  defaultEstimatedMinutes: number;
}

export interface SelectedAssessmentQuestionInput {
  questionType: "DSA" | "SQL";
  problemId?: string;
  sqlChallengeId?: string;
  points?: number;
  estimatedMinutes?: number;
}

export interface DistributionSummary {
  totalQuestions: number;
  totalPoints: number;
  estimatedTotalMinutes: number;
  byDifficulty: Array<{ difficulty: string; count: number; percent: number }>;
  byTopic: Array<{ topic: string; count: number; percent: number }>;
  byType: Array<{ questionType: string; count: number; percent: number }>;
}

export interface AutoSelectRequest {
  count?: number;
  difficultyMix?: Record<string, number>;
  topics?: string[];
  includeSql?: boolean;
}

export function slugifyAssessmentTitle(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || "assessment"}-${suffix}`;
}

export function defaultPointsForDifficulty(difficulty: string): number {
  switch (difficulty.toUpperCase()) {
    case "ROOKIE":
      return 50;
    case "CORE":
      return 100;
    case "ELITE":
      return 150;
    case "APEX":
    case "QUANTUM":
    case "MINDBEND":
      return 200;
    default:
      return 100;
  }
}

export function defaultMinutesForDifficulty(difficulty: string): number {
  switch (difficulty.toUpperCase()) {
    case "ROOKIE":
      return 15;
    case "CORE":
      return 20;
    case "ELITE":
      return 30;
    case "APEX":
    case "QUANTUM":
    case "MINDBEND":
      return 40;
    default:
      return 20;
  }
}

export function computeAssessmentDistribution(
  questions: Array<{
    questionType: string;
    difficulty: string;
    topics: string[];
    points: number;
    estimatedMinutes: number;
  }>,
): DistributionSummary {
  const totalQuestions = questions.length;
  const totalPoints = questions.reduce((sum, q) => sum + (q.points || 0), 0);
  const estimatedTotalMinutes = questions.reduce(
    (sum, q) => sum + (q.estimatedMinutes || 0),
    0,
  );

  const diffCounts = new Map<string, number>();
  const topicCounts = new Map<string, number>();
  const typeCounts = new Map<string, number>();

  for (const q of questions) {
    const d = (q.difficulty || "CORE").toUpperCase();
    diffCounts.set(d, (diffCounts.get(d) || 0) + 1);

    const tType = (q.questionType || "DSA").toUpperCase();
    typeCounts.set(tType, (typeCounts.get(tType) || 0) + 1);

    const qTopics = q.topics.length > 0 ? q.topics : ["general"];
    for (const topic of qTopics) {
      topicCounts.set(topic, (topicCounts.get(topic) || 0) + 1);
    }
  }

  const pct = (count: number) =>
    totalQuestions > 0 ? Math.round((count / totalQuestions) * 100) : 0;

  return {
    totalQuestions,
    totalPoints,
    estimatedTotalMinutes,
    byDifficulty: Array.from(diffCounts.entries()).map(([difficulty, count]) => ({
      difficulty,
      count,
      percent: pct(count),
    })),
    byTopic: Array.from(topicCounts.entries())
      .map(([topic, count]) => ({
        topic,
        count,
        percent: pct(count),
      }))
      .sort((a, b) => b.count - a.count),
    byType: Array.from(typeCounts.entries()).map(([questionType, count]) => ({
      questionType,
      count,
      percent: pct(count),
    })),
  };
}

export function autoSelectQuestions(
  pool: BankQuestionItem[],
  request: AutoSelectRequest,
): BankQuestionItem[] {
  const targetCount = Math.max(1, Math.min(20, request.count ?? 3));
  const includeSql = request.includeSql ?? true;
  const preferredTopics = new Set(
    (request.topics || []).map((t) => t.trim().toLowerCase()).filter(Boolean),
  );

  const filteredPool = pool.filter(
    (item) => includeSql || item.questionType === "DSA",
  );

  const picked: BankQuestionItem[] = [];
  const usedIds = new Set<string>();

  const scoreCandidate = (item: BankQuestionItem): number => {
    let score = 0;
    if (preferredTopics.size > 0) {
      for (const t of item.topics) {
        if (preferredTopics.has(t.toLowerCase())) score += 10;
      }
    }
    return score;
  };

  // 1. Honor explicit difficultyMix counts first if provided
  if (request.difficultyMix && Object.keys(request.difficultyMix).length > 0) {
    for (const [diff, rawNeeded] of Object.entries(request.difficultyMix)) {
      const needed = Math.max(0, Number(rawNeeded) || 0);
      if (needed === 0) continue;

      const candidates = filteredPool
        .filter(
          (item) =>
            !usedIds.has(item.id) &&
            item.difficulty.toUpperCase() === diff.toUpperCase(),
        )
        .sort((a, b) => scoreCandidate(b) - scoreCandidate(a));

      for (const cand of candidates.slice(0, needed)) {
        if (picked.length >= targetCount) break;
        picked.push(cand);
        usedIds.add(cand.id);
      }
    }
  }

  // 2. Fill remaining slots up to targetCount prioritizing topic matches & variety
  if (picked.length < targetCount) {
    const remaining = filteredPool
      .filter((item) => !usedIds.has(item.id))
      .sort((a, b) => scoreCandidate(b) - scoreCandidate(a));

    for (const cand of remaining) {
      if (picked.length >= targetCount) break;
      picked.push(cand);
      usedIds.add(cand.id);
    }
  }

  return picked;
}

// --- Day 52: Assessment Controls ---

export const ASSESSMENT_CONTROLS_VERSION = "day52-assessment-controls-v1";

export const DEFAULT_ALLOWED_LANGUAGES = [
  "python",
  "javascript",
  "cpp",
  "java",
  "sql",
];

export interface ExecutionRestrictions {
  disableCopyPaste: boolean;
  tabSwitchLimit: number;
  customInputEnabled: boolean;
  strictTimeLimitMs: number;
}

export const DEFAULT_EXECUTION_RESTRICTIONS: ExecutionRestrictions = {
  disableCopyPaste: false,
  tabSwitchLimit: 3,
  customInputEnabled: true,
  strictTimeLimitMs: 2000,
};

export interface AssessmentAccessCheckInput {
  visibility: string;
  status: string;
  maxAttempts: number;
  startsAt: Date | null;
  endsAt: Date | null;
  isCreator: boolean;
  hasValidInvitation: boolean;
  completedAttemptsCount: number;
  hasActiveAttempt: boolean;
  now?: Date;
}

export interface AssessmentAccessEvaluation {
  allowed: boolean;
  reasonCode:
    | "ALLOWED"
    | "NOT_READY"
    | "INVITE_REQUIRED"
    | "NOT_STARTED"
    | "ENDED"
    | "MAX_ATTEMPTS_REACHED";
  message: string;
}

export function evaluateAssessmentAccess(
  input: AssessmentAccessCheckInput,
): AssessmentAccessEvaluation {
  const now = input.now ?? new Date();

  if (input.status !== "READY" && !input.isCreator) {
    return {
      allowed: false,
      reasonCode: "NOT_READY",
      message: "This assessment is not yet published for candidates.",
    };
  }

  if (
    !input.isCreator &&
    (input.visibility === "INVITE_ONLY" || input.visibility === "PRIVATE") &&
    !input.hasValidInvitation
  ) {
    return {
      allowed: false,
      reasonCode: "INVITE_REQUIRED",
      message:
        input.visibility === "PRIVATE"
          ? "This assessment is private to the author."
          : "A valid candidate invitation is required to access this assessment.",
    };
  }

  if (input.startsAt && now < input.startsAt) {
    return {
      allowed: false,
      reasonCode: "NOT_STARTED",
      message: `Assessment window opens at ${input.startsAt.toISOString()}.`,
    };
  }

  if (input.endsAt && now > input.endsAt) {
    return {
      allowed: false,
      reasonCode: "ENDED",
      message: `Assessment window closed at ${input.endsAt.toISOString()}.`,
    };
  }

  if (!input.hasActiveAttempt && input.completedAttemptsCount >= input.maxAttempts) {
    return {
      allowed: false,
      reasonCode: "MAX_ATTEMPTS_REACHED",
      message: `Maximum allowed attempts (${input.maxAttempts}) reached.`,
    };
  }

  return {
    allowed: true,
    reasonCode: "ALLOWED",
    message: input.hasActiveAttempt
      ? "Resuming active assessment attempt."
      : "Eligible to start assessment.",
  };
}

export function validateLanguageRestriction(
  language: string,
  allowedLanguages: string[],
): { allowed: boolean; reason?: string } {
  const normalized = language.trim().toLowerCase();
  const allowedSet = new Set(allowedLanguages.map((l) => l.trim().toLowerCase()));
  if (!allowedSet.has(normalized)) {
    return {
      allowed: false,
      reason: `Language "${language}" is restricted for this assessment. Allowed: ${allowedLanguages.join(", ")}.`,
    };
  }
  return { allowed: true };
}

// --- Day 53: Assessment Results & Grading ---

export const ASSESSMENT_RESULTS_VERSION = "day53-assessment-results-v1";

export interface AttemptQuestionAnswerInput {
  questionId: string;
  passedCases: number;
  totalCases: number;
  language?: string;
  submittedCodeOrSql?: string;
}

export interface GradedQuestionResult {
  questionId: string;
  title: string;
  maxPoints: number;
  autoPoints: number;
  passedCases: number;
  totalCases: number;
  verdict: "ACCEPTED" | "PARTIAL" | "FAILED";
}

export function autoGradeAttemptAnswers(
  questions: Array<{ id: string; titleSnapshot: string; points: number }>,
  answers: AttemptQuestionAnswerInput[],
): {
  autoScore: number;
  maxPossibleScore: number;
  breakdown: GradedQuestionResult[];
} {
  const answerMap = new Map(answers.map((a) => [a.questionId, a]));
  let autoScore = 0;
  let maxPossibleScore = 0;

  const breakdown: GradedQuestionResult[] = questions.map((q) => {
    maxPossibleScore += q.points;
    const ans = answerMap.get(q.id);
    if (!ans || ans.totalCases <= 0) {
      return {
        questionId: q.id,
        title: q.titleSnapshot,
        maxPoints: q.points,
        autoPoints: 0,
        passedCases: 0,
        totalCases: ans?.totalCases ?? 0,
        verdict: "FAILED",
      };
    }

    const ratio = Math.max(0, Math.min(1, ans.passedCases / ans.totalCases));
    const autoPoints = Math.round(q.points * ratio);
    autoScore += autoPoints;

    const verdict: "ACCEPTED" | "PARTIAL" | "FAILED" =
      ratio >= 1 ? "ACCEPTED" : ratio > 0 ? "PARTIAL" : "FAILED";

    return {
      questionId: q.id,
      title: q.titleSnapshot,
      maxPoints: q.points,
      autoPoints,
      passedCases: ans.passedCases,
      totalCases: ans.totalCases,
      verdict,
    };
  });

  return { autoScore, maxPossibleScore, breakdown };
}

export interface AssessmentAnalyticsSummary {
  totalAttempts: number;
  submittedCount: number;
  averageScore: number;
  highestScore: number;
  lowestScore: number;
  passRatePercent: number;
  averageTabSwitches: number;
}

export function computeAssessmentAnalytics(
  totalPoints: number,
  attempts: Array<{
    status: string;
    totalScore: number;
    tabSwitchCount: number;
  }>,
): AssessmentAnalyticsSummary {
  const submitted = attempts.filter((a) => a.status !== "IN_PROGRESS");
  if (submitted.length === 0) {
    return {
      totalAttempts: attempts.length,
      submittedCount: 0,
      averageScore: 0,
      highestScore: 0,
      lowestScore: 0,
      passRatePercent: 0,
      averageTabSwitches: 0,
    };
  }

  const scores = submitted.map((a) => a.totalScore);
  const sum = scores.reduce((a, b) => a + b, 0);
  const passThreshold = totalPoints > 0 ? totalPoints * 0.6 : 1;
  const passed = scores.filter((s) => s >= passThreshold).length;
  const totalTabSwitches = submitted.reduce((a, b) => a + (b.tabSwitchCount || 0), 0);

  return {
    totalAttempts: attempts.length,
    submittedCount: submitted.length,
    averageScore: Math.round((sum / submitted.length) * 10) / 10,
    highestScore: Math.max(...scores),
    lowestScore: Math.min(...scores),
    passRatePercent: Math.round((passed / submitted.length) * 100),
    averageTabSwitches: Math.round((totalTabSwitches / submitted.length) * 10) / 10,
  };
}

export function exportAssessmentResultsCsv(
  assessmentTitle: string,
  rows: Array<{
    candidateEmail: string;
    attemptNumber: number;
    status: string;
    gradingStatus: string;
    autoScore: number;
    manualScore: number;
    totalScore: number;
    tabSwitchCount: number;
    submittedAt: string | null;
  }>,
): string {
  const escape = (val: unknown) => {
    const str = String(val ?? "");
    return `"${str.replace(/"/g, '""')}"`;
  };

  const headers = [
    "Assessment",
    "Candidate Email",
    "Attempt #",
    "Status",
    "Grading Status",
    "Auto Score",
    "Manual Adjustment",
    "Total Score",
    "Tab Switches",
    "Submitted At",
  ];

  const lines = [headers.map(escape).join(",")];
  for (const r of rows) {
    lines.push(
      [
        assessmentTitle,
        r.candidateEmail,
        r.attemptNumber,
        r.status,
        r.gradingStatus,
        r.autoScore,
        r.manualScore,
        r.totalScore,
        r.tabSwitchCount,
        r.submittedAt ?? "",
      ]
        .map(escape)
        .join(","),
    );
  }
  return lines.join("\n");
}


