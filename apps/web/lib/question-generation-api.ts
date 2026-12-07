import { authRequest } from "./auth-api";

export type AiProviderConfigItem = {
  providerKey: string;
  displayName: string;
  configured: boolean;
  enabled: boolean;
  priority: number;
  defaultModel: string | null;
  dailyLimit: number;
  dailyUsed: number;
  lastError: string | null;
};

export type QuestionGenerationSchedule = {
  id: string;
  timezone: string;
  paused: boolean;
  weekdayDsaTarget: number;
  weekendSubjectTarget: number;
  weekendEngineeringTarget: number;
  publishMode: "ADMIN_APPROVAL" | "AUTO_STRICT" | "MANUAL_ONLY";
  enabledSubjectsJson: string[];
};

export type GeneratedQuestionCandidate = {
  id: string;
  primarySubject: string;
  topicTagsJson: string[];
  variantType: string;
  title: string;
  slug: string;
  statement: string;
  inputFormat: string;
  outputFormat: string;
  constraintsJson: string[];
  examplesJson: Array<{ input: string; output: string; explanation?: string }>;
  hintsJson: string[];
  editorial: string;
  expectedTimeComplexity: string;
  expectedSpaceComplexity: string;
  initialAiDifficulty: string;
  evaluatorDifficulty: string;
  finalDifficulty: string;
  difficultyConfidence: number;
  difficultyReason: string;
  originalityScore: number;
  similarityFlag: string;
  validationPassed: boolean;
  validationReportJson?: Record<string, unknown> | null;
  sourceCompany?: string | null;
  sourceUrl?: string | null;
  providerUsed?: string | null;
  modelUsed?: string | null;
  status: string;
  publishedAt?: string | null;
  createdAt: string;
};

export type GenerationDashboardStatus = {
  schedule: QuestionGenerationSchedule;
  todayPlan: {
    batchDate: string;
    dayOfWeekName: string;
    dayType: "WEEKDAY" | "WEEKEND";
    timezone: string;
    totalTargetCount: number;
    targets: Record<string, number>;
  };
  todayBatch: {
    id: string;
    status: string;
    generatedCount: number;
    validatedCount: number;
    publishedCount: number;
    failedCount: number;
  } | null;
  recentBatches: Array<{
    id: string;
    batchDate: string;
    dayType: string;
    status: string;
    targetCount: number;
    generatedCount: number;
    validatedCount: number;
    publishedCount: number;
    failedCount: number;
  }>;
  countsByStatus: Record<string, number>;
  countsBySubject: Record<string, number>;
  countsByDifficulty: Record<string, number>;
  providers: AiProviderConfigItem[];
  taskAssignments?: Record<string, string[]>;
};

export async function getGenerationDashboardStatus() {
  return authRequest<GenerationDashboardStatus>("/question-generation/status", {
    method: "GET",
  });
}

export async function updateGenerationSchedule(body: Partial<{
  timezone: string;
  paused: boolean;
  weekdayDsaTarget: number;
  weekendSubjectTarget: number;
  weekendEngineeringTarget: number;
  publishMode: "ADMIN_APPROVAL" | "AUTO_STRICT" | "MANUAL_ONLY";
}>) {
  return authRequest<QuestionGenerationSchedule>("/question-generation/schedule", {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function updateProviderConfig(
  providerKey: string,
  body: Partial<{
    enabled: boolean;
    priority: number;
    defaultModel: string | null;
    dailyLimit: number;
  }>,
) {
  return authRequest(`/question-generation/providers/${encodeURIComponent(providerKey)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function runGenerationBatch() {
  return authRequest("/question-generation/batches/run", {
    method: "POST",
    body: JSON.stringify({ triggerType: "MANUAL" }),
  });
}

export async function generateSingleCandidate(primarySubject: string, variantType?: string) {
  return authRequest<GeneratedQuestionCandidate>("/question-generation/generate", {
    method: "POST",
    body: JSON.stringify({ primarySubject, variantType }),
  });
}

export async function listGenerationCandidates(params?: {
  status?: string;
  subject?: string;
  page?: number;
  limit?: number;
}) {
  const sp = new URLSearchParams();
  if (params?.status) sp.set("status", params.status);
  if (params?.subject) sp.set("subject", params.subject);
  if (params?.page) sp.set("page", String(params.page));
  if (params?.limit) sp.set("limit", String(params.limit));
  const qs = sp.toString();
  return authRequest<{
    items: GeneratedQuestionCandidate[];
    total: number;
    page: number;
    limit: number;
  }>(`/question-generation/candidates${qs ? `?${qs}` : ""}`, { method: "GET" });
}

export async function reviewGenerationCandidate(
  id: string,
  decision: "APPROVE" | "REJECT" | "NEEDS_REVISION" | "ARCHIVE",
  notes?: string,
) {
  return authRequest<GeneratedQuestionCandidate>(
    `/question-generation/candidates/${encodeURIComponent(id)}/review`,
    {
      method: "POST",
      body: JSON.stringify({ decision, notes }),
    },
  );
}

export async function publishGenerationCandidate(id: string, setAsDaily = false) {
  return authRequest<GeneratedQuestionCandidate>(
    `/question-generation/candidates/${encodeURIComponent(id)}/publish`,
    {
      method: "POST",
      body: JSON.stringify({ setAsDaily }),
    },
  );
}

export async function listPublishedGeneratedQuestions(params?: {
  subject?: string;
  difficulty?: string;
  page?: number;
  limit?: number;
}) {
  const sp = new URLSearchParams();
  if (params?.subject) sp.set("subject", params.subject);
  if (params?.difficulty) sp.set("difficulty", params.difficulty);
  if (params?.page) sp.set("page", String(params.page));
  if (params?.limit) sp.set("limit", String(params.limit));
  const qs = sp.toString();
  return authRequest<{
    items: GeneratedQuestionCandidate[];
    total: number;
    page: number;
    limit: number;
  }>(`/question-generation/published${qs ? `?${qs}` : ""}`, { method: "GET" });
}
