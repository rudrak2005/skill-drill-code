import type { ExecutionLanguage, ExecutionStatusEvent } from "@algoarenaai/execution-protocol";
import { authRequest } from "./auth-api";
import {
  formatExecutionPhaseLabel,
  resolveExecutionStatus,
  startRunExecution,
  startSubmitExecution,
} from "./execution-client";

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

function toExecutionLanguage(raw: string): ExecutionLanguage {
  const upper = raw.trim().toUpperCase();
  if (upper === "C++" || upper === "CPP" || upper === "CPP17") return "CPP";
  if (upper === "CPP20") return "CPP20";
  if (upper === "C") return "C";
  if (upper === "PYTHON" || upper === "PY") return "PYTHON";
  if (upper === "JAVA") return "JAVA";
  if (upper === "JAVASCRIPT" || upper === "JS" || upper === "NODE") {
    return "JAVASCRIPT";
  }
  return "CPP";
}

export async function runSimulationCode(
  codeOrSlug: string,
  payload: {
    language: string;
    code: string;
    stdin?: string;
    onPhase?: (label: string) => void;
  },
): Promise<SimulationRunResult> {
  payload.onPhase?.("Queued...");
  const accepted = await startRunExecution({
    problemSlug: codeOrSlug.toLowerCase(),
    mode: "SIMULATION_RUN",
    language: toExecutionLanguage(payload.language),
    sourceCode: payload.code,
    stdin: payload.stdin ?? "",
  });
  const finalStatus = await resolveExecutionStatus(accepted, {
    onEvent: (ev: ExecutionStatusEvent) => {
      payload.onPhase?.(formatExecutionPhaseLabel(ev.phase));
    },
  });
  const res = finalStatus.result;
  return {
    language: payload.language,
    verdict: res?.verdict ?? finalStatus.status,
    status: finalStatus.status,
    output: res?.stdout ?? "",
    stderr: res?.stderr ?? finalStatus.errorMessage ?? "",
    compileOutput: res?.compileOutput ?? "",
    message:
      finalStatus.status === "COMPLETED"
        ? "Execution completed."
        : finalStatus.errorMessage ?? "Execution failed.",
    executionTimeMs: res?.executionTimeMs ?? 0,
    memoryKb: res?.memoryUsedKb ?? null,
    executed: finalStatus.status === "COMPLETED",
  };
}

export async function submitSimulationSolution(
  codeOrSlug: string,
  payload: {
    language: string;
    code: string;
    onPhase?: (label: string) => void;
  },
) {
  const idempotencyKey =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `sim-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  payload.onPhase?.("Queued...");
  const accepted = await startSubmitExecution(
    {
      problemSlug: codeOrSlug.toLowerCase(),
      mode: "SIMULATION_SUBMISSION",
      language: toExecutionLanguage(payload.language),
      sourceCode: payload.code,
    },
    idempotencyKey,
  );
  const finalStatus = await resolveExecutionStatus(accepted, {
    onEvent: (ev: ExecutionStatusEvent) => {
      payload.onPhase?.(formatExecutionPhaseLabel(ev.phase));
    },
  });
  const res = finalStatus.result;
  return {
    id: res?.submissionId ?? finalStatus.executionId,
    status: res?.verdict ?? finalStatus.status,
    passedCount: res?.passedTests ?? 0,
    totalCount: res?.totalTests ?? 0,
    executionTimeMs: res?.executionTimeMs ?? 0,
    compileOutput: res?.compileOutput ?? "",
    stderr: res?.stderr ?? finalStatus.errorMessage ?? "",
    output: res?.stdout ?? "",
  };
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
