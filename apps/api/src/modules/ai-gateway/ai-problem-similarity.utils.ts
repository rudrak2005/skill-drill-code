/**
 * Day 44: deterministic lexical, semantic-proxy, and structural similarity.
 * This v1 deliberately does not call an external embedding model or execute
 * candidate code. It is a review signal, not a publication decision.
 */
export const AI_PROBLEM_SIMILARITY_VERSION = "day44-similarity-v1" as const;

export const AI_PROBLEM_SIMILARITY_THRESHOLDS = {
  duplicateRisk: 90,
  reviewRequired: 72,
  superficialParentText: 82,
  superficialParentSemantic: 86,
  superficialParentStructural: 90,
  persistedPeerComparisons: 20,
  corpusPerType: 100,
} as const;

export type SimilarityEntityType = "PARENT_DNA" | "DNA" | "VARIANT";
export type SimilarityStatus =
  | "SUPERFICIAL_REWRITE"
  | "DUPLICATE_RISK"
  | "REVIEW_REQUIRED"
  | "NOVEL_CANDIDATE"
  | "INSUFFICIENT_COMPARISON";

export type SimilarityDocument = {
  id: string;
  entityType: SimilarityEntityType;
  title: string;
  algorithm: string;
  dataStructures: string[];
  inputSpec: string;
  outputSpec: string;
  constraints: string[];
  objective: string;
  simulationModel: string;
  interviewAngle: string;
  transformationSummary?: string | null;
  variantType?: string | null;
  difficultyClass?: string | null;
};

export type SimilarityComparison = {
  referenceType: SimilarityEntityType;
  referenceEntityId: string;
  isParent: boolean;
  textSimilarity: number;
  semanticSimilarity: number;
  structuralSimilarity: number;
  compositeSimilarity: number;
  matchedSignals: string[];
  summary: string;
};

export type SimilarityAssessment = {
  algorithmVersion: typeof AI_PROBLEM_SIMILARITY_VERSION;
  status: SimilarityStatus;
  superficialRewrite: boolean;
  textSimilarity: number | null;
  semanticSimilarity: number | null;
  structuralSimilarity: number | null;
  maxSimilarity: number | null;
  noveltyScore: number | null;
  comparisonCount: number;
  parentComparison: SimilarityComparison;
  peerComparisons: SimilarityComparison[];
  summary: string;
};

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "in", "into", "is", "it", "of", "on", "or", "that", "the", "their", "then", "this", "to", "using", "with", "where", "when", "each", "every", "must", "should", "will", "can", "given", "return", "returns", "compute", "find", "determine", "calculate", "integer", "integers",
]);

const SEMANTIC_CANONICAL: Record<string, string> = {
  sum: "aggregate", summation: "aggregate", aggregation: "aggregate", aggregate: "aggregate", total: "aggregate", cumulative: "aggregate",
  contiguous: "contiguous_window", consecutive: "contiguous_window", window: "contiguous_window", windows: "contiguous_window", batch: "contiguous_window", batches: "contiguous_window", segment: "contiguous_window", segments: "contiguous_window", subarray: "contiguous_window", substring: "contiguous_window",
  array: "sequence", arrays: "sequence", readings: "sequence", reading: "sequence", values: "sequence", nums: "sequence", sequence: "sequence", stream: "sequence", list: "sequence",
  moving: "sliding", slide: "sliding", sliding: "sliding", rolling: "sliding",
  largest: "maximum", max: "maximum", maximum: "maximum", smallest: "minimum", min: "minimum", minimum: "minimum",
  fast: "efficiency", efficient: "efficiency", optimize: "efficiency", optimized: "efficiency", complexity: "efficiency", performance: "efficiency",
  telemetry: "sensor_data", sensor: "sensor_data", sensors: "sensor_data", measurement: "sensor_data", measurements: "sensor_data",
  ordered: "order", chronological: "order", sorted: "order",
};

function normalizeText(value: string | null | undefined): string {
  return String(value ?? "")
    .slice(0, 16000)
    .toLocaleLowerCase("en-US")
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function tokensFor(value: string | null | undefined): string[] {
  return normalizeText(value)
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token))
    .slice(0, 6000);
}

function setJaccard(leftValues: Iterable<string>, rightValues: Iterable<string>): number {
  const left = new Set(leftValues);
  const right = new Set(rightValues);
  if (left.size === 0 && right.size === 0) return 0;
  let intersection = 0;
  for (const item of left) if (right.has(item)) intersection += 1;
  return intersection / (left.size + right.size - intersection);
}

