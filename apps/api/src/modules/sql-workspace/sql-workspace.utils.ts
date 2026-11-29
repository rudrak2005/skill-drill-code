import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export const SQL_WORKSPACE_VERSION = "day49-sql-workspace-v1";
export const MAX_SANDBOX_ROWS = 500;

interface SqliteStatement {
  all: (...params: unknown[]) => Array<Record<string, unknown>>;
}

interface SqliteDatabase {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatement;
  close: () => void;
}

function createMemoryDb(): SqliteDatabase {
  const sqlite = require("node:sqlite") as {
    DatabaseSync: new (location: string) => SqliteDatabase;
  };
  return new sqlite.DatabaseSync(":memory:");
}

export interface SqlTableMetadata {
  name: string;
  columns: Array<{ name: string; type: string; key?: string }>;
}

export interface SqlSeedChallengeInput {
  slug: string;
  title: string;
  difficulty: string;
  topic: string;
  description: string;
  schemaSql: string;
  seedSql: string;
  solutionSql: string;
  orderSensitive: boolean;
  performanceHint: string;
  expectedTablesJson: SqlTableMetadata[];
}

export interface QueryPlanStep {
  id: number;
  parent: number;
  detail: string;
}

export interface PerformanceAnalysis {
  executionTimeMs: number;
  rating: "OPTIMAL" | "GOOD" | "NEEDS_OPTIMIZATION";
  usesIndex: boolean;
  hasFullTableScan: boolean;
  notes: string[];
  queryPlan: QueryPlanStep[];
}

export interface SandboxExecutionResult {
  success: boolean;
  columns: string[];
  rows: Array<Record<string, unknown>>;
  rowCount: number;
  truncated: boolean;
  performance: PerformanceAnalysis;
  errorMessage?: string;
}

export interface ResultComparison {
  matched: boolean;
  reason?: string;
}

const FORBIDDEN_KEYWORDS = [
  "ATTACH",
  "DETACH",
  "PRAGMA",
  "VACUUM",
  "LOAD_EXTENSION",
  "DROP",
  "ALTER",
  "TRUNCATE",
  "DELETE",
  "UPDATE",
  "INSERT",
  "CREATE",
];

export function validateSafeUserSql(sql: string): { valid: boolean; reason?: string } {
  const trimmed = sql.trim();
  if (!trimmed) {
    return { valid: false, reason: "SQL query cannot be empty." };
  }

  // Strip comments and string literals before keyword scanning
  const stripped = trimmed
    .replace(/--.*$/gm, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/'[^']*'/g, "''");

  // Disallow multi-statement injection (trailing semicolon is allowed)
  const withoutTrailingSemicolon = stripped.replace(/;\s*$/, "");
  if (withoutTrailingSemicolon.includes(";")) {
    return {
      valid: false,
      reason: "Only a single SELECT or WITH query statement is allowed per execution.",
    };
  }

  for (const kw of FORBIDDEN_KEYWORDS) {
    const regex = new RegExp(`\\b${kw}\\b`, "i");
    if (regex.test(withoutTrailingSemicolon)) {
      return {
        valid: false,
        reason: `Statement contains restricted keyword "${kw}". Only read-only SELECT / WITH queries are allowed in the sandbox.`,
      };
    }
  }

  if (!/^\s*(SELECT|WITH|EXPLAIN)\b/i.test(stripped)) {
    return {
      valid: false,
      reason: "Query must start with SELECT or WITH.",
    };
  }

  return { valid: true };
}

