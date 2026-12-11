import assert from "node:assert/strict";
import test from "node:test";

import { formatCodeDocument } from "../lib/format-code.ts";

test("formatCodeDocument formats C++ / Java / JS brace indentation cleanly", () => {
  const messyCpp = [
    "int main() {",
    "int x = 1;",
    "if (x > 0) {",
    "cout << x;",
    "}",
    "}",
  ].join("\n");

  const formattedCpp = formatCodeDocument(messyCpp, "cpp");
  assert.equal(
    formattedCpp,
    [
      "int main() {",
      "    int x = 1;",
      "    if (x > 0) {",
      "        cout << x;",
      "    }",
      "}",
      "",
    ].join("\n"),
  );

  const messyJs = "function f() {\nreturn { a: 1 };\n}";
  assert.equal(
    formatCodeDocument(messyJs, "javascript"),
    "function f() {\n  return { a: 1 };\n}\n",
  );
});

test("formatCodeDocument formats SQL keywords and clauses while preserving string literals", () => {
  const messySql =
    "select id, name from users where status = 'select from' and active = 1 order by id desc";
  const formatted = formatCodeDocument(messySql, "sql");
  assert.equal(
    formatted,
    [
      "SELECT id, name",
      "FROM users",
      "WHERE status = 'select from'",
      "  AND active = 1",
      "ORDER BY id DESC",
      "",
    ].join("\n"),
  );
});

test("formatCodeDocument formats Python tabs and trailing spaces cleanly", () => {
  const messyPy = "def solve(x):   \n\treturn x + 1\t\n\n\n";
  assert.equal(
    formatCodeDocument(messyPy, "python"),
    "def solve(x):\n    return x + 1\n",
  );
});
