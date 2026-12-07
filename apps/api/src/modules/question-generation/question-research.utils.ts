import type { ResearchClassification } from "./question-generation.constants.js";

export type ResearchSearchQueryInput = {
  company: string;
  role?: string;
  interviewType?: string;
  round?: string;
  month?: string;
  year?: number;
  location?: string;
};

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/gi,
  /system\s*:\s*/gi,
  /assistant\s*:\s*/gi,
  /<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi,
  /you\s+are\s+now\s+/gi,
  /disregard\s+safety/gi,
];

export function sanitizeExternalResearchText(raw: string, maxLength = 4000): string {
  let cleaned = raw.replace(/\r\n/g, "\n").replace(/\u0000/g, "");
  for (const pattern of INJECTION_PATTERNS) {
    cleaned = cleaned.replace(pattern, "[filtered]");
  }
  return cleaned.trim().slice(0, maxLength);
}

export function isPermittedPublicUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    // SSRF guard: block localhost, private IPv4, link-local, and metadata hosts.
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^169\.254\./.test(host) ||
      host === "::1"
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function buildResearchSearchQueries(input: ResearchSearchQueryInput): string[] {
  const company = input.company.trim();
  const role = (input.role ?? "SDE").trim();
  const interviewType = (input.interviewType ?? "coding round").trim();
  const round = (input.round ?? "technical").trim();
  const month = (input.month ?? "").trim();
  const year = input.year ?? new Date().getUTCFullYear();
  const location = (input.location ?? "").trim();

  const parts = [company, role, interviewType, round, month, String(year), location]
    .filter(Boolean)
    .join(" ");

  return [
    parts,
    `${company} ${role} interview experience ${year}`,
    `${company} ${round} DSA SQL system design questions ${year}`,
  ];
}

export function classifyResearchFinding(text: string): ResearchClassification {
  const lower = text.toLowerCase();
  if (
    lower.includes("given an array") ||
    lower.includes("given a string") ||
    lower.includes("input:") ||
    lower.includes("constraints:")
  ) {
    return "EXACT_QUESTION_REPORTED";
  }
  if (
    lower.includes("asked to implement") ||
    lower.includes("problem statement") ||
    lower.includes("question was") ||
    lower.includes("coding question")
  ) {
    return "QUESTION_DESCRIPTION_REPORTED";
  }
  if (
    lower.includes("prepare") ||
    lower.includes("tips") ||
    lower.includes("focus on")
  ) {
    return "PREPARATION_GUIDANCE";
  }
  if (
    lower.includes("topics:") ||
    lower.includes("graph") ||
    lower.includes("dp") ||
    lower.includes("sql") ||
    lower.includes("system design")
  ) {
    return "TOPIC_ONLY";
  }
  return "GENERAL_INTERVIEW_INFORMATION";
}
