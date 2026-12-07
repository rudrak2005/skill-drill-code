import {
  DIFFICULTY_MODEL_VERSION,
  type QuestionDifficulty,
  type QuestionSubject,
} from "./question-generation.constants.js";

export type DifficultyAssessmentInput = {
  primarySubject: QuestionSubject;
  statement: string;
  constraints: string[];
  topicTags: string[];
  expectedTimeComplexity: string;
  expectedSpaceComplexity: string;
  edgeCaseCount: number;
  initialAiDifficulty?: QuestionDifficulty;
};

export type DifficultyAssessmentResult = {
  initialAiDifficulty: QuestionDifficulty;
  evaluatorDifficulty: QuestionDifficulty;
  finalDifficulty: QuestionDifficulty;
  score: number;
  confidence: number;
  reason: string;
  modelVersion: string;
};

const HARD_TOPICS = new Set([
  "dynamic programming",
  "segment tree",
  "fenwick tree",
  "bitmask",
  "flow",
  "shortest path",
  "trie",
  "backtracking",
  "distributed systems",
  "consensus",
  "concurrency",
  "cryptography",
]);

const MEDIUM_TOPICS = new Set([
  "sliding window",
  "two pointers",
  "binary search",
  "bfs",
  "dfs",
  "heap",
  "priority queue",
  "union find",
  "topological sort",
  "indexing",
  "normalization",
  "window functions",
  "caching",
  "rate limiting",
]);

export function evaluateQuestionDifficulty(
  input: DifficultyAssessmentInput,
): DifficultyAssessmentResult {
  const tags = input.topicTags.map((t) => t.toLowerCase());
  const constraintsText = input.constraints.join(" ").toLowerCase();
  const complexityText = `${input.expectedTimeComplexity} ${input.expectedSpaceComplexity}`.toLowerCase();
  const statementLower = input.statement.toLowerCase();

  let conceptScore = 0.35;
  if (tags.some((t) => HARD_TOPICS.has(t))) conceptScore = 0.85;
  else if (tags.some((t) => MEDIUM_TOPICS.has(t))) conceptScore = 0.58;

  let constraintScore = 0.35;
  if (input.primarySubject === "DSA") {
    if (constraintsText.includes("10^9") || constraintsText.includes("10^18") || constraintsText.includes("10^6")) {
      constraintScore = 0.78;
    } else if (constraintsText.includes("10^5")) {
      constraintScore = 0.55;
    }
  } else {
    // Subject-specific rubric for non-DSA subjects (scale, concurrency, joins, security)
    if (
      statementLower.includes("distributed") ||
      statementLower.includes("million") ||
      statementLower.includes("deadlock") ||
      statementLower.includes("transaction")
    ) {
      constraintScore = 0.75;
    }
  }

  let complexityScore = 0.4;
  if (complexityText.includes("log") && complexityText.includes("n")) complexityScore = 0.65;
  if (complexityText.includes("2^n") || complexityText.includes("n!")) complexityScore = 0.85;

  const interactionScore = Math.min(1, 0.25 + tags.length * 0.18);
  const edgeCaseScore = Math.min(1, 0.2 + input.edgeCaseCount * 0.2);

  const weighted =
    conceptScore * 0.35 +
    constraintScore * 0.2 +
    complexityScore * 0.15 +
    interactionScore * 0.15 +
    edgeCaseScore * 0.15;

  const evaluatorDifficulty: QuestionDifficulty =
    weighted >= 0.68 ? "HARD" : weighted >= 0.46 ? "MEDIUM" : "EASY";

  const initialAiDifficulty = input.initialAiDifficulty ?? evaluatorDifficulty;
  const finalDifficulty = evaluatorDifficulty;
  const confidence = Number(
    Math.min(0.95, 0.65 + (initialAiDifficulty === evaluatorDifficulty ? 0.2 : 0.05)).toFixed(2),
  );

  const reason = `Evaluated ${input.primarySubject} rubric: concept=${conceptScore.toFixed(2)}, constraints=${constraintScore.toFixed(2)}, interaction=${interactionScore.toFixed(2)}, edgeCases=${edgeCaseScore.toFixed(2)} -> ${finalDifficulty}.`;

  return {
    initialAiDifficulty,
    evaluatorDifficulty,
    finalDifficulty,
    score: Number(weighted.toFixed(3)),
    confidence,
    reason,
    modelVersion: DIFFICULTY_MODEL_VERSION,
  };
}