function shingles(tokens: string[]): Set<string> {
  const result = new Set<string>();
  for (let index = 0; index < tokens.length; index += 1) {
    result.add(`u:${tokens[index]}`);
    if (index + 1 < tokens.length) result.add(`b:${tokens[index]}_${tokens[index + 1]}`);
  }
  return result;
}

function documentText(document: SimilarityDocument): string {
  return [
    document.title,
    document.algorithm,
    ...(document.dataStructures ?? []),
    document.inputSpec,
    document.outputSpec,
    ...(document.constraints ?? []),
    document.objective,
    document.simulationModel,
    document.interviewAngle,
    document.transformationSummary ?? "",
    document.variantType ?? "",
  ].join(" ");
}

function semanticTokens(document: SimilarityDocument): Set<string> {
  const result = new Set<string>();
  const allText = documentText(document);
  for (const token of tokensFor(allText)) result.add(SEMANTIC_CANONICAL[token] ?? token);
  const algorithm = normalizeText(document.algorithm);
  if (algorithm.includes("sliding window") || algorithm.includes("sliding-window") || algorithm.includes("sliding_window")) result.add("algorithm_sliding_window");
  return result;
}

function featureSet(text: string, patterns: Array<[string, RegExp]>): Set<string> {
  const normalized = normalizeText(text);
  const result = new Set<string>();
  for (const [name, pattern] of patterns) if (pattern.test(normalized)) result.add(name);
  return result;
}

function structureSimilarity(left: SimilarityDocument, right: SimilarityDocument): number {
  const algorithmLeft = tokensFor(left.algorithm);
  const algorithmRight = tokensFor(right.algorithm);
  const algorithm = setJaccard(algorithmLeft, algorithmRight);
  const dataStructures = setJaccard(
    (left.dataStructures ?? []).map((value) => normalizeText(value)).filter(Boolean),
    (right.dataStructures ?? []).map((value) => normalizeText(value)).filter(Boolean),
  );
  const inputPatterns: Array<[string, RegExp]> = [
    ["array_input", /\b(array|list|sequence|readings|nums|values)\b/],
    ["integer_values", /\b(integer|int|number|numeric)\b/],
    ["window_parameter", /\b(k|window|window size|windowSize|batch size)\b/],
    ["bounded_length", /\b(length|size|n)\b/],
    ["ordered_input", /\b(order|ordered|chronological|left to right)\b/],
  ];
  const outputPatterns: Array<[string, RegExp]> = [
    ["array_output", /\b(array|list|sequence|output array)\b/],
    ["aggregated_value", /\b(sum|aggregate|total|maximum|minimum|count)\b/],
    ["per_window_output", /\b(each|every|consecutive|window|batch|subarray)\b/],
    ["preserved_order", /\b(order|ordered|left to right|chronological)\b/],
  ];
  const inputShape = setJaccard(featureSet(left.inputSpec, inputPatterns), featureSet(right.inputSpec, inputPatterns));
  const outputShape = setJaccard(featureSet(left.outputSpec, outputPatterns), featureSet(right.outputSpec, outputPatterns));
  const constraintSignature = (document: SimilarityDocument) => (document.constraints ?? []).map((constraint) =>
    normalizeText(constraint).replace(/\b(readings|nums|arr|array|values)\b/g, "sequence")
      .replace(/\s+/g, " ").trim()).filter(Boolean);
  const constraints = setJaccard(constraintSignature(left), constraintSignature(right));
  const result = (algorithm * 0.35) + (dataStructures * 0.15) + (inputShape * 0.2) + (outputShape * 0.15) + (constraints * 0.15);
  return roundPercent(result * 100);
}

function roundPercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value * 100) / 100));
}

