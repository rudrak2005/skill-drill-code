import { describe, expect, it } from "vitest";
import {
  build90DayHeatmap,
  buildAiCoachInsight,
  buildRecentActivities,
  buildWeeklyPerformance,
} from "./home-types";

describe("Home Page data helpers", () => {
  it("builds a 90-day heatmap and counts active days and weekly solves", () => {
    const todayIso = new Date().toISOString();
    const res = build90DayHeatmap([
      {
        submissionId: "1",
        problemSlug: "two-sum",
        problemTitle: "Two Sum",
        difficulty: "ROOKIE",
        language: "TypeScript",
        verdict: "ACCEPTED",
        passedTestCases: 5,
        totalTestCases: 5,
        executionTimeMs: 12,
        submittedAt: todayIso,
      },
      {
        submissionId: "2",
        problemSlug: "two-sum",
        problemTitle: "Two Sum",
        difficulty: "ROOKIE",
        language: "TypeScript",
        verdict: "WRONG_ANSWER",
        passedTestCases: 3,
        totalTestCases: 5,
        executionTimeMs: 14,
        submittedAt: todayIso,
      },
    ]);

    expect(res.days).toHaveLength(90);
    expect(res.activeDays).toBe(1);
    expect(res.solvedThisWeek).toBe(1);
  });

  it("builds 7-day weekly performance points", () => {
    const todayIso = new Date().toISOString();
    const points = buildWeeklyPerformance([
      {
        submissionId: "1",
        problemSlug: "valid-parentheses",
        problemTitle: "Valid Parentheses",
        difficulty: "ROOKIE",
        language: "Python",
        verdict: "ACCEPTED",
        passedTestCases: 4,
        totalTestCases: 4,
        executionTimeMs: 20,
        submittedAt: todayIso,
      },
    ]);

    expect(points).toHaveLength(7);
    expect(points[6]?.solvedCount).toBe(1);
    expect(points[6]?.submissionCount).toBe(1);
  });

  it("derives strongest and weakest topics from real topic statistics", () => {
    const insight = buildAiCoachInsight(
      [
        {
          topicSlug: "arrays",
          topicName: "Arrays",
          attemptedProblems: 5,
          solvedProblems: 5,
          submissions: 6,
          acceptedSubmissions: 5,
          accuracyPercent: 83,
          retryAttempts: 1,
          averageSolveTimeSeconds: 320,
        },
        {
          topicSlug: "binary-search",
          topicName: "Binary Search",
          attemptedProblems: 4,
          solvedProblems: 1,
          submissions: 5,
          acceptedSubmissions: 1,
          accuracyPercent: 20,
          retryAttempts: 4,
          averageSolveTimeSeconds: 900,
        },
      ],
      [
        {
          strategy: "WEAK_TOPIC",
          priorityScore: 95,
          reason: "Improve Binary Search on Answer",
          problemId: "p1",
          problemSlug: "koko-eating-bananas",
          problemTitle: "Koko Eating Bananas",
          difficulty: "CORE",
        },
      ],
    );

    expect(insight.strongestTopic?.name).toBe("Arrays");
    expect(insight.weakestTopic?.name).toBe("Binary Search");
    expect(insight.suggestion).toContain("Binary Search");
    expect(insight.suggestion).toContain("Koko Eating Bananas");
  });

  it("merges and limits recent activity to latest 5 items", () => {
    const now = Date.now();
    const activities = buildRecentActivities(
      {
        totals: {
          submissions: 6,
          acceptedSubmissions: 4,
          solvedProblems: 3,
          acceptanceRatePercent: 67,
        },
        recentSubmissions: Array.from({ length: 6 }).map((_, idx) => ({
          submissionId: `s-${idx}`,
          problemSlug: `prob-${idx}`,
          problemTitle: `Problem ${idx}`,
          difficulty: "CORE",
          language: "C++",
          verdict: idx % 2 === 0 ? "ACCEPTED" : "WRONG_ANSWER",
          passedTestCases: 4,
          totalTestCases: 5,
          executionTimeMs: 15,
          submittedAt: new Date(now - idx * 60000).toISOString(),
        })),
      },
      null,
    );

    expect(activities).toHaveLength(5);
  });
});
