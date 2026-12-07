import { authRequest } from "./auth-api";

export type EngineeringCategory =
  | "DEBUGGING"
  | "CODE_UNDERSTANDING"
  | "REFACTORING"
  | "PERFORMANCE"
  | "TESTING"
  | "SECURITY"
  | "ARCHITECTURE";

export type EngineeringChallengeSummary = {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: EngineeringCategory;
  difficulty: string;
  language: string;
  estimatedMinutes: number;
  skillsTested: string[];
  sourceType: string;
  status: string;
  aiPolicy: "DISABLED" | "ASSISTED" | "AGENT_ALLOWED";
  timeLimitSeconds: number;
  memoryLimitMb: number;
  publishedAt?: string | null;
};

export type EngineeringProjectFile = {
  path: string;
  language: string;
  content: string;
  readOnly?: boolean;
};

export type EngineeringTestSpec = {
  id: string;
  name: string;
  description: string;
};

export type EngineeringChallengeDetail = EngineeringChallengeSummary & {
  setupInstructions: string;
  taskInstructions: string;
  evaluationCriteriaJson: string[];
  repository?: {
    sourceType: string;
    sourceUrl?: string | null;
    licenseId?: string | null;
    attribution?: string | null;
    commitSha?: string | null;
  } | null;
  versions: Array<{
    id: string;
    versionNumber: number;
    baselineFilesJson: EngineeringProjectFile[];
    publicTestsJson: EngineeringTestSpec[];
    hiddenTestsJson?: EngineeringTestSpec[];
    referencePatch?: string | null;
  }>;
};

export type EngineeringSessionDetail = {
  id: string;
  challengeId: string;
  status: "CREATED" | "ACTIVE" | "SUBMITTED" | "EVALUATED" | "TERMINATED";
  activeFilePath: string | null;
  filesJson: EngineeringProjectFile[];
  gitDiffText: string | null;
  technicalExplanation: string | null;
  lastSavedAt: string;
  submittedAt: string | null;
  challenge: EngineeringChallengeDetail;
  executions: Array<{
    id: string;
    kind: string;
    status: string;
    sandboxProvider: string;
    durationMs: number | null;
    stdoutLog: string | null;
    stderrLog: string | null;
    testResultsJson: Array<{ id: string; name: string; passed: boolean; message?: string }>;
    createdAt: string;
  }>;
  evaluation: {
    id: string;
    totalScore: number;
    passedPublicTests: number;
    totalPublicTests: number;
    passedHiddenTests: number;
    totalHiddenTests: number;
    rubricBreakdownJson: Record<string, { score: number; max: number; note: string }>;
    feedbackSummary: string;
    evaluatedAt: string;
  } | null;
  snapshots: Array<{ id: string; label: string; createdAt: string }>;
};

