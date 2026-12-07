import { authRequest } from "./auth-api";

export type CompanySummary = {
  id: string;
  slug: string;
  name: string;
  industry: string;
  headquarters: string | null;
  description: string;
  _count?: { questions: number };
};

export type CompanyQuestionItem = {
  id: string;
  companyId: string;
  linkedProblemId: string | null;
  linkedEngineeringChallengeId: string | null;
  jobRole: string;
  experienceLevel: string;
  interviewType: string;
  campusType: string;
  interviewYear: number;
  roundNumber: number;
  roundType: string;
  category: string;
  difficulty: string;
  title: string;
  questionStatement: string;
  constraintsText: string | null;
  expectedSkillsJson: string[];
  sourceUrl: string | null;
  sourceType: string;
  attribution: string | null;
  verificationStatus:
    | "UNVERIFIED"
    | "CANDIDATE_REPORTED"
    | "SOURCE_VERIFIED"
    | "ADMIN_REVIEWED"
    | "OUTDATED"
    | "DISPUTED";
  lastVerifiedAt: string | null;
  isPublished: boolean;
  company: { id: string; slug: string; name: string };
  bookmarks?: Array<{ id: string }>;
  progress?: Array<{ status: string }>;
};

export async function listCompanies() {
  return authRequest<CompanySummary[]>("/company-bank/companies", { method: "GET" });
}

export async function listCompanyQuestions(params?: {
  company?: string;
  category?: string;
  difficulty?: string;
  verificationStatus?: string;
  interviewType?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  const sp = new URLSearchParams();
  if (params?.company) sp.set("company", params.company);
  if (params?.category) sp.set("category", params.category);
  if (params?.difficulty) sp.set("difficulty", params.difficulty);
  if (params?.verificationStatus) sp.set("verificationStatus", params.verificationStatus);
  if (params?.interviewType) sp.set("interviewType", params.interviewType);
  if (params?.search) sp.set("search", params.search);
  if (params?.page) sp.set("page", String(params.page));
  if (params?.limit) sp.set("limit", String(params.limit));
  const qs = sp.toString();
  return authRequest<{ items: CompanyQuestionItem[]; total: number; page: number; limit: number }>(
    `/company-bank/questions${qs ? `?${qs}` : ""}`,
    { method: "GET" },
  );
}

export async function toggleCompanyBookmark(questionId: string) {
  return authRequest<{ bookmarked: boolean }>(
    `/company-bank/questions/${encodeURIComponent(questionId)}/bookmark`,
    { method: "POST", body: {} },
  );
}

export async function updateCompanyQuestionProgress(
  questionId: string,
  status: "TODO" | "ATTEMPTED" | "SOLVED",
) {
  return authRequest<{ status: string }>(
    `/company-bank/questions/${encodeURIComponent(questionId)}/progress`,
    { method: "POST", body: { status } },
  );
}

export async function getCompanyBankDashboard() {
  return authRequest<{
    totalCompanies: number;
    solvedCount: number;
    attemptedCount: number;
    bookmarksCount: number;
    simulations: Array<{
      id: string;
      title: string;
      status: string;
      currentRoundIndex: number;
      roundSequenceJson: Array<{ roundNumber: number; roundType: string; category: string }>;
      company: { slug: string; name: string };
    }>;
    simulationTemplates: Array<{
      id: string;
      label: string;
      disclaimer: string;
    }>;
  }>("/company-bank/dashboard", { method: "GET" });
}

export async function startCompanySimulation(companySlug: string, templateId: string) {
  return authRequest<{ id: string; title: string }>(
    "/company-bank/simulations",
    { method: "POST", body: { companySlug, templateId } },
  );
}

export async function advanceCompanySimulation(id: string, complete = false) {
  return authRequest<{ id: string; status: string; currentRoundIndex: number }>(
    `/company-bank/simulations/${encodeURIComponent(id)}/advance`,
    { method: "POST", body: { complete } },
  );
}

export async function listAdminCompanyQuestions() {
  return authRequest<{ items: CompanyQuestionItem[]; total: number }>(
    "/company-bank/admin/questions",
    { method: "GET" },
  );
}

export async function createAdminCompany(payload: Record<string, unknown>) {
  return authRequest<CompanySummary>("/company-bank/companies", {
    method: "POST",
    body: payload,
  });
}

export async function createAdminCompanyQuestion(payload: Record<string, unknown>) {
  return authRequest<CompanyQuestionItem>("/company-bank/questions", {
    method: "POST",
    body: payload,
  });
}

export async function verifyAdminCompanyQuestion(
  id: string,
  newStatus: CompanyQuestionItem["verificationStatus"],
  notes?: string,
) {
  return authRequest<{ question: CompanyQuestionItem }>(
    `/company-bank/questions/${encodeURIComponent(id)}/verify`,
    { method: "POST", body: { newStatus, notes } },
  );
}

export async function publishAdminCompanyQuestion(id: string) {
  return authRequest<CompanyQuestionItem>(
    `/company-bank/questions/${encodeURIComponent(id)}/publish`,
    { method: "POST", body: {} },
  );
}
