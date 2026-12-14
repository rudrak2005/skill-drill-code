"use client";

import { Fragment, type ReactNode } from "react";
import { formatPowersOfTen } from "../lib/format-math";

type Block =
  | { type: "heading"; level: number; text: string }
  | { type: "hr" }
  | { type: "code"; lang: string; content: string }
  | { type: "blockquote"; lines: string[] }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "paragraph"; text: string };

const HR_RE = /^([-*_])(?:\s*\1){2,}\s*$/;
const HEADING_RE = /^(#{1,6})\s+(.+)$/;
const UL_RE = /^[-*+]\s+/;
const OL_RE = /^\d+\.\s+/;
const TABLE_SEP_RE = /^\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?$/;
const INLINE_TOKEN_RE =
  /(`[^`]+`|\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|\*[^*\n]+\*|\[[^\]]+\]\((?:https?:\/\/|\/)[^\s)]+\))/g;

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

function isBlockBoundary(lines: string[], index: number): boolean {
  const trimmed = lines[index].trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("```")) return true;
  if (HR_RE.test(trimmed)) return true;
  if (HEADING_RE.test(trimmed)) return true;
  if (trimmed.startsWith(">")) return true;
  if (UL_RE.test(trimmed)) return true;
  if (OL_RE.test(trimmed)) return true;
  if (
    trimmed.includes("|") &&
    index + 1 < lines.length &&
    TABLE_SEP_RE.test(lines[index + 1].trim())
  ) {
    return true;
  }
  return false;
}

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        body.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: "code", lang, content: body.join("\n") });
      continue;
    }

    if (HR_RE.test(trimmed)) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    const headingMatch = trimmed.match(HEADING_RE);
    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: headingMatch[1].length,
        text: headingMatch[2],
      });
      i += 1;
      continue;
    }

    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "blockquote", lines: quoteLines });
      continue;
    }

    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      TABLE_SEP_RE.test(lines[i + 1].trim())
    ) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|") && !HR_RE.test(lines[i].trim())) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    if (UL_RE.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && UL_RE.test(lines[i].trim()) && !HR_RE.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(UL_RE, ""));
        i += 1;
      }
      blocks.push({ type: "list", ordered: false, items });
      continue;
    }

    if (OL_RE.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && OL_RE.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(OL_RE, ""));
        i += 1;
      }
      blocks.push({ type: "list", ordered: true, items });
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length && !isBlockBoundary(lines, i)) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ type: "paragraph", text: paraLines.join(" ") });
  }

  return blocks;
}

function renderInline(text: string): ReactNode[] {
  const parts = text.split(INLINE_TOKEN_RE);
  return parts.map((part, idx) => {
    if (!part) return null;

    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="break-words rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[0.85em] text-foreground"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (
      ((part.startsWith("**") && part.endsWith("**")) ||
        (part.startsWith("__") && part.endsWith("__"))) &&
      part.length > 4
    ) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {renderInline(part.slice(2, -2))}
        </strong>
      );
    }

    if (part.startsWith("~~") && part.endsWith("~~") && part.length > 4) {
      return (
        <del key={idx} className="text-muted line-through">
          {renderInline(part.slice(2, -2))}
        </del>
      );
    }

    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="italic text-foreground">
          {renderInline(part.slice(1, -1))}
        </em>
      );
    }

    const linkMatch = part.match(/^\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-accent underline underline-offset-2 hover:brightness-110"
        >
          {linkMatch[1]}
        </a>
      );
    }

    return <Fragment key={idx}>{formatPowersOfTen(part)}</Fragment>;
  });
}

export function MarkdownRenderer({
  content,
  className = "space-y-3 text-sm leading-6 text-foreground",
}: {
  content: string;
  className?: string;
}) {
  const blocks = parseBlocks(content);

  return (
    <div className={`min-w-0 break-words ${className}`}>
      {blocks.map((block, index) => {
        if (block.type === "hr") {
          return <hr key={index} className="my-2 border-border/80" />;
        }

        if (block.type === "heading") {
          const sizeClass =
            block.level === 1
              ? "text-base font-bold"
              : block.level === 2
                ? "text-[15px] font-semibold"
                : "text-sm font-semibold";
          return (
            <h4 key={index} className={`pt-1 tracking-tight text-foreground ${sizeClass}`}>
              {renderInline(block.text)}
            </h4>
          );
        }

        if (block.type === "blockquote") {
          return (
            <blockquote
              key={index}
              className="space-y-1 border-l-2 border-accent/50 pl-3 text-muted"
            >
              {block.lines.map((line, lineIdx) => (
                <p key={lineIdx}>{renderInline(line)}</p>
              ))}
            </blockquote>
          );
        }

        if (block.type === "code") {
          return (
            <div
              key={index}
              className="min-w-0 overflow-hidden rounded-xl border border-border bg-background/80"
            >
              {block.lang && (
                <div className="border-b border-border/70 bg-surface-muted/70 px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-muted">
                  {block.lang}
                </div>
              )}
              <pre className="max-w-full overflow-x-auto p-3 font-mono text-xs leading-5 text-foreground">
                <code>{block.content}</code>
              </pre>
            </div>
          );
        }

        if (block.type === "table") {
          return (
            <div key={index} className="min-w-0 overflow-x-auto rounded-xl border border-border">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-surface-muted/70 text-foreground">
                  <tr>
                    {block.headers.map((header, hIdx) => (
                      <th key={hIdx} className="border-b border-border px-3 py-2 font-semibold">
                        {renderInline(header)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {block.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {block.headers.map((_, cIdx) => (
                        <td key={cIdx} className="px-3 py-2 text-foreground/90">
                          {renderInline(row[cIdx] ?? "")}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (block.type === "list") {
          const Tag = block.ordered ? "ol" : "ul";
          return (
            <Tag
              key={index}
              className={
                block.ordered
                  ? "min-w-0 list-decimal space-y-1 pl-5"
                  : "min-w-0 list-disc space-y-1 pl-5"
              }
            >
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="break-words">
                  {renderInline(item)}
                </li>
              ))}
            </Tag>
          );
        }

        return (
          <p key={index} className="min-w-0 break-words">
            {renderInline(block.text)}
          </p>
        );
      })}
    </div>
  );
}
