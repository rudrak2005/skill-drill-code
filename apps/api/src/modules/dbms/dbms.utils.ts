export const DBMS_LEARNING_VERSION = "day50-dbms-learning-v1";

export type DbmsCategory =
  | "TRANSACTIONS"
  | "INDEXING"
  | "NORMALIZATION"
  | "ISOLATION"
  | "LOCKS";

export interface DbmsOption {
  id: string;
  label: string;
  explanation: string;
}

export interface DbmsQuestion {
  prompt: string;
  correctOptionId: string;
  options: DbmsOption[];
}

export interface DbmsScenarioSeed {
  slug: string;
  title: string;
  category: DbmsCategory;
  difficulty: string;
  summary: string;
  conceptNotes: string;
  scenarioPrompt: string;
  simulationConfigJson: Record<string, unknown>;
  questionsJson: DbmsQuestion;
}

export interface SimulationRequestParams {
  // Transactions
  useTransaction?: boolean;
  crashAtStep?: "NONE" | "AFTER_DEBIT" | "AFTER_CREDIT";
  // Indexing
  tableRows?: number;
  hasIndex?: boolean;
  isCoveringIndex?: boolean;
  // Isolation
  isolationLevel?:
    | "READ_UNCOMMITTED"
    | "READ_COMMITTED"
    | "REPEATABLE_READ"
    | "SERIALIZABLE";
  // Locks
  txALock?: "SHARED" | "EXCLUSIVE";
  txBLock?: "SHARED" | "EXCLUSIVE";
  reverseOrderDeadlock?: boolean;
  // Normalization
  targetForm?: "UNF" | "1NF" | "2NF" | "3NF";
}

export interface SimulationOutcome {
  category: DbmsCategory;
  summary: string;
  metrics: Array<{ label: string; value: string }>;
  steps: Array<{ step: string; detail: string; status: "OK" | "WARN" | "ERROR" }>;
}

