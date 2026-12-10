"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { formatPowersOfTen } from "../../../lib/format-math";
import { LeetCodeDiagram } from "./leetcode-diagram";

const MermaidDiagram = dynamic(
  () => import("./mermaid-diagram").then((m) => m.MermaidDiagram),
  {
    ssr: false,
    loading: () => (
      <div className="h-40 animate-pulse rounded-lg border border-border bg-surface-muted" />
    ),
  },
);

function renderInline(text: string): ReactNode[] {
  const formatted = formatPowersOfTen(text);
  const parts = formatted.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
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
    return <span key={idx}>{part}</span>;
  });
}

type Block =
  | { type: "mermaid"; content: string }
  | { type: "diagram"; content: string }
  | { type: "code"; lang: string; content: string }
  | { type: "heading"; level: number; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "paragraph"; text: string };

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim().toLowerCase();
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        body.push(lines[i]);
        i += 1;
      }
      i += 1;
      if (lang === "mermaid") {
        blocks.push({ type: "mermaid", content: body.join("\n") });
      } else if (lang === "diagram") {
        blocks.push({ type: "diagram", content: body.join("\n") });
      } else {
        blocks.push({ type: "code", lang, content: body.join("\n") });
      }
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: headingMatch[1].length,
        text: headingMatch[2],
      });
      i += 1;
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "list", ordered: false, items });
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "list", ordered: true, items });
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("```") &&
      !/^#{1,4}\s+/.test(lines[i].trim()) &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ type: "paragraph", text: paraLines.join(" ") });
  }

  return blocks;
}

export function ProblemStatementRenderer({
  content,
  topics = [],
  title = "",
  slug = "",
  examples = [],
  diagramMode = "leetcode",
}: {
  content: string;
  topics?: Array<{ name: string }>;
  title?: string;
  slug?: string;
  examples?: Array<{ input: string; output: string; explanation?: string | null }>;
  diagramMode?: "leetcode" | "mermaid";
}) {
  const blocks = parseBlocks(content);
  const topicNames = topics.map((t) => t.name);
  const hasExplicitDiagram = blocks.some(
    (b) => b.type === "mermaid" || b.type === "diagram",
  );

  return (
    <div className="min-w-0 space-y-4 break-words text-sm leading-7 text-foreground">
      {!hasExplicitDiagram &&
        diagramMode === "leetcode" &&
        (topicNames.length > 0 || title.trim().length > 0) && (
          <LeetCodeDiagram
            chart=""
            topicNames={topicNames}
            title={title}
            slug={slug}
            examples={examples}
          />
        )}
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          return (
            <h3
              key={index}
              className="break-words pt-2 text-base font-semibold tracking-tight text-foreground"
            >
              {renderInline(block.text)}
            </h3>
          );
        }

        if (block.type === "mermaid") {
          if (diagramMode === "mermaid") {
            return <MermaidDiagram key={index} chart={block.content} />;
          }
          return (
            <LeetCodeDiagram
              key={index}
              chart={block.content}
              topicNames={topicNames}
              title={title}
              slug={slug}
              examples={examples}
            />
          );
        }

        if (block.type === "diagram") {
          return (
            <div
              key={index}
              className="min-w-0 overflow-hidden rounded-xl border border-accent/25 bg-surface-muted/70"
            >
              <div className="flex items-center justify-between border-b border-border/70 bg-surface-muted px-3.5 py-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                  Visual Diagram
                </span>
              </div>
              <pre className="max-w-full overflow-x-auto p-4 font-mono text-xs leading-6 text-foreground sm:text-[13px]">
                {block.content}
              </pre>
            </div>
          );
        }

        if (block.type === "code") {
          return (
            <pre
              key={index}
              className="max-w-full overflow-x-auto rounded-xl border border-border bg-surface-muted p-4 font-mono text-xs leading-6 text-foreground"
            >
              {block.content}
            </pre>
          );
        }

        if (block.type === "list") {
          const Tag = block.ordered ? "ol" : "ul";
          return (
            <Tag
              key={index}
              className={
                block.ordered
                  ? "min-w-0 list-decimal space-y-1.5 break-words pl-5 text-foreground"
                  : "min-w-0 list-disc space-y-1.5 break-words pl-5 text-foreground"
              }
            >
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="break-words leading-7">
                  {renderInline(item)}
                </li>
              ))}
            </Tag>
          );
        }

        return (
          <p key={index} className="min-w-0 break-words leading-7 text-foreground">
            {renderInline(block.text)}
          </p>
        );
      })}
    </div>
  );
}
