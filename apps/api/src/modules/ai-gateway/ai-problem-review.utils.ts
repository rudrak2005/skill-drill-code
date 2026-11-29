export const AI_PROBLEM_REVIEW_VERSION = "day45-human-review-v1";

export type ReviewDecision = "APPROVE" | "REJECT";
export type ReviewStatus = "NOT_SUBMITTED" | "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "PUBLISHED";

export function parseReviewerIds(value: string | undefined): Set<string> {
  return new Set(
    (value ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
  );
}

export function isAuthorizedProblemReviewer(input: {
  reviewerId: string;
  authorId?: string;
  allowlistedReviewerIds: Set<string>;
  allowSelfReviewInDevelopment: boolean;
}): boolean {
  if (input.authorId && input.reviewerId === input.authorId) {
    return input.allowSelfReviewInDevelopment;
  }
  return input.allowlistedReviewerIds.has(input.reviewerId) || input.allowSelfReviewInDevelopment;
}

export function getReviewSubmissionBlocker(input: {
  variantStatus: string;
  reviewStatus: string;
  validationStatus: string | null;
  similarityStatus: string | null;
  independentComparisonCount: number;
}): string | null {
  if (input.variantStatus !== "DRAFT") return "Only a DRAFT variant can be submitted for review.";
  if (input.reviewStatus !== "NOT_SUBMITTED") return "This variant has already entered the review workflow.";
  if (input.validationStatus !== "PASSED") return "A latest PASSED test-suite validation is required before review.";
  if (input.independentComparisonCount < 1) return "At least one independent similarity comparison is required.";
  if (input.similarityStatus === "DUPLICATE_RISK" || input.similarityStatus === "SUPERFICIAL_REWRITE") {
    return "Similarity assessment flagged duplicate risk or a superficial rewrite; resolve it before review.";
  }
  if (input.similarityStatus !== "NOVEL_CANDIDATE" && input.similarityStatus !== "REVIEW_REQUIRED") {
    return "A usable similarity assessment is required before review.";
  }
  return null;
}

export function getDecisionTransition(currentStatus: string, decision: ReviewDecision): "APPROVED" | "REJECTED" {
  if (currentStatus !== "PENDING_REVIEW") {
    throw new Error("Only a PENDING_REVIEW variant can receive a decision.");
  }
  return decision === "APPROVE" ? "APPROVED" : "REJECTED";
}

export function getPublishBlocker(input: {
  reviewStatus: string;
  confirmation: string;
  validationStatus: string | null;
  similarityStatus: string | null;
}): string | null {
  if (input.confirmation !== "PUBLISH") return "Explicit PUBLISH confirmation is required.";
  if (input.reviewStatus !== "APPROVED") return "Only an APPROVED variant can be published.";
  if (input.validationStatus !== "PASSED") return "A latest PASSED validation is required at publish time.";
  if (input.similarityStatus !== "NOVEL_CANDIDATE" && input.similarityStatus !== "REVIEW_REQUIRED") {
    return "The latest similarity assessment does not permit publication.";
  }
  return null;
}