export async function listEngineeringChallenges(params?: {
  category?: string;
  difficulty?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  const sp = new URLSearchParams();
  if (params?.category) sp.set("category", params.category);
  if (params?.difficulty) sp.set("difficulty", params.difficulty);
  if (params?.search) sp.set("search", params.search);
  if (params?.page) sp.set("page", String(params.page));
  if (params?.limit) sp.set("limit", String(params.limit));
  const qs = sp.toString();
  return authRequest<{ items: EngineeringChallengeSummary[]; total: number; page: number; limit: number }>(
    `/engineering/challenges${qs ? `?${qs}` : ""}`,
    { method: "GET" },
  );
}

export async function getEngineeringChallenge(idOrSlug: string) {
  return authRequest<EngineeringChallengeDetail>(`/engineering/challenges/${encodeURIComponent(idOrSlug)}`, {
    method: "GET",
  });
}

export async function getSandboxStatus() {
  return authRequest<{
    enabled: boolean;
    provider: string;
    reason: string;
    isolationControls: string[];
  }>("/engineering/sandbox/status", { method: "GET" });
}

export async function startEngineeringSession(challengeId: string) {
  return authRequest<EngineeringSessionDetail>("/engineering/sessions", {
    method: "POST",
    body: { challengeId },
  });
}

export async function getEngineeringSession(sessionId: string) {
  return authRequest<EngineeringSessionDetail>(`/engineering/sessions/${encodeURIComponent(sessionId)}`, {
    method: "GET",
  });
}

export async function saveEngineeringSession(
  sessionId: string,
  payload: {
    files: EngineeringProjectFile[];
    activeFilePath?: string;
    technicalExplanation?: string;
    snapshotLabel?: string;
  },
) {
  return authRequest<EngineeringSessionDetail>(`/engineering/sessions/${encodeURIComponent(sessionId)}/save`, {
    method: "POST",
    body: payload,
  });
}

export async function runEngineeringTests(sessionId: string) {
  return authRequest<{
    execution: EngineeringSessionDetail["executions"][number];
    sandboxStatus: { enabled: boolean; provider: string; reason: string };
  }>(`/engineering/sessions/${encodeURIComponent(sessionId)}/run`, {
    method: "POST",
    body: {},
  });
}

export async function submitEngineeringSession(sessionId: string, technicalExplanation?: string) {
  return authRequest<{
    session: EngineeringSessionDetail;
    evaluation: EngineeringSessionDetail["evaluation"];
    sandboxStatus: { enabled: boolean; provider: string; reason: string };
  }>(`/engineering/sessions/${encodeURIComponent(sessionId)}/submit`, {
    method: "POST",
    body: { technicalExplanation },
  });
}

export async function requestEngineeringAi(payload: {
  sessionId: string;
  mode: "EXPLAIN" | "DEBUG" | "HINT" | "REVIEW" | "OPTIMIZE" | "AGENT";
  prompt: string;
  activeFilePath?: string;
  hintLevel?: number;
}) {
  return authRequest<{
    logId: string;
    mode: string;
    model: string;
    response: string;
  }>("/engineering/ai/assist", {
    method: "POST",
    body: payload,
  });
}

export async function listMyEngineeringSessions() {
  return authRequest<
    Array<{
      id: string;
      status: string;
      updatedAt: string;
      submittedAt: string | null;
      challenge: EngineeringChallengeSummary;
      evaluation: EngineeringSessionDetail["evaluation"];
    }>
  >("/engineering/sessions/mine", { method: "GET" });
}

export async function listEngineeringInterviews() {
  return authRequest<
    Array<{
      id: string;
      title: string;
      format: string;
      status: string;
      durationMinutes: number;
      score: number | null;
      createdAt: string;
      challenge: { id: string; slug: string; title: string; category: string; difficulty: string };
    }>
  >("/engineering/interviews", { method: "GET" });
}

export async function createEngineeringInterview(payload: {
  title: string;
  format: string;
  challengeId: string;
  durationMinutes?: number;
}) {
  return authRequest<{ id: string }>("/engineering/interviews", {
    method: "POST",
    body: payload,
  });
}

export async function listSystemDesignTopics() {
  return authRequest<Array<{ slug: string; title: string; summary: string }>>(
    "/engineering/system-design/topics",
    { method: "GET" },
  );
}

export async function listUserSystemDesigns() {
  return authRequest<
    Array<{
      id: string;
      topicSlug: string;
      title: string;
      totalScore: number;
      rubricScoreJson: Record<string, number>;
      updatedAt: string;
    }>
  >("/engineering/system-design/designs", { method: "GET" });
}

export async function saveUserSystemDesign(payload: Record<string, unknown>) {
  return authRequest<{ id: string; totalScore: number; rubricScoreJson: Record<string, number> }>(
    "/engineering/system-design/designs",
    { method: "POST", body: payload },
  );
}

export async function getEngineeringAnalyticsOverview() {
  return authRequest<{
    publishedChallenges: number;
    totalSessions: number;
    completedSessions: number;
    averageScore: number;
    interviewsCount: number;
    systemDesignsCount: number;
    aiAssistsUsed: number;
    categoryStats: Array<{ category: string; attempts: number; averageScore: number }>;
    sandboxStatus: { enabled: boolean; provider: string; reason: string; isolationControls: string[] };
  }>("/engineering/analytics/overview", { method: "GET" });
}

export async function listAdminEngineeringChallenges() {
  return authRequest<{ items: EngineeringChallengeSummary[]; total: number }>(
    "/engineering/admin/challenges?limit=50",
    { method: "GET" },
  );
}

export async function importEngineeringRepo(payload: Record<string, unknown>) {
  return authRequest<{ id: string; status: string; metadataJson: Record<string, unknown> }>(
    "/engineering/repositories/import",
    { method: "POST", body: payload },
  );
}

export async function createAdminEngineeringChallenge(payload: Record<string, unknown>) {
  return authRequest<{ id: string; slug: string; status: string }>(
    "/engineering/challenges",
    { method: "POST", body: payload },
  );
}

export async function reviewAdminEngineeringChallenge(
  id: string,
  decision: "APPROVE" | "REJECT" | "REQUEST_CHANGES",
  notes?: string,
) {
  return authRequest<{ challenge: EngineeringChallengeSummary }>(
    `/engineering/challenges/${encodeURIComponent(id)}/review`,
    { method: "POST", body: { decision, notes } },
  );
}

export async function publishAdminEngineeringChallenge(id: string) {
  return authRequest<EngineeringChallengeSummary>(
    `/engineering/challenges/${encodeURIComponent(id)}/publish`,
    { method: "POST", body: {} },
  );
}
