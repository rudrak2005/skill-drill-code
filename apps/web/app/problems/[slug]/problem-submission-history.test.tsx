import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  getProblemSubmissionHistory,
  type ProblemSubmissionHistoryResponse,
} from "../../../lib/problems-api";

import { ProblemSubmissionHistory } from "./problem-submission-history";

vi.mock("../../../lib/problems-api", () => ({
  getProblemSubmissionHistory: vi.fn(),
}));

const SLUG = "sum-two-values";
const mockedGetHistory = vi.mocked(getProblemSubmissionHistory);

function createResponse(
  includeSubmission: boolean,
): ProblemSubmissionHistoryResponse {
  const response = {
    problem: {
      slug: SLUG,
      title: "Two Sum",
      difficulty: "EASY",
    },
    data: includeSubmission
      ? [
          {
            submissionId: "test-submission-1",
            sourceCode: "int main() { return 0; }",
            verdict: "ACCEPTED",
            submittedAt: "2026-10-18T10:00:00.000Z",
            language: "CPP",
            passedTestCases: 2,
            totalTestCases: 2,
            executionTimeMs: 6,
            memoryKb: 888,
          },
        ]
      : [],
    pagination: {
      page: 1,
      limit: 10,
      total: includeSubmission ? 1 : 0,
      totalPages: includeSubmission ? 1 : 0,
    },
  };

  return response as unknown as ProblemSubmissionHistoryResponse;
}

describe("Problem submission history", () => {
  beforeEach(() => {
    mockedGetHistory.mockReset();
  });

  it("reloads the history after a submission completes for this problem", async () => {
    mockedGetHistory
      .mockResolvedValueOnce(createResponse(false))
      .mockResolvedValueOnce(createResponse(true));

    render(<ProblemSubmissionHistory slug={SLUG} />);

    expect(await screen.findByText("No submissions yet")).toBeInTheDocument();

    expect(mockedGetHistory).toHaveBeenCalledTimes(1);

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent("algoarenaai:submission-completed", {
          detail: {
            slug: SLUG,
            submissionId: "test-submission-1",
          },
        }),
      );
    });

    await waitFor(() => {
      expect(mockedGetHistory).toHaveBeenCalledTimes(2);
    });

    expect(await screen.findByText("Accepted")).toBeInTheDocument();
    expect(screen.getByText("2/2")).toBeInTheDocument();
    expect(screen.getByText("int main() { return 0; }")).toBeInTheDocument();
  });

  it("does not reload the history for a different problem's submission event", async () => {
    mockedGetHistory.mockResolvedValue(createResponse(false));

    render(<ProblemSubmissionHistory slug={SLUG} />);

    expect(await screen.findByText("No submissions yet")).toBeInTheDocument();
    expect(mockedGetHistory).toHaveBeenCalledTimes(1);

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent("algoarenaai:submission-completed", {
          detail: {
            slug: "another-problem",
            submissionId: "unrelated-submission",
          },
        }),
      );
    });

    expect(mockedGetHistory).toHaveBeenCalledTimes(1);
  });
});