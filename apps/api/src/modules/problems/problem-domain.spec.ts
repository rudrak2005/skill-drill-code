import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "@jest/globals";

import { CreateProblemDraftDto } from "./dto/create-problem-draft.dto.js";
import { assertValidProblemDraft } from "./problem-domain.js";

function validDraft(): CreateProblemDraftDto {
  return {
    slug: "two-sum",
    title: "Two Sum",
    statement:
      "Given an array and a target, find two distinct elements whose sum equals the target.",
    inputFormat: "The first line contains the array and target.",
    outputFormat: "Return the required answer.",
    difficulty: "CORE",
    visibility: "PRIVATE",
    timeLimitMs: 2000,
    memoryLimitMb: 256,

    constraints: [
      {
        label: "Array length",
        description: "The array must contain valid input values.",
      },
    ],

    examples: [
      {
        input: "2 7 11 15",
        output: "0 1",
        explanation: "The first two values make the target.",
      },
    ],

    testCases: [
      {
        input: "2 7 9",
        expectedOutput: "0 1",
        visibility: "SAMPLE",
      },
      {
        input: "3 4 8",
        expectedOutput: "0 2",
        visibility: "HIDDEN",
      },
    ],

    referenceSolutions: [
      {
        language: "CPP",
        sourceCode: "#include <iostream>\nint main() { return 0; }",
        timeComplexity: "O(n)",
        spaceComplexity: "O(n)",
      },
    ],

    hints: [],
    topicIds: [],
    tagIds: [],
  } as CreateProblemDraftDto;
}

describe("assertValidProblemDraft", () => {
  it("accepts a valid problem draft", () => {
    expect(() => assertValidProblemDraft(validDraft())).not.toThrow();
  });

  it("requires at least one hidden test case", () => {
    const draft = validDraft();
    draft.testCases = draft.testCases.filter(
      (testCase) => testCase.visibility !== "HIDDEN",
    );

    expect(() => assertValidProblemDraft(draft)).toThrow(
      BadRequestException,
    );
  });

  it("requires an organization for organization visibility", () => {
    const draft = validDraft();
    draft.visibility = "ORGANIZATION";
    draft.organizationId = undefined;

    expect(() => assertValidProblemDraft(draft)).toThrow(
      BadRequestException,
    );
  });

  it("rejects duplicate reference-solution languages", () => {
    const draft = validDraft();

    draft.referenceSolutions.push({
      language: "CPP",
      sourceCode: "int main() { return 0; }",
    });

    expect(() => assertValidProblemDraft(draft)).toThrow(
      BadRequestException,
    );
  });

  it("rejects duplicate topic IDs", () => {
    const draft = validDraft();
    const topicId = "123e4567-e89b-42d3-a456-426614174000";

    draft.topicIds = [topicId, topicId];

    expect(() => assertValidProblemDraft(draft)).toThrow(
      BadRequestException,
    );
  });
});