export function analyzeQueryPlan(
  queryPlan: QueryPlanStep[],
  executionTimeMs: number,
): PerformanceAnalysis {
  const details = queryPlan.map((s) => s.detail.toUpperCase());
  const usesIndex = details.some(
    (d) => d.includes("USING INDEX") || d.includes("USING COVERING INDEX") || d.includes("SEARCH"),
  );
  const hasFullTableScan = details.some((d) => d.includes("SCAN ") && !d.includes("USING"));

  const notes: string[] = [];
  if (usesIndex) {
    notes.push("Query leverages an index search for fast row lookup.");
  }
  if (hasFullTableScan) {
    notes.push("Full table scan detected in query plan; consider filtering on indexed columns where possible.");
  }
  if (details.some((d) => d.includes("TEMP B-TREE"))) {
    notes.push("Temporary B-Tree used for sorting or grouping.");
  }
  if (notes.length === 0) {
    notes.push("Query plan executed cleanly within acceptable thresholds.");
  }

  let rating: "OPTIMAL" | "GOOD" | "NEEDS_OPTIMIZATION" = "GOOD";
  if (executionTimeMs <= 5 && (usesIndex || !hasFullTableScan)) {
    rating = "OPTIMAL";
  } else if (executionTimeMs > 25 || (hasFullTableScan && !usesIndex && details.length > 2)) {
    rating = "NEEDS_OPTIMIZATION";
  }

  return {
    executionTimeMs: Number(executionTimeMs.toFixed(3)),
    rating,
    usesIndex,
    hasFullTableScan,
    notes,
    queryPlan,
  };
}

export function executeSandboxedQuery(
  schemaSql: string,
  seedSql: string,
  userSql: string,
): SandboxExecutionResult {
  const safety = validateSafeUserSql(userSql);
  if (!safety.valid) {
    return {
      success: false,
      columns: [],
      rows: [],
      rowCount: 0,
      truncated: false,
      performance: {
        executionTimeMs: 0,
        rating: "NEEDS_OPTIMIZATION",
        usesIndex: false,
        hasFullTableScan: false,
        notes: [safety.reason || "Blocked by sandbox security check."],
        queryPlan: [],
      },
      errorMessage: safety.reason,
    };
  }

  let db: SqliteDatabase | null = null;
  try {
    db = createMemoryDb();
    db.exec(schemaSql);
    db.exec(seedSql);

    const cleanQuery = userSql.trim().replace(/;\s*$/, "");

    // 1. Inspect query plan
    let queryPlan: QueryPlanStep[] = [];
    try {
      const planRows = db.prepare(`EXPLAIN QUERY PLAN ${cleanQuery}`).all();
      queryPlan = planRows.map((r) => ({
        id: Number(r.id ?? 0),
        parent: Number(r.parent ?? 0),
        detail: String(r.detail ?? ""),
      }));
    } catch {
      queryPlan = [];
    }

    // 2. Measure execution time
    const start = performance.now();
    const rawRows = db.prepare(cleanQuery).all();
    const elapsed = performance.now() - start;

    const truncated = rawRows.length > MAX_SANDBOX_ROWS;
    const slicedRows = truncated ? rawRows.slice(0, MAX_SANDBOX_ROWS) : rawRows;

    // Convert null-prototype objects from node:sqlite to plain objects
    const rows = slicedRows.map((row) => ({ ...row }));
    const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

    return {
      success: true,
      columns,
      rows,
      rowCount: rawRows.length,
      truncated,
      performance: analyzeQueryPlan(queryPlan, elapsed),
    };
  } catch (err: unknown) {
    return {
      success: false,
      columns: [],
      rows: [],
      rowCount: 0,
      truncated: false,
      performance: {
        executionTimeMs: 0,
        rating: "NEEDS_OPTIMIZATION",
        usesIndex: false,
        hasFullTableScan: false,
        notes: ["Query failed during sandbox execution."],
        queryPlan: [],
      },
      errorMessage: err instanceof Error ? err.message : "SQL execution failed.",
    };
  } finally {
    if (db) {
      try {
        db.close();
      } catch {
        // ignore close errors
      }
    }
  }
}