function compareDocuments(candidate: SimilarityDocument, reference: SimilarityDocument, isParent: boolean): SimilarityComparison {
  const candidateTokens = tokensFor(documentText(candidate));
  const referenceTokens = tokensFor(documentText(reference));
  const textSimilarity = roundPercent(setJaccard(shingles(candidateTokens), shingles(referenceTokens)) * 100);
  const semanticSimilarity = roundPercent(setJaccard(semanticTokens(candidate), semanticTokens(reference)) * 100);
  const structural = structureSimilarity(candidate, reference);
  const compositeSimilarity = roundPercent(textSimilarity * 0.35 + semanticSimilarity * 0.4 + structural * 0.25);
  const matchedSignals: string[] = [];
  if (normalizeText(candidate.algorithm) === normalizeText(reference.algorithm)) matchedSignals.push("same_algorithm");
  const overlapStructures = (candidate.dataStructures ?? []).filter((value) =>
    (reference.dataStructures ?? []).some((other) => normalizeText(value) === normalizeText(other)));
  if (overlapStructures.length) matchedSignals.push(`shared_data_structures:${overlapStructures.map(normalizeText).join(",")}`);
  if (textSimilarity >= 70) matchedSignals.push("high_text_overlap");
  if (semanticSimilarity >= 75) matchedSignals.push("high_semantic_proxy_overlap");
  if (structural >= 80) matchedSignals.push("high_structural_overlap");
  if (isParent) matchedSignals.push("lineage_parent_not_peer_duplicate");
  return {
    referenceType: reference.entityType,
    referenceEntityId: reference.id,
    isParent,
    textSimilarity,
    semanticSimilarity,
    structuralSimilarity: structural,
    compositeSimilarity,
    matchedSignals,
    summary: isParent
      ? "Compared with the source Problem DNA to detect a potentially superficial transformation; parent similarity is not counted as an independent-corpus duplicate."
      : "Compared with an owner-scoped existing Problem DNA or Variant using text, semantic-proxy, and structural signals.",
  };
}

export function assessProblemVariantNovelty(
  candidate: SimilarityDocument,
  parentDna: SimilarityDocument,
  references: SimilarityDocument[],
): SimilarityAssessment {
  const parentComparison = compareDocuments(candidate, { ...parentDna, entityType: "PARENT_DNA" }, true);
  const parentSuperficial =
    parentComparison.textSimilarity >= AI_PROBLEM_SIMILARITY_THRESHOLDS.superficialParentText &&
    parentComparison.semanticSimilarity >= AI_PROBLEM_SIMILARITY_THRESHOLDS.superficialParentSemantic &&
    parentComparison.structuralSimilarity >= AI_PROBLEM_SIMILARITY_THRESHOLDS.superficialParentStructural;

  const uniqueReferences = new Map<string, SimilarityDocument>();
  for (const reference of references) {
    if (reference.id === candidate.id || reference.id === parentDna.id) continue;
    uniqueReferences.set(`${reference.entityType}:${reference.id}`, reference);
  }
  const peerComparisons = [...uniqueReferences.values()]
    .map((reference) => compareDocuments(candidate, reference, false))
    .sort((a, b) => b.compositeSimilarity - a.compositeSimilarity || a.referenceType.localeCompare(b.referenceType) || a.referenceEntityId.localeCompare(b.referenceEntityId));
  const best = peerComparisons[0] ?? null;
  let status: SimilarityStatus;
  let summary: string;
  if (parentSuperficial) {
    status = "SUPERFICIAL_REWRITE";
    summary = "The candidate remains very close to its parent DNA across text, semantic-proxy, and structural signals. Reject it from automatic novelty clearance and send it for material-transformation review.";
  } else if (best && best.compositeSimilarity >= AI_PROBLEM_SIMILARITY_THRESHOLDS.duplicateRisk) {
    status = "DUPLICATE_RISK";
    summary = "A highly similar owner-scoped DNA or variant was found. Do not treat this candidate as novel; human review is required.";
  } else if (best && best.compositeSimilarity >= AI_PROBLEM_SIMILARITY_THRESHOLDS.reviewRequired) {
    status = "REVIEW_REQUIRED";
    summary = "Meaningful similarity signals were found. Keep the candidate in draft pending human review.";
  } else if (peerComparisons.length === 0) {
    status = "INSUFFICIENT_COMPARISON";
    summary = "No independent owner-scoped comparison records were available. This run cannot establish novelty.";
  } else {
    status = "NOVEL_CANDIDATE";
    summary = "No high-similarity owner-scoped comparison was found in the bounded corpus. This is a novelty candidate, not a publication approval.";
  }

  return {
    algorithmVersion: AI_PROBLEM_SIMILARITY_VERSION,
    status,
    superficialRewrite: parentSuperficial,
    textSimilarity: best?.textSimilarity ?? null,
    semanticSimilarity: best?.semanticSimilarity ?? null,
    structuralSimilarity: best?.structuralSimilarity ?? null,
    maxSimilarity: best?.compositeSimilarity ?? null,
    noveltyScore: best ? roundPercent(100 - best.compositeSimilarity) : null,
    comparisonCount: peerComparisons.length,
    parentComparison,
    peerComparisons,
    summary,
  };
}
