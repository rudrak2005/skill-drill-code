import { BadRequestException } from "@nestjs/common";
import { CreateProblemDraftDto } from "./dto/create-problem-draft.dto.js";

export function assertValidProblemDraft(
  draft: CreateProblemDraftDto,
): void {
  const errors: string[] = [];

  if (draft.slug !== draft.slug.trim()) {
    errors.push("Slug must not contain surrounding whitespace.");
  }

  if (draft.title.trim().length < 3) {
    errors.push("Title must contain at least 3 non-space characters.");
  }

  if (draft.statement.trim().length < 20) {
    errors.push("Statement must contain at least 20 non-space characters.");
  }

  if (
    draft.visibility === "ORGANIZATION" &&
    !draft.organizationId
  ) {
    errors.push(
      "An organization must be selected for organization visibility.",
    );
  }

  if (
    !draft.testCases.some((testCase) => testCase.visibility === "SAMPLE")
  ) {
    errors.push("At least one sample test case is required.");
  }

  if (
    !draft.testCases.some((testCase) => testCase.visibility === "HIDDEN")
  ) {
    errors.push("At least one hidden test case is required.");
  }

  const languages = draft.referenceSolutions.map(
    (solution) => solution.language,
  );

  if (new Set(languages).size !== languages.length) {
    errors.push(
      "Only one reference solution per programming language is allowed.",
    );
  }

  const topicIds = draft.topicIds ?? [];
  if (new Set(topicIds).size !== topicIds.length) {
    errors.push("Duplicate topic IDs are not allowed.");
  }

  const tagIds = draft.tagIds ?? [];
  if (new Set(tagIds).size !== tagIds.length) {
    errors.push("Duplicate tag IDs are not allowed.");
  }

  if (errors.length > 0) {
    throw new BadRequestException({
      message: "Problem draft validation failed.",
      errors,
    });
  }
}