export function getTableSamples(
  schemaSql: string,
  seedSql: string,
  tableNames: string[],
  limit: number = 5,
): Record<string, Array<Record<string, unknown>>> {
  let db: SqliteDatabase | null = null;
  const samples: Record<string, Array<Record<string, unknown>>> = {};

  try {
    db = createMemoryDb();
    db.exec(schemaSql);
    db.exec(seedSql);

    for (const table of tableNames) {
      if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(table)) continue;
      try {
        const rows = db.prepare(`SELECT * FROM "${table}" LIMIT ${limit}`).all();
        samples[table] = rows.map((r) => ({ ...r }));
      } catch {
        samples[table] = [];
      }
    }
  } catch {
    // ignore
  } finally {
    if (db) {
      try {
        db.close();
      } catch {
        // ignore
      }
    }
  }

  return samples;
}

function normalizeValue(val: unknown): string {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "number") {
    return Number.isInteger(val) ? String(val) : val.toFixed(4);
  }
  return String(val).trim();
}

export function compareQueryResults(
  userColumns: string[],
  userRows: Array<Record<string, unknown>>,
  expectedColumns: string[],
  expectedRows: Array<Record<string, unknown>>,
  orderSensitive: boolean,
): ResultComparison {
  if (userRows.length !== expectedRows.length) {
    return {
      matched: false,
      reason: `Row count mismatch: expected ${expectedRows.length} rows, got ${userRows.length}.`,
    };
  }

  if (expectedRows.length === 0) {
    return { matched: true };
  }

  if (userColumns.length !== expectedColumns.length) {
    return {
      matched: false,
      reason: `Column count mismatch: expected ${expectedColumns.length} columns (${expectedColumns.join(", ")}), got ${userColumns.length} (${userColumns.join(", ")}).`,
    };
  }

  const normalizedExpectedCols = expectedColumns.map((c) => c.toLowerCase());
  const normalizedUserCols = userColumns.map((c) => c.toLowerCase());

  for (const col of normalizedExpectedCols) {
    if (!normalizedUserCols.includes(col)) {
      return {
        matched: false,
        reason: `Missing expected column "${col}" in result set.`,
      };
    }
  }

  // Canonicalize each row by expected column order
  const serializeRow = (row: Record<string, unknown>, cols: string[]): string => {
    const lowerMap = new Map<string, unknown>();
    for (const [k, v] of Object.entries(row)) {
      lowerMap.set(k.toLowerCase(), v);
    }
    return JSON.stringify(cols.map((c) => normalizeValue(lowerMap.get(c.toLowerCase()))));
  };

  const expectedSerialized = expectedRows.map((r) => serializeRow(r, expectedColumns));
  const userSerialized = userRows.map((r) => serializeRow(r, expectedColumns));

  if (orderSensitive) {
    for (let i = 0; i < expectedSerialized.length; i++) {
      if (userSerialized[i] !== expectedSerialized[i]) {
        return {
          matched: false,
          reason: `Row ${i + 1} does not match expected ordered output.`,
        };
      }
    }
    return { matched: true };
  }

  expectedSerialized.sort();
  userSerialized.sort();

  for (let i = 0; i < expectedSerialized.length; i++) {
    if (userSerialized[i] !== expectedSerialized[i]) {
      return {
        matched: false,
        reason: `Result set values do not match expected output.`,
      };
    }
  }

  return { matched: true };
}