export function simulateDbmsScenario(
  category: DbmsCategory,
  params: SimulationRequestParams = {},
): SimulationOutcome {
  switch (category) {
    case "TRANSACTIONS": {
      const useTx = params.useTransaction ?? true;
      const crash = params.crashAtStep ?? "AFTER_DEBIT";
      const initialA = 1000;
      const initialB = 500;
      const transfer = 200;

      if (crash === "NONE") {
        return {
          category,
          summary: `Transfer of $${transfer} completed cleanly and persisted to disk.`,
          metrics: [
            { label: "Account A", value: `$${initialA - transfer}` },
            { label: "Account B", value: `$${initialB + transfer}` },
            { label: "Total invariant", value: `$${initialA + initialB} (Consistent)` },
          ],
          steps: [
            { step: "BEGIN", detail: useTx ? "Transaction started with WAL logging." : "Auto-commit mode enabled.", status: "OK" },
            { step: "DEBIT A", detail: `Account A updated from $${initialA} to $${initialA - transfer}.`, status: "OK" },
            { step: "CREDIT B", detail: `Account B updated from $${initialB} to $${initialB + transfer}.`, status: "OK" },
            { step: "COMMIT", detail: "Changes durably flushed to WAL and disk.", status: "OK" },
          ],
        };
      }

      if (crash === "AFTER_DEBIT") {
        const finalA = useTx ? initialA : initialA - transfer;
        const finalB = initialB;
        const total = finalA + finalB;
        return {
          category,
          summary: useTx
            ? "Crash occurred after debiting Account A. Transaction rolled back via WAL — money preserved!"
            : "Crash occurred after debiting Account A without a transaction. $200 vanished (atomicity violated)!",
          metrics: [
            { label: "Account A", value: `$${finalA}` },
            { label: "Account B", value: `$${finalB}` },
            {
              label: "Total invariant",
              value: useTx ? `$${total} (Consistent)` : `$${total} (Corrupted: -$${transfer})`,
            },
          ],
          steps: [
            { step: "BEGIN", detail: useTx ? "Transaction started; undo log initialized." : "No transaction boundary (auto-commit).", status: useTx ? "OK" : "WARN" },
            { step: "DEBIT A", detail: `Account A debited by $${transfer}.`, status: "OK" },
            { step: "CRASH", detail: "Power failure / process crash before crediting Account B!", status: "ERROR" },
            {
              step: "RECOVERY",
              detail: useTx
                ? "ROLLBACK executed from undo log. Account A restored to $1000."
                : "Cannot undo auto-committed debit. Database left in inconsistent state.",
              status: useTx ? "OK" : "ERROR",
            },
          ],
        };
      }

      // AFTER_CREDIT
      return {
        category,
        summary: "Crash occurred after both updates were written to WAL; redo recovery completes the transfer.",
        metrics: [
          { label: "Account A", value: `$${initialA - transfer}` },
          { label: "Account B", value: `$${initialB + transfer}` },
          { label: "Total invariant", value: `$${initialA + initialB} (Consistent)` },
        ],
        steps: [
          { step: "BEGIN", detail: "Transaction started.", status: "OK" },
          { step: "DEBIT & CREDIT", detail: "Both Account A and Account B updated.", status: "OK" },
          { step: "WAL FLUSH", detail: "Commit record flushed to Write-Ahead Log.", status: "OK" },
          { step: "RECOVERY", detail: "Redo log replays committed pages cleanly.", status: "OK" },
        ],
      };
    }

    case "INDEXING": {
      const rows = Math.max(1000, Math.min(10_000_000, params.tableRows ?? 1_000_000));
      const hasIndex = params.hasIndex ?? true;
      const covering = params.isCoveringIndex ?? false;

      const pagesPerRow = 0.02;
      const totalPages = Math.ceil(rows * pagesPerRow);
      const btreeDepth = Math.max(2, Math.ceil(Math.log2(rows) / Math.log2(100)) + 1);
      const pagesRead = hasIndex ? (covering ? btreeDepth : btreeDepth + 3) : totalPages;
      const estimatedMs = hasIndex ? (covering ? 0.35 : 1.1) : Number((totalPages * 0.015).toFixed(1));

      return {
        category,
        summary: hasIndex
          ? covering
            ? `Covering B-Tree Index-Only Scan bypassed heap table access completely (${pagesRead} pages read).`
            : `B-Tree Index Seek traversed depth ${btreeDepth} + heap fetch (${pagesRead} pages read).`
          : `Full Table Scan read all ${totalPages.toLocaleString()} disk pages sequentially.`,
        metrics: [
          { label: "Table rows", value: rows.toLocaleString() },
          { label: "Pages read", value: pagesRead.toLocaleString() },
          { label: "Estimated latency", value: `${estimatedMs} ms` },
        ],
        steps: hasIndex
          ? [
              { step: "ROOT NODE", detail: `Inspect B-Tree root block (depth ${btreeDepth}).`, status: "OK" },
              { step: "BRANCH & LEAF", detail: "Binary search keys down to matching leaf pointer.", status: "OK" },
              {
                step: covering ? "INDEX-ONLY" : "HEAP FETCH",
                detail: covering
                  ? "All requested columns exist in leaf entry — zero heap lookups!"
                  : "Follow TID pointer to heap page to fetch non-indexed columns.",
                status: "OK",
              },
            ]
          : [
              { step: "SEQ SCAN", detail: `No usable index found. Scanning ${totalPages.toLocaleString()} heap pages.`, status: "WARN" },
              { step: "FILTER", detail: `Evaluating predicate on every single row (${rows.toLocaleString()} comparisons).`, status: "WARN" },
              { step: "BOTTLENECK", detail: "High I/O and CPU overhead under concurrent load.", status: "ERROR" },
            ],
      };
    }

    case "ISOLATION": {
      const level = params.isolationLevel ?? "READ_COMMITTED";
      const matrix: Record<
        string,
        { dirty: boolean; nonRepeatable: boolean; phantom: boolean; overhead: string; note: string }
      > = {
        READ_UNCOMMITTED: {
          dirty: true,
          nonRepeatable: true,
          phantom: true,
          overhead: "Lowest",
          note: "Transactions can read uncommitted changes from other active transactions.",
        },
        READ_COMMITTED: {
          dirty: false,
          nonRepeatable: true,
          phantom: true,
          overhead: "Low",
          note: "Prevents dirty reads, but two reads inside the same transaction can see different committed values.",
        },
        REPEATABLE_READ: {
          dirty: false,
          nonRepeatable: false,
          phantom: true,
          overhead: "Moderate",
          note: "Snapshot / row locks keep repeated reads identical, though newly inserted rows (phantoms) may appear in standard SQL definitions.",
        },
        SERIALIZABLE: {
          dirty: false,
          nonRepeatable: false,
          phantom: false,
          overhead: "Highest",
          note: "Strictest isolation: execution is equivalent to running transactions sequentially.",
        },
      };

      const info = matrix[level] ?? matrix.READ_COMMITTED;
      return {
        category,
        summary: info.note,
        metrics: [
          { label: "Dirty Read", value: info.dirty ? "Possible" : "Prevented" },
          { label: "Non-Repeatable Read", value: info.nonRepeatable ? "Possible" : "Prevented" },
          { label: "Phantom Read", value: info.phantom ? "Possible" : "Prevented" },
        ],
        steps: [
          { step: "TX A BEGIN", detail: `Transaction A starts at ${level}.`, status: "OK" },
          {
            step: "TX B WRITE",
            detail: "Transaction B updates row X (uncommitted) and inserts row Y (committed).",
            status: "WARN",
          },
          {
            step: "TX A READ 1",
            detail: info.dirty ? "Dirty Read: Tx A reads uncommitted value from Tx B!" : "Tx A reads only committed data.",
            status: info.dirty ? "ERROR" : "OK",
          },
          {
            step: "TX A READ 2",
            detail: info.nonRepeatable
              ? "Non-Repeatable / Phantom Read: Tx A sees changed/new rows on second read."
              : "Snapshot consistency preserved across repeated reads.",
            status: info.nonRepeatable || info.phantom ? "WARN" : "OK",
          },
        ],
      };
    }

    case "LOCKS": {
      const lockA = params.txALock ?? "SHARED";
      const lockB = params.txBLock ?? "EXCLUSIVE";
      const deadlock = params.reverseOrderDeadlock ?? false;

      if (deadlock) {
        return {
          category,
          summary: "Deadlock detected in Wait-For Graph: Tx A waits on Row 2 (held by Tx B) while Tx B waits on Row 1 (held by Tx A).",
          metrics: [
            { label: "Lock state", value: "DEADLOCK" },
            { label: "Cycle", value: "Tx A -> Tx B -> Tx A" },
            { label: "Resolution", value: "Abort victim Tx B" },
          ],
          steps: [
            { step: "TX A LOCK", detail: "Tx A acquires Exclusive (X) lock on Row 1.", status: "OK" },
            { step: "TX B LOCK", detail: "Tx B acquires Exclusive (X) lock on Row 2.", status: "OK" },
            { step: "CONFLICT", detail: "Tx A requests Row 2; Tx B requests Row 1 — circular wait!", status: "ERROR" },
            { step: "DETECTOR", detail: "Deadlock detector aborts Tx B and rolls back so Tx A can proceed.", status: "WARN" },
          ],
        };
      }

      const compatible = lockA === "SHARED" && lockB === "SHARED";
      return {
        category,
        summary: compatible
          ? "Both transactions requested Shared (S) locks on the same row — granted concurrently!"
          : `Lock conflict: Tx A holds ${lockA} lock, so Tx B's ${lockB} request must wait until Tx A commits.`,
        metrics: [
          { label: "Tx A Lock", value: lockA },
          { label: "Tx B Lock", value: lockB },
          { label: "Compatibility", value: compatible ? "Granted concurrently" : "Tx B Blocked (Waiting)" },
        ],
        steps: [
          { step: "TX A ACQUIRE", detail: `Tx A granted ${lockA} lock on target row.`, status: "OK" },
          {
            step: "TX B REQUEST",
            detail: compatible
              ? `Tx B granted ${lockB} lock immediately (S-S compatible).`
              : `Tx B blocked in lock wait queue because ${lockA} + ${lockB} are incompatible.`,
            status: compatible ? "OK" : "WARN",
          },
          { step: "TX A COMMIT", detail: "Tx A commits and releases lock; queued waiters proceed.", status: "OK" },
        ],
      };
    }

    case "NORMALIZATION": {
      const form = params.targetForm ?? "3NF";
      const stages: Record<
        string,
        { summary: string; tables: string; anomalies: string; steps: Array<{ step: string; detail: string; status: "OK" | "WARN" | "ERROR" }> }
      > = {
        UNF: {
          summary: "Unnormalized table stores comma-separated item lists inside a single cell.",
          tables: "Orders(order_id, customer_name, customer_city, items_csv)",
          anomalies: "High (Insert, Update, Delete)",
          steps: [
            { step: "MULTI-VALUE", detail: "items_csv contains 'Mouse, Keyboard' — violates atomicity.", status: "ERROR" },
            { step: "REDUNDANCY", detail: "Customer name and city duplicated on every order.", status: "WARN" },
          ],
        },
        "1NF": {
          summary: "1NF achieved: All attributes are atomic with one item per row.",
          tables: "OrderItems(order_id, item_id, customer_id, customer_city, item_name, qty)",
          anomalies: "Partial & Transitive Dependencies remain",
          steps: [
            { step: "ATOMICITY", detail: "Removed repeating groups; composite PK is (order_id, item_id).", status: "OK" },
            { step: "PARTIAL DEP", detail: "customer_id depends only on order_id, not full PK (order_id, item_id).", status: "WARN" },
          ],
        },
        "2NF": {
          summary: "2NF achieved: Partial dependencies removed by separating Orders and OrderItems.",
          tables: "Orders(order_id, customer_id, customer_city) | OrderItems(order_id, item_id, qty)",
          anomalies: "Transitive dependency remains",
          steps: [
            { step: "FULL PK DEP", detail: "Every non-key column in OrderItems depends on the full key.", status: "OK" },
            { step: "TRANSITIVE", detail: "customer_city depends on customer_id, which depends on order_id.", status: "WARN" },
          ],
        },
        "3NF": {
          summary: "3NF achieved: Transitive dependencies removed by extracting Customers table.",
          tables: "Customers(customer_id, city) | Orders(order_id, customer_id) | OrderItems(order_id, item_id, qty)",
          anomalies: "Eliminated",
          steps: [
            { step: "KEY ONLY", detail: "Every non-key attribute depends on the key, the whole key, and nothing but the key.", status: "OK" },
            { step: "CLEAN SCHEMA", detail: "Updating a customer's city now touches exactly 1 row.", status: "OK" },
          ],
        },
      };

      const selected = stages[form] ?? stages["3NF"];
      return {
        category,
        summary: selected.summary,
        metrics: [
          { label: "Normal Form", value: form },
          { label: "Tables", value: selected.tables.split("|").length + " table(s)" },
          { label: "Anomalies", value: selected.anomalies },
        ],
        steps: [
          { step: "SCHEMA", detail: selected.tables, status: "OK" },
          ...selected.steps,
        ],
      };
    }
  }
}

