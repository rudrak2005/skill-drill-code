import crypto from "node:crypto";

export const RECRUITER_VERSION = "day79-recruiter-v1";
export const RECRUITER_WORKFLOW_VERSION = "day80-recruiter-workflow-v1";

export type RecruiterRole = "ADMIN" | "RECRUITER" | "REVIEWER";

export function permissionsForRole(role: RecruiterRole): string[] {
  if (role === "ADMIN") {
    return ["MANAGE_ORG", "MANAGE_MEMBERS", "SEARCH_CANDIDATES", "CREATE_ASSESSMENT", "SHORTLIST"];
  }
  if (role === "RECRUITER") {
    return ["SEARCH_CANDIDATES", "CREATE_ASSESSMENT", "SHORTLIST"];
  }
  return ["SEARCH_CANDIDATES"];
}

export function generateAssessmentInviteCode(): string {
  return `REC-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export function generateCandidateInviteToken(): string {
  return `INV-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

export function computeOrgAnalytics(
  pipeline: Array<{ stage: string; score: number | null; shortlisted: boolean }>,
) {
  const totalInvited = pipeline.length;
  const completedCount = pipeline.filter((p) => p.score !== null).length;
  const shortlistedCount = pipeline.filter((p) => p.shortlisted).length;
  const interviewCount = pipeline.filter(
    (p) => p.stage === "INTERVIEW_SCHEDULED" || p.stage === "OFFER",
  ).length;
  const scored = pipeline.filter((p) => typeof p.score === "number");
  const avgScore =
    scored.length > 0
      ? Math.round(scored.reduce((s, p) => s + (p.score ?? 0), 0) / scored.length)
      : 0;
  const shortlistRatePercent =
    totalInvited > 0 ? Math.round((shortlistedCount / totalInvited) * 100) : 0;

  return {
    totalInvited,
    completedCount,
    shortlistedCount,
    interviewCount,
    avgScore,
    shortlistRatePercent,
  };
}
