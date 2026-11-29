export const AI_INTERVIEWER_VERSION = "day59-ai-interviewer-v1";

export type InterviewPhase =
  | "OPENING"
  | "CLARIFICATION"
  | "FOLLOW_UP"
  | "PUSHBACK"
  | "TRADE_OFFS"
  | "CLOSING";

export interface InterviewTurnMessage {
  id: string;
  role: "interviewer" | "candidate";
  phase: InterviewPhase;
  content: string;
  createdAt: string;
}

export interface InterviewFinalReport {
  overallScore: number;
  hireSignal: "STRONG_HIRE" | "HIRE" | "LEAN_HIRE" | "NO_HIRE";
  communicationScore: number;
  problemSolvingScore: number;
  tradeOffsScore: number;
  strengths: string[];
  areasToImprove: string[];
  summary: string;
  providerUsed: string;
}

export function determineNextInterviewPhase(
  currentTurn: number,
  candidateMessage: string,
): InterviewPhase {
  const lower = candidateMessage.toLowerCase();
  if (
    currentTurn <= 1 ||
    lower.includes("?") ||
    lower.includes("clarify") ||
    lower.includes("assume") ||
    lower.includes("scale") ||
    lower.includes("qps")
  ) {
    if (currentTurn === 1) return "CLARIFICATION";
  }

  if (currentTurn === 2) return "FOLLOW_UP";
  if (currentTurn === 3) return "PUSHBACK";
  return "TRADE_OFFS";
}

export function buildOpeningPrompt(
  topic: string,
  interviewType: string,
  difficulty: string,
): string {
  return `Welcome to your ${difficulty} ${interviewType.replace(/_/g, " ")} interview on "${topic}". Before jumping into the solution, feel free to ask any clarifying questions about scale, constraints, or requirements, or walk me through your initial approach.`;
}

export function generateDeterministicInterviewerTurn(input: {
  topic: string;
  phase: InterviewPhase;
  candidateMessage: string;
}): string {
  switch (input.phase) {
    case "CLARIFICATION":
      return `Good clarifying instinct. For "${input.topic}", assume 10M daily active users, ~100ms p95 latency target, and high availability. With those constraints in mind, what core components or data structures will you start with?`;
    case "FOLLOW_UP":
      return `That makes sense as a baseline. Walking deeper into "${input.topic}": how will your data model or algorithm handle hot spots, concurrent writes, or worst-case input distribution?`;
    case "PUSHBACK":
      return `Let me push back slightly on that design: what happens if your primary cache or single coordinator node fails under a 10x traffic spike? Doesn't that introduce a single point of failure or thundering herd?`;
    case "TRADE_OFFS":
    default:
      return `Interesting recovery strategy. Looking at the overall system: what explicit trade-offs did you make between consistency vs. availability (or time vs. space complexity), and what would you change if requirements shifted to strict durability?`;
  }
}

export function buildDeterministicInterviewReport(input: {
  topic: string;
  messages: InterviewTurnMessage[];
}): InterviewFinalReport {
  const candidateMsgs = input.messages.filter((m) => m.role === "candidate");
  const combined = candidateMsgs.map((m) => m.content.toLowerCase()).join(" ");
  const avgLen =
    candidateMsgs.length > 0
      ? candidateMsgs.reduce((sum, m) => sum + m.content.length, 0) / candidateMsgs.length
      : 0;

  const hasClarification = candidateMsgs.some(
    (m) => m.content.includes("?") || /scale|qps|dau|latency|constraint/i.test(m.content),
  );
  const hasArchitectureDepth = /cache|redis|queue|kafka|shard|index|complexity|o\(/i.test(combined);
  const hasTradeOffs = /trade-off|tradeoff|consistency|availability|latency|versus|vs\b/i.test(combined);

  const communicationScore = Math.min(
    100,
    Math.round(50 + (hasClarification ? 20 : 5) + Math.min(30, avgLen / 4)),
  );
  const problemSolvingScore = Math.min(
    100,
    Math.round(45 + candidateMsgs.length * 10 + (hasArchitectureDepth ? 25 : 5)),
  );
  const tradeOffsScore = Math.min(
    100,
    Math.round(45 + (hasTradeOffs ? 35 : 10) + Math.min(20, candidateMsgs.length * 5)),
  );

  const overallScore = Math.round(
    (communicationScore + problemSolvingScore + tradeOffsScore) / 3,
  );

  const hireSignal: InterviewFinalReport["hireSignal"] =
    overallScore >= 85
      ? "STRONG_HIRE"
      : overallScore >= 70
      ? "HIRE"
      : overallScore >= 55
      ? "LEAN_HIRE"
      : "NO_HIRE";

  const strengths: string[] = [];
  const areasToImprove: string[] = [];

  if (hasClarification) strengths.push("Proactively clarified requirements and scale assumptions.");
  else areasToImprove.push("Ask clarifying questions about QPS, latency, and edge cases before designing.");

  if (hasArchitectureDepth) strengths.push("Demonstrated solid technical depth on core components and complexity.");
  else areasToImprove.push("Dive deeper into concrete data structures, caching, and indexing mechanics.");

  if (hasTradeOffs) strengths.push("Articulated explicit engineering trade-offs under pushback.");
  else areasToImprove.push("Discuss explicit trade-offs (e.g. CAP theorem, read vs write amplification).");

  return {
    overallScore,
    hireSignal,
    communicationScore,
    problemSolvingScore,
    tradeOffsScore,
    strengths,
    areasToImprove,
    summary: `Completed ${candidateMsgs.length}-turn mock interview on "${input.topic}" with an overall score of ${overallScore}/100 (${hireSignal.replace(/_/g, " ")}).`,
    providerUsed: "deterministic-interviewer-fallback",
  };
}
