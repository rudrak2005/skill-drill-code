import type { QuestionSubject } from "./question-generation.constants.js";

export type CandidateValidationInput = {
  title: string;
  statement: string;
  primarySubject: QuestionSubject;
  inputFormat: string;
  outputFormat: string;
  constraints: string[];
  examples: Array<{ input: string; output: string; explanation?: string }>;
  hints: string[];
  editorial: string;
  expectedTimeComplexity: string;
  expectedSpaceComplexity: string;
  topicTags: string[];
  testCases: Array<{ input: string; expectedOutput: string; isHidden?: boolean }>;
  subjectPayload?: Record<string, unknown> | null;
  existingTitlesAndStatements: Array<{ title: string; statement: string }>;
};

export type ValidationStageResult = {
  passed: boolean;
  issues: string[];
};

export type FullValidationReport = {
  passed: boolean;
  originalityScore: number;
  similarityFlag: "CLEAR" | "POSSIBLE_DUPLICATE" | "DUPLICATE";
  stages: {
    statement: ValidationStageResult;
    originality: ValidationStageResult;
    solutionAndTests: ValidationStageResult;
    difficulty: ValidationStageResult;
    subject: ValidationStageResult;
    editorial: ValidationStageResult;
  };
};

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2),
  );
}

export function computeJaccardSimilarity(a: string, b: string): number {
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function validateCandidateQuality(
  input: CandidateValidationInput,
): FullValidationReport {
  // Stage A: Statement Validation
  const statementIssues: string[] = [];
  if (input.title.trim().length < 5) statementIssues.push("Title is too short.");
  if (input.statement.trim().length < 40) statementIssues.push("Problem statement is incomplete.");
  if (input.statement.toLowerCase().includes("todo") || input.statement.includes("TBD")) {
    statementIssues.push("Statement contains placeholder text.");
  }
  if (input.primarySubject === "DSA" && (!input.inputFormat.trim() || !input.outputFormat.trim())) {
    statementIssues.push("DSA question must define input and output formats.");
  }
  if (input.examples.length < 2) {
    statementIssues.push("At least two examples (including edge cases) are required.");
  }

  // Stage B: Originality & Duplicate Detection
  const originalityIssues: string[] = [];
  let maxSimilarity = 0;
  for (const existing of input.existingTitlesAndStatements) {
    const titleSim = computeJaccardSimilarity(input.title, existing.title);
    const stmtSim = computeJaccardSimilarity(input.statement, existing.statement);
    const combined = Math.max(titleSim * 0.6 + stmtSim * 0.4, stmtSim);
    if (combined > maxSimilarity) maxSimilarity = combined;
  }
  const originalityScore = Number(Math.max(0, 1 - maxSimilarity).toFixed(3));
  let similarityFlag: "CLEAR" | "POSSIBLE_DUPLICATE" | "DUPLICATE" = "CLEAR";
  if (maxSimilarity >= 0.72) {
    similarityFlag = "DUPLICATE";
    originalityIssues.push(`High similarity (${(maxSimilarity * 100).toFixed(0)}%) with existing question.`);
  } else if (maxSimilarity >= 0.5) {
    similarityFlag = "POSSIBLE_DUPLICATE";
  }

  // Stage C: Solution & Test Validation
  const testIssues: string[] = [];
  if (input.primarySubject === "DSA" || input.primarySubject === "SQL") {
    if (input.testCases.length < 2) {
      testIssues.push("At least 2 test cases (sample + hidden) are required.");
    }
  }

  // Stage D: Difficulty Validation
  const difficultyIssues: string[] = [];
  if (input.primarySubject === "DSA" && input.constraints.length === 0) {
    difficultyIssues.push("Constraints are required to verify difficulty.");
  }

  // Stage E: Subject Validation
  const subjectIssues: string[] = [];
  if (input.topicTags.length === 0) {
    subjectIssues.push("At least one topic tag is required.");
  }
  if (input.primarySubject === "SQL" && !input.subjectPayload?.schemaSql) {
    subjectIssues.push("SQL question requires schemaSql in subjectPayload.");
  }
  if (input.primarySubject === "ENGINEERING_LAB" && !input.subjectPayload?.acceptanceCriteria) {
    subjectIssues.push("Engineering Lab challenge requires acceptanceCriteria.");
  }

  // Stage F: Editorial Validation
  const editorialIssues: string[] = [];
  if (input.editorial.trim().length < 30) {
    editorialIssues.push("Editorial explanation is missing or too short.");
  }
  if (input.primarySubject === "DSA" && (!input.expectedTimeComplexity.trim() || !input.expectedSpaceComplexity.trim())) {
    editorialIssues.push("Expected time and space complexity are required.");
  }
  if (input.hints.length === 0) {
    editorialIssues.push("At least one progressive hint is required.");
  }

  const stages = {
    statement: { passed: statementIssues.length === 0, issues: statementIssues },
    originality: { passed: originalityIssues.length === 0, issues: originalityIssues },
    solutionAndTests: { passed: testIssues.length === 0, issues: testIssues },
    difficulty: { passed: difficultyIssues.length === 0, issues: difficultyIssues },
    subject: { passed: subjectIssues.length === 0, issues: subjectIssues },
    editorial: { passed: editorialIssues.length === 0, issues: editorialIssues },
  };

  const passed = Object.values(stages).every((s) => s.passed);
  return { passed, originalityScore, similarityFlag, stages };
}
