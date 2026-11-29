import assert from "node:assert/strict";
import { test } from "node:test";
import {
  SQL_WORKSPACE_VERSION,
  validateSafeUserSql,
  executeSandboxedQuery,
  compareQueryResults,
  getTableSamples,
  DEFAULT_SQL_CHALLENGES,
} from "../dist/modules/sql-workspace/sql-workspace.utils.js";
import { SqlWorkspaceService } from "../dist/modules/sql-workspace/sql-workspace.service.js";

test("Day 49 SQL workspace is versioned and ships default challenges", () => {
  assert.equal(SQL_WORKSPACE_VERSION, "day49-sql-workspace-v1");
  assert.ok(DEFAULT_SQL_CHALLENGES.length >= 4);
});

test("validateSafeUserSql allows SELECT/WITH and blocks destructive/multi-statement SQL", () => {
  assert.equal(validateSafeUserSql("SELECT * FROM users;").valid, true);
  assert.equal(validateSafeUserSql("WITH cte AS (SELECT 1) SELECT * FROM cte").valid, true);

  assert.equal(validateSafeUserSql("").valid, false);
  assert.equal(validateSafeUserSql("DROP TABLE users;").valid, false);
  assert.equal(validateSafeUserSql("DELETE FROM users WHERE id = 1;").valid, false);
  assert.equal(validateSafeUserSql("SELECT 1; SELECT 2;").valid, false);
  assert.equal(validateSafeUserSql("ATTACH DATABASE 'x.db' AS x;").valid, false);
});

test("executeSandboxedQuery executes queries in isolated memory DB and extracts query plan", () => {
  const challenge = DEFAULT_SQL_CHALLENGES[0]; // high-earning-employees
  const res = executeSandboxedQuery(challenge.schemaSql, challenge.seedSql, challenge.solutionSql);

  assert.equal(res.success, true);
  assert.deepEqual(res.columns, ["employee_name", "department_name", "salary"]);
  assert.equal(res.rowCount, 4);
  assert.equal(res.rows[0].employee_name, "Ananya Roy");
  assert.equal(res.rows[0].salary, 130000);
  assert.ok(res.performance.executionTimeMs >= 0);
  assert.ok(Array.isArray(res.performance.queryPlan));
  assert.ok(res.performance.queryPlan.length > 0);
});

test("compareQueryResults validates ordered and unordered result sets accurately", () => {
  const expectedCols = ["id", "name"];
  const expectedRows = [
    { id: 1, name: "Alice" },
    { id: 2, name: "Bob" },
  ];

  // Exact match
  assert.equal(
    compareQueryResults(["id", "name"], expectedRows, expectedCols, expectedRows, true).matched,
    true,
  );

  // Out of order when orderSensitive = true -> fails
  const reversed = [
    { id: 2, name: "Bob" },
    { id: 1, name: "Alice" },
  ];
  assert.equal(
    compareQueryResults(["id", "name"], reversed, expectedCols, expectedRows, true).matched,
    false,
  );

  // Out of order when orderSensitive = false -> passes
  assert.equal(
    compareQueryResults(["id", "name"], reversed, expectedCols, expectedRows, false).matched,
    true,
  );

  // Missing column -> fails
  assert.equal(
    compareQueryResults(["id"], [{ id: 1 }, { id: 2 }], expectedCols, expectedRows, false).matched,
    false,
  );
});

test("getTableSamples returns up to N preview rows per table", () => {
  const challenge = DEFAULT_SQL_CHALLENGES[0];
  const samples = getTableSamples(challenge.schemaSql, challenge.seedSql, ["departments", "employees"], 3);

  assert.equal(samples.departments.length, 3);
  assert.equal(samples.employees.length, 3);
});

test("SqlWorkspaceService submitQuery validates ACCEPTED vs WRONG_ANSWER and persists submission", async () => {
  const challenge = DEFAULT_SQL_CHALLENGES[0];
  const service = new SqlWorkspaceService();

  const createdSubmissions = [];
  service.prisma = {
    sqlChallenge: {
      async count() {
        return 1;
      },
      async findUnique() {
        return {
          id: "chal-1",
          ...challenge,
          isPublished: true,
        };
      },
    },
    sqlSubmission: {
      async create({ data }) {
        const record = { id: `sub-${createdSubmissions.length + 1}`, ...data };
        createdSubmissions.push(record);
        return record;
      },
    },
  };

  // Correct submission
  const accepted = await service.submitQuery("user-1", challenge.slug, challenge.solutionSql);
  assert.equal(accepted.verdict, "ACCEPTED");
  assert.equal(accepted.rowCount, 4);

  // Wrong answer submission
  const wrong = await service.submitQuery("user-1", challenge.slug, "SELECT name FROM employees;");
  assert.equal(wrong.verdict, "WRONG_ANSWER");

  // Security blocked submission
  const blocked = await service.submitQuery("user-1", challenge.slug, "DROP TABLE employees;");
  assert.equal(blocked.verdict, "SECURITY_BLOCKED");

  assert.equal(createdSubmissions.length, 3);
});
