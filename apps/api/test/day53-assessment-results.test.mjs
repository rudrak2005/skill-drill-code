import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ASSESSMENT_RESULTS_VERSION,
  autoGradeAttemptAnswers,
  computeAssessmentAnalytics,
  exportAssessmentResultsCsv,
} from "../dist/modules/assessments/assessments.utils.js";
import { AssessmentsService } from "../dist/modules/assessments/assessments.service.js";

test("Day 53 Assessment Results is versioned", () => {
  assert.equal(ASSESSMENT_RESULTS_VERSION, "day53-assessment-results-v1");
});

test("autoGradeAttemptAnswers computes partial and full scores accurately", () => {
  const questions = [
    { id: "q1", titleSnapshot: "Two Sum", points: 100 },
    { id: "q2", titleSnapshot: "SQL Joins", points: 100 },
  ];

  const graded = autoGradeAttemptAnswers(questions, [
    { questionId: "q1", passedCases: 5, totalCases: 5 },
    { questionId: "q2", passedCases: 2, totalCases: 4 },
  ]);

  assert.equal(graded.autoScore, 150);
  assert.equal(graded.maxPossibleScore, 200);
  assert.equal(graded.breakdown[0].verdict, "ACCEPTED");
  assert.equal(graded.breakdown[1].verdict, "PARTIAL");
});

test("computeAssessmentAnalytics computes averages, pass rate, and tab telemetry", () => {
  const analytics = computeAssessmentAnalytics(200, [
    { status: "SUBMITTED", totalScore: 180, tabSwitchCount: 0 },
    { status: "SUBMITTED", totalScore: 100, tabSwitchCount: 2 },
    { status: "IN_PROGRESS", totalScore: 0, tabSwitchCount: 1 },
  ]);

  assert.equal(analytics.totalAttempts, 3);
  assert.equal(analytics.submittedCount, 2);
  assert.equal(analytics.averageScore, 140);
  assert.equal(analytics.highestScore, 180);
  assert.equal(analytics.lowestScore, 100);
  assert.equal(analytics.passRatePercent, 50); // 180 >= 120, 100 < 120
  assert.equal(analytics.averageTabSwitches, 1);
});

test("exportAssessmentResultsCsv formats valid CSV output", () => {
  const csv = exportAssessmentResultsCsv("Backend Test", [
    {
      candidateEmail: "dev@example.com",
      attemptNumber: 1,
      status: "SUBMITTED",
      gradingStatus: "AUTO_GRADED",
      autoScore: 150,
      manualScore: 10,
      totalScore: 160,
      tabSwitchCount: 1,
      submittedAt: "2026-11-26T10:00:00.000Z",
    },
  ]);

  assert.ok(csv.includes('"Assessment","Candidate Email"'));
  assert.ok(csv.includes('"Backend Test","dev@example.com","1","SUBMITTED"'));
});

test("AssessmentsService manualGradeAttempt updates totalScore and gradingStatus", async () => {
  const service = new AssessmentsService();
  let updatedRecord = null;

  service.prisma = {
    assessment: {
      async findFirst() {
        return { id: "assess-1", creatorId: "creator-1" };
      },
    },
    assessmentAttempt: {
      async findFirst() {
        return { id: "att-1", assessmentId: "assess-1", autoScore: 120, manualScore: 0 };
      },
      async update({ data }) {
        updatedRecord = { id: "att-1", autoScore: 120, ...data };
        return updatedRecord;
      },
    },
  };

  const res = await service.manualGradeAttempt("assess-1", "att-1", "creator-1", {
    manualScore: 25,
    reviewerNote: "Great edge-case handling",
  });

  assert.equal(res.attempt.totalScore, 145);
  assert.equal(res.attempt.gradingStatus, "MANUAL_REVIEWED");
  assert.equal(res.attempt.reviewerNote, "Great edge-case handling");
});