export const DEFAULT_DBMS_SCENARIOS: DbmsScenarioSeed[] = [
  {
    slug: "transactions-acid-bank-transfer",
    title: "ACID Transactions & Crash Recovery",
    category: "TRANSACTIONS",
    difficulty: "ROOKIE",
    summary: "Understand Atomicity and Durability using Write-Ahead Logging (WAL) during mid-flight failures.",
    conceptNotes:
      "A database transaction groups multiple operations into a single indivisible unit of work. Atomicity ensures either all operations succeed (COMMIT) or none take effect (ROLLBACK). Durability guarantees that once committed, changes survive power loss via Write-Ahead Logging (WAL).",
    scenarioPrompt:
      "A payment service debits $200 from Account A and then crashes before crediting Account B. Both queries ran in auto-commit mode without a BEGIN/COMMIT transaction block. What happens on database restart?",
    simulationConfigJson: {
      defaultParams: { useTransaction: false, crashAtStep: "AFTER_DEBIT" },
    },
    questionsJson: {
      prompt: "What happens when the process crashes after debiting Account A without an explicit transaction?",
      correctOptionId: "opt-atomicity-violated",
      options: [
        {
          id: "opt-auto-rollback",
          label: "The database automatically rolls back Account A because the connection closed.",
          explanation: "Incorrect. In auto-commit mode, each statement commits immediately as its own mini-transaction, so the debit cannot be rolled back.",
        },
        {
          id: "opt-atomicity-violated",
          label: "Atomicity is violated: Account A remains debited while Account B never receives the funds.",
          explanation: "Correct! Without a BEGIN...COMMIT block, the first UPDATE committed permanently, leaving the system in an inconsistent state.",
        },
        {
          id: "opt-wal-replay",
          label: "WAL redo recovery automatically executes the missing credit to Account B.",
          explanation: "Incorrect. The database has no knowledge of an unissued second SQL statement; WAL only logs statements it actually received.",
        },
      ],
    },
  },
  {
    slug: "indexing-composite-btree-scan",
    title: "B-Tree Indexing & Leftmost Prefix Rule",
    category: "INDEXING",
    difficulty: "CORE",
    summary: "Analyze how composite B-Tree indexes avoid full table scans and when covering indexes eliminate heap lookups.",
    conceptNotes:
      "A B-Tree index keeps keys sorted for O(log N) lookup. For a composite index on (department_id, salary), queries filtering by department_id (or both department_id and salary) use the index efficiently. Queries filtering ONLY by salary cannot use the leftmost prefix efficiently.",
    scenarioPrompt:
      "Your `employees` table has 2,000,000 rows and a composite index `idx_dept_salary ON employees(department_id, salary)`. A query filters `WHERE salary > 120000` without `department_id`. Why is latency still high?",
    simulationConfigJson: {
      defaultParams: { tableRows: 2000000, hasIndex: false, isCoveringIndex: false },
    },
    questionsJson: {
      prompt: "Why does `WHERE salary > 120000` fail to leverage `idx_dept_salary(department_id, salary)` efficiently?",
      correctOptionId: "opt-leftmost-prefix",
      options: [
        {
          id: "opt-leftmost-prefix",
          label: "It violates the leftmost prefix rule: the index is sorted primarily by `department_id`, not `salary`.",
          explanation: "Correct! B-Tree composite indexes sort by the first column first. Without `department_id`, matching `salary` values are scattered across the tree.",
        },
        {
          id: "opt-btree-numeric",
          label: "B-Tree indexes only support equality (=) and cannot handle range (>) operators.",
          explanation: "Incorrect. B-Tree indexes excel at range queries (>, <, BETWEEN) as long as the indexed column is the leading column.",
        },
        {
          id: "opt-heap-lock",
          label: "Salary columns are always encrypted and cannot be indexed.",
          explanation: "Incorrect. Numeric columns are standard index keys.",
        },
      ],
    },
  },
  {
    slug: "normalization-1nf-to-3nf-bcnf",
    title: "Schema Normalization (1NF to 3NF)",
    category: "NORMALIZATION",
    difficulty: "ROOKIE",
    summary: "Eliminate update, insertion, and deletion anomalies by decomposing partial and transitive dependencies.",
    conceptNotes:
      "1NF requires atomic values (no repeating groups). 2NF removes partial dependencies on composite primary keys. 3NF eliminates transitive dependencies so every non-key attribute depends directly on the primary key ('the key, the whole key, and nothing but the key').",
    scenarioPrompt:
      "An `Orders(order_id, customer_id, customer_email, order_total)` table stores `customer_email` on every order row. When a user updates their email, 40 historical rows must be updated and half fail. Which normal form is violated?",
    simulationConfigJson: {
      defaultParams: { targetForm: "2NF" },
    },
    questionsJson: {
      prompt: "Which normal form is violated by storing `customer_email` inside `Orders(order_id, customer_id, customer_email)`?",
      correctOptionId: "opt-3nf-transitive",
      options: [
        {
          id: "opt-1nf-atomic",
          label: "1NF — because email addresses contain an '@' symbol.",
          explanation: "Incorrect. Email is a single atomic scalar value.",
        },
        {
          id: "opt-3nf-transitive",
          label: "3NF — because `customer_email` transitively depends on `order_id` via `customer_id`.",
          explanation: "Correct! `order_id -> customer_id -> customer_email` is a transitive dependency. Moving `customer_email` to a `Customers` table achieves 3NF.",
        },
        {
          id: "opt-2nf-partial",
          label: "2NF — because `order_id` is a composite primary key.",
          explanation: "Incorrect. `order_id` is a single-column primary key, so partial dependency cannot occur here.",
        },
      ],
    },
  },
  {
    slug: "isolation-levels-phantom-dirty-reads",
    title: "Isolation Levels & Concurrency Anomalies",
    category: "ISOLATION",
    difficulty: "ELITE",
    summary: "Compare Read Uncommitted, Read Committed, Repeatable Read, and Serializable against Dirty, Non-Repeatable, and Phantom reads.",
    conceptNotes:
      "Higher isolation levels prevent concurrency anomalies at the cost of extra locking or MVCC snapshot overhead. Read Committed stops Dirty Reads; Repeatable Read additionally stops Non-Repeatable Reads; Serializable prevents Phantom Reads.",
    scenarioPrompt:
      "An analytics report runs two `SELECT SUM(balance)` queries inside one transaction under `READ COMMITTED`. Between the two reads, another user commits a $5,000 deposit, causing the two sums to differ.",
    simulationConfigJson: {
      defaultParams: { isolationLevel: "READ_COMMITTED" },
    },
    questionsJson: {
      prompt: "Which anomaly occurred, and what minimum SQL isolation level prevents it?",
      correctOptionId: "opt-non-repeatable",
      options: [
        {
          id: "opt-dirty-read",
          label: "Dirty Read — prevented by Read Committed.",
          explanation: "Incorrect. The other user's deposit was already committed before the second read.",
        },
        {
          id: "opt-non-repeatable",
          label: "Non-Repeatable Read — prevented by upgrading to Repeatable Read (or Serializable).",
          explanation: "Correct! Seeing different committed values on repeated reads within the same transaction is a Non-Repeatable Read, solved by Repeatable Read.",
        },
        {
          id: "opt-deadlock",
          label: "Deadlock — prevented by Read Uncommitted.",
          explanation: "Incorrect. No circular lock wait occurred here.",
        },
      ],
    },
  },
  {
    slug: "locks-shared-exclusive-deadlock",
    title: "Row Locks & Deadlock Resolution",
    category: "LOCKS",
    difficulty: "ELITE",
    summary: "Master Shared (S) vs Exclusive (X) lock compatibility and how inconsistent lock ordering triggers deadlocks.",
    conceptNotes:
      "Multiple transactions can hold Shared (S) locks simultaneously for reading, while Exclusive (X) locks block all other S and X requests. Deadlocks happen when Tx A locks Row 1 then waits for Row 2, while Tx B locks Row 2 then waits for Row 1.",
    scenarioPrompt:
      "Service A locks Account 10 then Account 20. Simultaneously, Service B locks Account 20 then Account 10. Both hang waiting for each other until one fails with a deadlock error.",
    simulationConfigJson: {
      defaultParams: { txALock: "EXCLUSIVE", txBLock: "EXCLUSIVE", reverseOrderDeadlock: true },
    },
    questionsJson: {
      prompt: "What is the best architectural fix to eliminate this deadlock completely?",
      correctOptionId: "opt-canonical-order",
      options: [
        {
          id: "opt-canonical-order",
          label: "Enforce a canonical lock acquisition order (always lock the lower Account ID first).",
          explanation: "Correct! Acquiring locks in a consistent global order breaks the circular wait condition, making deadlocks impossible.",
        },
        {
          id: "opt-read-uncommitted",
          label: "Switch the database to Read Uncommitted isolation.",
          explanation: "Incorrect. Write operations still acquire Exclusive locks regardless of read isolation level, and dirty reads would corrupt balances.",
        },
        {
          id: "opt-disable-locks",
          label: "Disable row locks on all UPDATE statements.",
          explanation: "Incorrect. Disabling write locks causes Lost Updates and data corruption.",
        },
      ],
    },
  },
];
