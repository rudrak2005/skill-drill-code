import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { DailyChallengeClient } from "./daily-challenge-client";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const todayPayload = {
  success: true,
  data: {
    date: "2026-10-18",
    challenge: {
      slug: "two-sum",
      title: "Two Sum",
      difficulty: "ROOKIE",
      statement: "Given an array of integers, return two indices that add up to target.",
      topicSlug: "arrays",
      topicName: "Arrays",
      topics: [{ slug: "arrays", name: "Arrays" }],
    },
    completed: true,
    completedAt: "2026-10-18T09:00:00.000Z",
    streak: { current: 3, longest: 7, lastCompletedDate: "2026-10-18" },
  },
};

const historyPayload = {
  success: true,
  data: {
    data: [
      {
        date: "2026-10-18",
        completed: true,
        completedAt: "2026-10-18T09:00:00.000Z",
        problem: {
          slug: "two-sum",
          title: "Two Sum",
          difficulty: "ROOKIE",
          topicSlug: "arrays",
          topicName: "Arrays",
        },
      },
      {
        date: "2026-10-17",
        completed: false,
        completedAt: null,
        problem: {
          slug: "valid-parentheses",
          title: "Valid Parentheses",
          difficulty: "CORE",
          topicSlug: "stack",
          topicName: "Stack",
        },
      },
    ],
    pagination: { page: 1, limit: 14, total: 2, totalPages: 1 },
    streak: { current: 3, longest: 7, lastCompletedDate: "2026-10-18" },
  },
};

function jsonResponse(payload: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  };
}

function installSuccessfulFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) =>
      String(input).endsWith("/daily-challenge/today")
        ? jsonResponse(todayPayload)
        : jsonResponse(historyPayload),
    ),
  );
}

describe("DailyChallengeClient", () => {
  it("renders today's assigned problem and workspace link", async () => {
    installSuccessfulFetch();
    render(<DailyChallengeClient />);

    expect(await screen.findByRole("heading", { name: "Two Sum" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /review solution/i })).toHaveAttribute(
      "href",
      "/problems/two-sum",
    );
  });

  it("shows completion, streak totals, and recent challenge history", async () => {
    installSuccessfulFetch();
    render(<DailyChallengeClient />);

    expect(await screen.findByText("Current streak")).toBeInTheDocument();
    expect(screen.getByText("Longest streak")).toBeInTheDocument();
    expect(screen.getByText("Completed", { selector: "p" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Valid Parentheses" })).toBeInTheDocument();
    expect(screen.getByText("Not completed")).toBeInTheDocument();
  });

  it("provides a login link when the API requires authentication", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        String(input).endsWith("/daily-challenge/today")
          ? jsonResponse({ message: "Authentication required." }, 401)
          : jsonResponse(historyPayload),
      ),
    );
    render(<DailyChallengeClient />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Please log in to view the Daily Challenge.",
    );
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
  });
});
