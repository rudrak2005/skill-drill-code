import assert from "node:assert/strict";
import test from "node:test";

import { ProblemProgressService } from "../dist/modules/problems/problem-progress.service.js";

test("submission history returns the saved source snapshot and result metadata for the requested user", async () => {
  const sourceCode = "int main() { return 0; }";
  const createdAt = new Date("2026-10-18T10:00:00.000Z");
  let queriedSubmissionWhere;

  const prisma = {
    problem: {
      async findFirst({ where }) {
        return {
          id: "problem-id",
          slug: where.slug,
          publishedVersion: {
            title: "Two Sum",
            difficulty: "EASY",
          },
        };
      },
    },
    problemSubmission: {
      async count({ where }) {
        assert.equal(where.userId, "user-1");
        assert.equal(where.problemId, "problem-id");
        return 1;
      },
      async findMany({ where, select }) {
        queriedSubmissionWhere = where;
        assert.equal(select.sourceCode, true);

        return [{
          id: "submission-id",
          sourceCode,
          language: "CPP",
          verdict: "ACCEPTED",
          passedTestCases: 2,
          totalTestCases: 2,
          executionTimeMs: 6,
          memoryKb: 888,
          createdAt,
        }];
      },
    },
  };

  const service = Object.create(ProblemProgressService.prototype);
  Object.assign(service, { prisma });

  const result = await service.getSubmissionHistory(
    "user-1",
    "sum-two-values",
    { page: "1", limit: "10" },
  );

  assert.equal(queriedSubmissionWhere.userId, "user-1");
  assert.equal(queriedSubmissionWhere.problemId, "problem-id");
  assert.equal(result.data.length, 1);
  assert.equal(result.data[0].sourceCode, sourceCode);
  assert.equal(result.data[0].verdict, "ACCEPTED");
  assert.equal(result.data[0].passedTestCases, 2);
  assert.equal(result.data[0].totalTestCases, 2);
  assert.equal(result.data[0].executionTimeMs, 6);
  assert.equal(result.data[0].memoryKb, 888);
  assert.equal(result.data[0].submittedAt, createdAt);
});