export const DEFAULT_SQL_CHALLENGES: SqlSeedChallengeInput[] = [
  {
    slug: "high-earning-employees",
    title: "High-Earning Department Employees",
    difficulty: "ROOKIE",
    topic: "Filtering & Joins",
    description:
      "Write a SQL query to find the employee name, department name, and salary of all employees who earn more than 80,000. Sort the results by salary in descending order.",
    schemaSql: `
      CREATE TABLE departments (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL
      );
      CREATE TABLE employees (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        department_id INTEGER NOT NULL,
        salary INTEGER NOT NULL,
        FOREIGN KEY (department_id) REFERENCES departments(id)
      );
      CREATE INDEX idx_employees_salary ON employees(salary);
    `,
    seedSql: `
      INSERT INTO departments (id, name) VALUES
        (1, 'Engineering'),
        (2, 'Product'),
        (3, 'Marketing');
      INSERT INTO employees (id, name, department_id, salary) VALUES
        (101, 'Aarav Sharma', 1, 115000),
        (102, 'Priya Nair', 1, 95000),
        (103, 'Rohan Verma', 2, 78000),
        (104, 'Sneha Patel', 2, 88000),
        (105, 'Kabir Mehta', 3, 62000),
        (106, 'Ananya Roy', 1, 130000);
    `,
    solutionSql: `
      SELECT e.name AS employee_name, d.name AS department_name, e.salary
      FROM employees e
      JOIN departments d ON e.department_id = d.id
      WHERE e.salary > 80000
      ORDER BY e.salary DESC;
    `,
    orderSensitive: true,
    performanceHint: "Use the indexed salary column in the WHERE clause before joining.",
    expectedTablesJson: [
      {
        name: "departments",
        columns: [
          { name: "id", type: "INTEGER", key: "PK" },
          { name: "name", type: "TEXT" },
        ],
      },
      {
        name: "employees",
        columns: [
          { name: "id", type: "INTEGER", key: "PK" },
          { name: "name", type: "TEXT" },
          { name: "department_id", type: "INTEGER", key: "FK" },
          { name: "salary", type: "INTEGER", key: "IDX" },
        ],
      },
    ],
  },
  {
    slug: "customer-order-totals",
    title: "Customer Total Spend & Order Count",
    difficulty: "CORE",
    topic: "Aggregations & Group By",
    description:
      "Return each customer's name, total number of completed orders, and total amount spent (`total_spent`). Include only customers who have spent at least 500 across 'COMPLETED' orders. Order by `total_spent` descending.",
    schemaSql: `
      CREATE TABLE customers (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        country TEXT NOT NULL
      );
      CREATE TABLE orders (
        id INTEGER PRIMARY KEY,
        customer_id INTEGER NOT NULL,
        status TEXT NOT NULL,
        amount REAL NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX idx_orders_customer_status ON orders(customer_id, status);
    `,
    seedSql: `
      INSERT INTO customers (id, name, country) VALUES
        (1, 'Alice', 'US'),
        (2, 'Bob', 'IN'),
        (3, 'Charlie', 'UK'),
        (4, 'Diana', 'CA');
      INSERT INTO orders (id, customer_id, status, amount, created_at) VALUES
        (10, 1, 'COMPLETED', 300, '2026-10-01'),
        (11, 1, 'COMPLETED', 250, '2026-10-05'),
        (12, 2, 'COMPLETED', 800, '2026-10-02'),
        (13, 2, 'CANCELLED', 400, '2026-10-03'),
        (14, 3, 'COMPLETED', 150, '2026-10-04'),
        (15, 4, 'PENDING', 900, '2026-10-06');
    `,
    solutionSql: `
      SELECT c.name, COUNT(o.id) AS order_count, SUM(o.amount) AS total_spent
      FROM customers c
      JOIN orders o ON c.id = o.customer_id
      WHERE o.status = 'COMPLETED'
      GROUP BY c.id, c.name
      HAVING SUM(o.amount) >= 500
      ORDER BY total_spent DESC;
    `,
    orderSensitive: true,
    performanceHint: "Filter status = 'COMPLETED' in WHERE before GROUP BY so HAVING only evaluates aggregated groups.",
    expectedTablesJson: [
      {
        name: "customers",
        columns: [
          { name: "id", type: "INTEGER", key: "PK" },
          { name: "name", type: "TEXT" },
          { name: "country", type: "TEXT" },
        ],
      },
      {
        name: "orders",
        columns: [
          { name: "id", type: "INTEGER", key: "PK" },
          { name: "customer_id", type: "INTEGER", key: "FK" },
          { name: "status", type: "TEXT", key: "IDX" },
          { name: "amount", type: "REAL" },
          { name: "created_at", type: "TEXT" },
        ],
      },
    ],
  },
  {
    slug: "top-salary-per-department",
    title: "Top 2 Salaries Per Department",
    difficulty: "ELITE",
    topic: "Window Functions",
    description:
      "Using a window function, find the top 2 highest-paid employees in each department. Return `department_name`, `employee_name`, `salary`, and `salary_rank`. Order by `department_name` ascending, then `salary_rank` ascending.",
    schemaSql: `
      CREATE TABLE departments (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL
      );
      CREATE TABLE staff (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        department_id INTEGER NOT NULL,
        salary INTEGER NOT NULL
      );
      CREATE INDEX idx_staff_dept_sal ON staff(department_id, salary DESC);
    `,
    seedSql: `
      INSERT INTO departments (id, name) VALUES
        (1, 'Backend'),
        (2, 'Frontend');
      INSERT INTO staff (id, name, department_id, salary) VALUES
        (1, 'Vikram', 1, 140000),
        (2, 'Neha', 1, 125000),
        (3, 'Arjun', 1, 110000),
        (4, 'Meera', 2, 130000),
        (5, 'Karan', 2, 120000),
        (6, 'Tara', 2, 95000);
    `,
    solutionSql: `
      WITH ranked AS (
        SELECT
          d.name AS department_name,
          s.name AS employee_name,
          s.salary,
          DENSE_RANK() OVER (PARTITION BY s.department_id ORDER BY s.salary DESC) AS salary_rank
        FROM staff s
        JOIN departments d ON s.department_id = d.id
      )
      SELECT department_name, employee_name, salary, salary_rank
      FROM ranked
      WHERE salary_rank <= 2
      ORDER BY department_name ASC, salary_rank ASC;
    `,
    orderSensitive: true,
    performanceHint: "Use a CTE with DENSE_RANK() partitioned by department_id to avoid correlated subqueries.",
    expectedTablesJson: [
      {
        name: "departments",
        columns: [
          { name: "id", type: "INTEGER", key: "PK" },
          { name: "name", type: "TEXT" },
        ],
      },
      {
        name: "staff",
        columns: [
          { name: "id", type: "INTEGER", key: "PK" },
          { name: "name", type: "TEXT" },
          { name: "department_id", type: "INTEGER", key: "IDX" },
          { name: "salary", type: "INTEGER", key: "IDX" },
        ],
      },
    ],
  },
  {
    slug: "users-without-orders",
    title: "Inactive Users Without Any Orders",
    difficulty: "ROOKIE",
    topic: "Left Joins & Null Checks",
    description:
      "Find all registered users who have never placed an order. Return their `id`, `email`, and `name`, ordered by `id` ascending.",
    schemaSql: `
      CREATE TABLE users (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL
      );
      CREATE TABLE purchases (
        id INTEGER PRIMARY KEY,
        user_id INTEGER NOT NULL,
        total REAL NOT NULL
      );
      CREATE INDEX idx_purchases_user ON purchases(user_id);
    `,
    seedSql: `
      INSERT INTO users (id, name, email) VALUES
        (1, 'Dev', 'dev@example.com'),
        (2, 'Isha', 'isha@example.com'),
        (3, 'Kabir', 'kabir@example.com'),
        (4, 'Riya', 'riya@example.com');
      INSERT INTO purchases (id, user_id, total) VALUES
        (100, 1, 49.99),
        (101, 3, 19.50);
    `,
    solutionSql: `
      SELECT u.id, u.email, u.name
      FROM users u
      LEFT JOIN purchases p ON u.id = p.user_id
      WHERE p.id IS NULL
      ORDER BY u.id ASC;
    `,
    orderSensitive: true,
    performanceHint: "LEFT JOIN with IS NULL or NOT EXISTS can leverage the index on purchases(user_id).",
    expectedTablesJson: [
      {
        name: "users",
        columns: [
          { name: "id", type: "INTEGER", key: "PK" },
          { name: "name", type: "TEXT" },
          { name: "email", type: "TEXT" },
        ],
      },
      {
        name: "purchases",
        columns: [
          { name: "id", type: "INTEGER", key: "PK" },
          { name: "user_id", type: "INTEGER", key: "IDX" },
          { name: "total", type: "REAL" },
        ],
      },
    ],
  },
];
