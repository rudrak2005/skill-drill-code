export type FormattableLanguage =
  | "cpp"
  | "cpp20"
  | "c"
  | "java"
  | "javascript"
  | "typescript"
  | "python"
  | "sql"
  | "json"
  | string;

const SQL_CLAUSE_KEYWORDS = [
  "LEFT OUTER JOIN",
  "RIGHT OUTER JOIN",
  "FULL OUTER JOIN",
  "INNER JOIN",
  "LEFT JOIN",
  "RIGHT JOIN",
  "CROSS JOIN",
  "GROUP BY",
  "ORDER BY",
  "UNION ALL",
  "INSERT INTO",
  "CREATE TABLE",
  "DELETE FROM",
  "SELECT",
  "FROM",
  "WHERE",
  "HAVING",
  "LIMIT",
  "OFFSET",
  "VALUES",
  "UPDATE",
  "SET",
  "WITH",
  "UNION",
];

const SQL_INLINE_KEYWORDS = [
  "DISTINCT",
  "CASE",
  "WHEN",
  "THEN",
  "ELSE",
  "END",
  "AND",
  "OR",
  "NOT",
  "IN",
  "IS",
  "NULL",
  "AS",
  "ON",
  "ASC",
  "DESC",
  "COUNT",
  "SUM",
  "AVG",
  "MIN",
  "MAX",
  "COALESCE",
  "OVER",
  "PARTITION BY",
];

function normalizeLineEndings(code: string): string {
  return code.replace(/\r\n?/g, "\n");
}

function collapseExcessBlankLines(lines: string[]): string[] {
  const out: string[] = [];
  let blankStreak = 0;
  for (const line of lines) {
    if (line.trim() === "") {
      blankStreak += 1;
      if (blankStreak <= 1 && out.length > 0) {
        out.push("");
      }
    } else {
      blankStreak = 0;
      out.push(line);
    }
  }
  while (out.length > 0 && out[out.length - 1] === "") {
    out.pop();
  }
  return out;
}

export function formatSqlDocument(code: string): string {
  const raw = normalizeLineEndings(code).trim();
  if (!raw) return code;

  // Preserve string literals and comments by splitting around quotes/comments.
  const segments = raw.match(/'(?:''|[^'])*'|"(?:""|[^"])*"|--[^\n]*|\/\*[\s\S]*?\*\/|[^'"/-]+|./g) ?? [raw];

  const transformed = segments
    .map((seg) => {
      if (
        seg.startsWith("'") ||
        seg.startsWith('"') ||
        seg.startsWith("--") ||
        seg.startsWith("/*")
      ) {
        return seg;
      }
      let out = seg.replace(/[ \t]+/g, " ");
      for (const kw of [...SQL_CLAUSE_KEYWORDS, ...SQL_INLINE_KEYWORDS]) {
        const re = new RegExp(`\\b${kw.replace(/ /g, "\\s+")}\\b`, "gi");
        out = out.replace(re, kw);
      }
      for (const clause of SQL_CLAUSE_KEYWORDS) {
        const re = new RegExp(`\\s+(${clause})\\b`, "g");
        out = out.replace(re, `\n$1`);
      }
      out = out.replace(/\s+\b(AND|OR)\b/g, "\n  $1");
      return out;
    })
    .join("");

  const lines = collapseExcessBlankLines(
    transformed.split("\n").map((line) => line.replace(/[ \t]+$/g, "").trimStart()
      ? (line.startsWith("  AND ") || line.startsWith("  OR ")
          ? `  ${line.trim()}`
          : line.trim())
      : ""),
  );

  return `${lines.join("\n")}\n`;
}

export function formatPythonDocument(code: string): string {
  const raw = normalizeLineEndings(code);
  if (!raw.trim()) return code;

  const lines = raw.split("\n").map((line) => {
    const expanded = line.replace(/^\t+/, (tabs) => "    ".repeat(tabs.length));
    return expanded.replace(/[ \t]+$/g, "");
  });

  const cleaned = collapseExcessBlankLines(lines);
  return `${cleaned.join("\n")}\n`;
}

function stripStringsAndComments(line: string): string {
  return line
    .replace(/\/\/.*$/, "")
    .replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, "");
}

export function formatBraceDocument(code: string, indentSize = 2): string {
  const raw = normalizeLineEndings(code);
  if (!raw.trim()) return code;

  const indentUnit = " ".repeat(indentSize);
  const rawLines = collapseExcessBlankLines(
    raw.split("\n").map((l) => l.trimEnd()),
  );

  let depth = 0;
  let inBlockComment = false;
  const formatted: string[] = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      formatted.push("");
      continue;
    }

    if (inBlockComment) {
      formatted.push(`${indentUnit.repeat(depth)}${trimmed}`);
      if (trimmed.includes("*/")) {
        inBlockComment = false;
      }
      continue;
    }

    if (trimmed.startsWith("/*") && !trimmed.includes("*/")) {
      formatted.push(`${indentUnit.repeat(depth)}${trimmed}`);
      inBlockComment = true;
      continue;
    }

    // Leading closing braces/brackets reduce indent before printing this line.
    const clean = stripStringsAndComments(trimmed);
    const leadingCloseMatch = clean.match(/^[}\])]+/);
    const leadingCloses = leadingCloseMatch ? leadingCloseMatch[0].length : 0;
    const lineDepth = Math.max(0, depth - leadingCloses);

    formatted.push(`${indentUnit.repeat(lineDepth)}${trimmed}`);

    let delta = 0;
    for (const ch of clean) {
      if (ch === "{" || ch === "(" || ch === "[") delta += 1;
      else if (ch === "}" || ch === ")" || ch === "]") delta -= 1;
    }
    depth = Math.max(0, depth + delta);
  }

  return `${formatted.join("\n")}\n`;
}

export function formatCodeDocument(
  code: string,
  language: FormattableLanguage,
): string {
  const lang = language.toLowerCase();
  if (lang === "json") {
    try {
      return `${JSON.stringify(JSON.parse(code), null, 2)}\n`;
    } catch {
      return formatBraceDocument(code, 2);
    }
  }
  if (lang === "sql") {
    return formatSqlDocument(code);
  }
  if (lang === "python" || lang === "py") {
    return formatPythonDocument(code);
  }
  if (lang === "java" || lang === "cpp" || lang === "cpp20" || lang === "c") {
    return formatBraceDocument(code, 4);
  }
  return formatBraceDocument(code, 2);
}
