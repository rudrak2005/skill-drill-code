import { authRequest } from "./auth-api";

export type SimulationDiagramSpec = {
  kind: "timeline" | "rail" | "grid" | "ring" | "tree" | "bars" | "flow";
  title: string;
  caption: string;
  mermaid?: string;
};

export type SimulationProblemSummary = {
  id: string;
  code: string;
  slug: string;
  title: string;
  difficulty: string;
  topic: string;
  subtopic: string;
  pattern: string;
  domain: string;
  complexity: string;
  diagramSpecJson?: SimulationDiagramSpec | null;
  solved?: boolean;
};

export type SimulationProblemDetail = SimulationProblemSummary & {
  dataStructure: string;
  statement: string;
  inputFormat: string;
  outputFormat: string;
  exampleText: string;
  constraintsText: string;
  optimalApproach: string;
  acceptedCount: number;
};

export type SimulationLeaderboardRow = {
  rank: number;
  userId: string;
  displayName: string;
  solvedCount: number;
  totalScore: number;
  rookieSolved: number;
  coreSolved: number;
  eliteSolved: number;
  apexSolved: number;
  quantumSolved: number;
  mindbendSolved: number;
};

export type SimulationContestSummary = {
  id: string;
  slug: string;
  title: string;
  description: string;
  tierFocus: string;
  durationMinutes: number;
  status: string;
  problemCodesJson: string[];
  _count?: { entries: number };
  entries?: Array<{ id: string; score: number; solvedCount: number }>;
};

export type SimulationContestDetail = SimulationContestSummary & {
  problems: Array<{
    id: string;
    code: string;
    slug: string;
    title: string;
    difficulty: string;
    topic: string;
  }>;
  standings: Array<{
    rank: number;
    userId: string;
    displayName: string;
    score: number;
    solvedCount: number;
    penaltyMinutes: number;
  }>;
};

export type SimulationProblemPage = {
  items: SimulationProblemSummary[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export async function listSimulationProblems(params?: {
  difficulty?: string;
  topic?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  const sp = new URLSearchParams();
  if (params?.difficulty) sp.set("difficulty", params.difficulty);
  if (params?.topic) sp.set("topic", params.topic);
  if (params?.search) sp.set("search", params.search);
  if (params?.page) sp.set("page", String(params.page));
  if (params?.limit) sp.set("limit", String(params.limit));
  const qs = sp.toString();
  return authRequest<SimulationProblemPage>(
    `/simulation-arena/problems${qs ? `?${qs}` : ""}`,
    { method: "GET" },
  );
}

export async function getSimulationProblem(codeOrSlug: string) {
  return authRequest<SimulationProblemDetail>(
    `/simulation-arena/problems/${encodeURIComponent(codeOrSlug)}`,
    { method: "GET" },
  );
}

export type SimulationRunResult = {
  language: string;
  verdict: string;
  status: string;
  output: string;
  stderr: string;
  compileOutput: string;
  message: string;
  executionTimeMs: number;
  memoryKb: number | null;
  executed: boolean;
};

export async function runSimulationCode(
  codeOrSlug: string,
  payload: { language: string; code: string; stdin?: string },
) {
  return authRequest<SimulationRunResult>(
    `/simulation-arena/problems/${encodeURIComponent(codeOrSlug)}/run`,
    { method: "POST", body: payload },
  );
}

export async function submitSimulationSolution(
  codeOrSlug: string,
  payload: { language: string; code: string },
) {
  return authRequest<{ id: string; status: string; passedCount: number; totalCount: number }>(
    `/simulation-arena/problems/${encodeURIComponent(codeOrSlug)}/submit`,
    { method: "POST", body: payload },
  );
}

export async function getSimulationLeaderboard() {
  return authRequest<SimulationLeaderboardRow[]>("/simulation-arena/leaderboard", {
    method: "GET",
  });
}

export async function listSimulationContests() {
  return authRequest<SimulationContestSummary[]>("/simulation-arena/contests", {
    method: "GET",
  });
}

export async function getSimulationContest(slug: string) {
  return authRequest<SimulationContestDetail>(
    `/simulation-arena/contests/${encodeURIComponent(slug)}`,
    { method: "GET" },
  );
}

export async function registerSimulationContest(slug: string) {
  return authRequest<{ id: string }>(
    `/simulation-arena/contests/${encodeURIComponent(slug)}/register`,
    { method: "POST", body: {} },
  );
}
