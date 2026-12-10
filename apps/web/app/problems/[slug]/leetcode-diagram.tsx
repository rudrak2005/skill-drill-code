"use client";

import { useState, type ReactNode } from "react";

interface ExampleItem {
  input: string;
  output: string;
  explanation?: string | null;
}

interface LeetCodeDiagramProps {
  chart: string;
  topicNames?: string[];
  title?: string;
  slug?: string;
  examples?: ExampleItem[];
}

type VisualKind =
  | "matrix_rotate"
  | "matrix"
  | "linked_list_reverse"
  | "linked_list"
  | "tree"
  | "graph"
  | "binary_search"
  | "two_pointers"
  | "stack"
  | "queue"
  | "intervals"
  | "dp1d"
  | "bits"
  | "hashing_group"
  | "hashing_pair"
  | "hashing_freq"
  | "array";

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function seededNums(seedStr: string, count: number, min = 1, max = 19): number[] {
  let s = hashSeed(seedStr || "algoarena");
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    out.push(min + (s % (max - min + 1)));
  }
  return out;
}

function parse2DMatrix(text: string): string[][] | null {
  const match = text.match(/\[\s*\[[^\]]+\](?:\s*,\s*\[[^\]]+\])+\s*\]/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]);
    if (
      Array.isArray(parsed) &&
      parsed.length >= 2 &&
      parsed.length <= 5 &&
      parsed.every((r) => Array.isArray(r) && r.length >= 2 && r.length <= 5)
    ) {
      return parsed.map((r) => r.map((v: unknown) => String(v)));
    }
  } catch {
    return null;
  }
  return null;
}

function parse1DArray(text: string): string[] | null {
  const match = text.match(/\[[^\[\]]+\]/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]);
    if (Array.isArray(parsed) && parsed.length >= 1 && parsed.length <= 8) {
      return parsed.map((v: unknown) => String(v));
    }
  } catch {
    return null;
  }
  return null;
}

function shortText(text: string, maxLen = 42): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 3)}...`;
}

function detectVisualKind(
  topicNames: string[] = [],
  chart: string,
  title = "",
  slug = "",
): VisualKind {
  const text = `${topicNames.join(" ")} ${title} ${slug} ${chart}`.toLowerCase();

  if (text.includes("matrix") || text.includes("grid") || text.includes("2-d dp") || text.includes("2d dp") || text.includes("island") || text.includes("subgrid")) {
    if (text.includes("rotate") || text.includes("transpose") || text.includes("shift") || text.includes("flip")) {
      return "matrix_rotate";
    }
    return "matrix";
  }
  if (text.includes("linked list") || text.includes("coach") || text.includes("train car")) {
    if (text.includes("revers") || text.includes("swap")) return "linked_list_reverse";
    return "linked_list";
  }
  if (text.includes("tree") || text.includes("bst") || text.includes("trie") || text.includes("subtree")) {
    return "tree";
  }
  if (text.includes("graph") || text.includes("bfs") || text.includes("dfs") || text.includes("topological") || text.includes("shortest") || text.includes("circuit")) {
    return "graph";
  }
  if (text.includes("binary search") || text.includes("search space") || text.includes("median")) {
    return "binary_search";
  }
  if (text.includes("sliding window") || text.includes("two pointer") || text.includes("triplet") || text.includes("reservoir") || text.includes("in place") || text.includes("inplace") || text.includes("remove") || text.includes("purge") || text.includes("write pointer") || text.includes("dedupe")) {
    return "two_pointers";
  }
  if (text.includes("stack") || text.includes("bracket") || text.includes("postfix")) {
    return "stack";
  }
  if (text.includes("queue") || text.includes("deque") || text.includes("circle")) {
    return "queue";
  }
  if (text.includes("interval") || text.includes("meeting") || text.includes("skyline") || text.includes("sweep") || text.includes("geometry")) {
    return "intervals";
  }
  if (text.includes("1-d dp") || text.includes("dynamic programming") || text.includes("dice") || text.includes("climb")) {
    return "dp1d";
  }
  if (text.includes("bit")) {
    return "bits";
  }
  if (text.includes("anagram") || text.includes("group") || text.includes("bucket")) {
    return "hashing_group";
  }
  if (text.includes("pair") || text.includes("two sum") || text.includes("day pass") || text.includes("complement") || text.includes("zero") || text.includes("divisible")) {
    return "hashing_pair";
  }
  if (text.includes("hash") || text.includes("unique") || text.includes("repeat") || text.includes("frequency") || text.includes("consecutive") || text.includes("dedupe")) {
    return "hashing_freq";
  }
  return "array";
}

function MatrixBeforeAfterSvg({
  title,
  inGrid,
  outGrid,
  caption,
}: {
  title: string;
  inGrid: string[][];
  outGrid: string[][];
  caption: string;
}) {
  const rows = inGrid.length;
  const cols = inGrid[0]?.length ?? 3;
  const cell = cols >= 4 ? 38 : 46;
  const gridW = cols * cell;
  const gridH = rows * cell;
  const leftX = 36;
  const rightX = Math.max(leftX + gridW + 96, 350);
  const topY = 56;
  const totalW = Math.max(640, rightX + gridW + 36);
  const totalH = Math.max(210, topY + gridH + 54);

  return (
    <svg viewBox={`0 0 ${totalW} ${totalH}`} className="h-auto w-full max-w-[660px]" role="img" aria-label={`${title} 2D Matrix Diagram`}>
      <text x={leftX} y="26" fontSize="12" fontWeight="700" fill="currentColor" opacity="0.85">
        {shortText(title, 48)} — Input
      </text>
      <text x={rightX} y="26" fontSize="12" fontWeight="700" fill="#2563eb">
        Output / Transformed
      </text>

      {inGrid.map((row, r) =>
        row.map((val, c) => (
          <g key={`in-${r}-${c}`}>
            <rect
              x={leftX + c * cell}
              y={topY + r * cell}
              width={cell - 2}
              height={cell - 2}
              rx="4"
              fill="rgba(148,163,184,0.10)"
              stroke="rgba(148,163,184,0.65)"
              strokeWidth="1.4"
            />
            <text
              x={leftX + c * cell + (cell - 2) / 2}
              y={topY + r * cell + (cell - 2) / 2 + 5}
              textAnchor="middle"
              fontSize="14"
              fontWeight="700"
              fill="currentColor"
              fontFamily="monospace"
            >
              {shortText(val, 4)}
            </text>
          </g>
        )),
      )}

      {/* LeetCode-style wide arrow */}
      <g transform={`translate(${leftX + gridW + 24}, ${topY + gridH / 2 - 12})`}>
        <path
          d="M0,7 L34,7 L34,0 L50,12 L34,24 L34,17 L0,17 Z"
          fill="rgba(59,130,246,0.18)"
          stroke="var(--accent)"
          strokeWidth="1.6"
        />
      </g>

      {outGrid.map((row, r) =>
        row.map((val, c) => {
          const highlight = val !== inGrid[r]?.[c];
          return (
            <g key={`out-${r}-${c}`}>
              <rect
                x={rightX + c * cell}
                y={topY + r * cell}
                width={cell - 2}
                height={cell - 2}
                rx="4"
                fill={highlight ? "rgba(59,130,246,0.16)" : "rgba(16,185,129,0.14)"}
                stroke={highlight ? "var(--accent)" : "#10b981"}
                strokeWidth="1.5"
              />
              <text
                x={rightX + c * cell + (cell - 2) / 2}
                y={topY + r * cell + (cell - 2) / 2 + 5}
                textAnchor="middle"
                fontSize="14"
                fontWeight="700"
                fill="currentColor"
                fontFamily="monospace"
              >
                {shortText(val, 4)}
              </text>
            </g>
          );
        }),
      )}

      <text x={leftX} y={topY + gridH + 30} fontSize="11.5" fill="currentColor" opacity="0.72">
        {shortText(caption, 78)}
      </text>
    </svg>
  );
}

function ArrayBeforeAfterSvg({
  title,
  items,
  outputLabel,
  highlightIndices,
  sublabel,
}: {
  title: string;
  items: string[];
  outputLabel: string;
  highlightIndices: number[];
  sublabel: string;
}) {
  const shown = items.slice(0, 7);
  const boxW = shown.length > 5 ? 68 : 78;
  const gap = 8;
  const startX = 32;

  return (
    <svg viewBox="0 0 640 190" className="h-auto w-full max-w-[660px]" role="img" aria-label={`${title} Array Diagram`}>
      <text x={startX} y="24" fontSize="12" fontWeight="700" fill="currentColor" opacity="0.85">
        {shortText(title, 54)}
      </text>

      {shown.map((val, idx) => {
        const x = startX + idx * (boxW + gap);
        const hi = highlightIndices.includes(idx);
        return (
          <g key={`arr-${idx}`}>
            <text x={x + boxW / 2} y="48" textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.55" fontFamily="monospace">
              [{idx}]
            </text>
            <rect
              x={x}
              y="55"
              width={boxW}
              height="42"
              rx="6"
              fill={hi ? "rgba(16,185,129,0.18)" : "rgba(148,163,184,0.10)"}
              stroke={hi ? "#10b981" : "rgba(148,163,184,0.55)"}
              strokeWidth={hi ? "2" : "1.3"}
            />
            <text
              x={x + boxW / 2}
              y="81"
              textAnchor="middle"
              fontSize="13"
              fontWeight="700"
              fill={hi ? "#059669" : "currentColor"}
              fontFamily="monospace"
            >
              {shortText(val, 7)}
            </text>
          </g>
        );
      })}

      <rect x={startX} y="116" width="576" height="44" rx="8" fill="rgba(59,130,246,0.10)" stroke="rgba(59,130,246,0.4)" />
      <text x={startX + 14} y="135" fontSize="11.5" fontWeight="700" fill="#2563eb" fontFamily="monospace">
        Result: {shortText(outputLabel, 58)}
      </text>
      <text x={startX + 14} y="151" fontSize="11" fill="currentColor" opacity="0.75">
        {shortText(sublabel, 76)}
      </text>
    </svg>
  );
}

function HashingFreqSvg({
  title,
  items,
  outputLabel,
}: {
  title: string;
  items: string[];
  outputLabel: string;
}) {
  const shown = items.slice(0, 6);
  const counts = new Map<string, number>();
  for (const v of shown) counts.set(v, (counts.get(v) ?? 0) + 1);
  const entries = Array.from(counts.entries()).slice(0, 4);
  const targetKey = entries.find(([, c]) => c === 1)?.[0] ?? entries[0]?.[0] ?? "";

  return (
    <svg viewBox="0 0 640 220" className="h-auto w-full max-w-[660px]" role="img" aria-label={`${title} Hashing Diagram`}>
      <text x="32" y="24" fontSize="12" fontWeight="700" fill="currentColor" opacity="0.85">
        {shortText(title, 52)} — Input
      </text>
      {shown.map((val, idx) => {
        const x = 32 + idx * 66;
        const hi = val === targetKey;
        return (
          <g key={`hf-${idx}`}>
            <text x={x + 28} y="44" textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.55" fontFamily="monospace">
              [{idx}]
            </text>
            <rect
              x={x}
              y="50"
              width="58"
              height="36"
              rx="6"
              fill={hi ? "rgba(16,185,129,0.18)" : "rgba(148,163,184,0.10)"}
              stroke={hi ? "#10b981" : "rgba(148,163,184,0.5)"}
              strokeWidth={hi ? "2" : "1.2"}
            />
            <text x={x + 29} y="73" textAnchor="middle" fontSize="13" fontWeight="700" fill={hi ? "#059669" : "currentColor"} fontFamily="monospace">
              {shortText(val, 6)}
            </text>
          </g>
        );
      })}

      <text x="32" y="114" fontSize="12" fontWeight="600" fill="currentColor" opacity="0.75">
        Hash Map State
      </text>
      {entries.map(([k, cnt], idx) => {
        const y = 124 + idx * 22;
        const hi = k === targetKey;
        return (
          <g key={`hb-${idx}`}>
            <rect
              x="32"
              y={y}
              width="82"
              height="19"
              rx="4"
              fill={hi ? "rgba(16,185,129,0.18)" : "rgba(59,130,246,0.12)"}
              stroke={hi ? "#10b981" : "rgba(59,130,246,0.45)"}
            />
            <text x="73" y={y + 13} textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor" fontFamily="monospace">
              {shortText(k, 8)}
            </text>
            <line x1="114" y1={y + 9.5} x2="138" y2={y + 9.5} stroke="var(--accent)" strokeWidth="1.5" />
            <rect
              x="140"
              y={y}
              width="148"
              height="19"
              rx="4"
              fill={hi ? "rgba(16,185,129,0.14)" : "rgba(148,163,184,0.08)"}
              stroke={hi ? "#10b981" : "rgba(148,163,184,0.35)"}
            />
            <text x="214" y={y + 13} textAnchor="middle" fontSize="11" fill={hi ? "#059669" : "currentColor"} fontFamily="monospace">
              count = {cnt}
            </text>
          </g>
        );
      })}

      <rect x="320" y="124" width="288" height="84" rx="10" fill="rgba(59,130,246,0.09)" stroke="rgba(59,130,246,0.38)" />
      <text x="336" y="150" fontSize="12" fontWeight="700" fill="#2563eb">
        Output: {shortText(outputLabel, 28)}
      </text>
      <text x="336" y="172" fontSize="11" fill="currentColor" opacity="0.8">
        O(1) average lookup avoids nested scans.
      </text>
    </svg>
  );
}

function LinkedListSvg({
  title,
  nodes,
  reversed,
}: {
  title: string;
  nodes: string[];
  reversed: boolean;
}) {
  const out = reversed ? [...nodes].reverse() : nodes;
  return (
    <svg viewBox="0 0 640 205" className="h-auto w-full max-w-[660px]" role="img" aria-label={`${title} Linked List Diagram`}>
      <text x="28" y="24" fontSize="12" fontWeight="700" fill="currentColor" opacity="0.85">
        {shortText(title, 54)} — Before &amp; After
      </text>

      {[nodes, out].map((list, rowIdx) => {
        const y = rowIdx === 0 ? 52 : 128;
        const label = rowIdx === 0 ? "Input:" : "Output:";
        return (
          <g key={`row-${rowIdx}`}>
            <text x="28" y={y + 22} fontSize="11.5" fontWeight="700" fill={rowIdx === 0 ? "currentColor" : "#2563eb"} fontFamily="monospace">
              {label}
            </text>
            {list.slice(0, 4).map((val, idx) => {
              const x = 94 + idx * 122;
              return (
                <g key={`n-${rowIdx}-${idx}`}>
                  <rect
                    x={x}
                    y={y}
                    width="54"
                    height="34"
                    rx="5"
                    fill={rowIdx === 1 ? "rgba(16,185,129,0.16)" : "var(--accent-soft)"}
                    stroke={rowIdx === 1 ? "#10b981" : "var(--accent)"}
                  />
                  <rect x={x + 54} y={y} width="22" height="34" rx="5" fill="rgba(148,163,184,0.12)" stroke={rowIdx === 1 ? "#10b981" : "var(--accent)"} />
                  <text x={x + 27} y={y + 21} textAnchor="middle" fontSize="13" fontWeight="700" fill="currentColor" fontFamily="monospace">
                    {val}
                  </text>
                  <line x1={x + 76} y1={y + 17} x2={x + 118} y2={y + 17} stroke={rowIdx === 1 ? "#10b981" : "var(--accent)"} strokeWidth="1.7" />
                  <polygon points={`${x + 118},17 ${x + 110},12 ${x + 110},22`} transform={`translate(0, ${y})`} fill={rowIdx === 1 ? "#10b981" : "var(--accent)"} />
                </g>
              );
            })}
            <text x="584" y={y + 22} fontSize="12" fontWeight="700" fill="currentColor" opacity="0.65" fontFamily="monospace">
              null
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function TreeSvg({ title, vals }: { title: string; vals: number[] }) {
  const nodes = [
    { id: String(vals[0]), x: 320, y: 54, root: true },
    { id: String(vals[1]), x: 200, y: 112 },
    { id: String(vals[2]), x: 440, y: 112 },
    { id: String(vals[3]), x: 140, y: 170 },
    { id: String(vals[4]), x: 260, y: 170 },
    { id: String(vals[5]), x: 380, y: 170 },
    { id: String(vals[6]), x: 500, y: 170 },
  ];
  const edges = [
    [320, 54, 200, 112],
    [320, 54, 440, 112],
    [200, 112, 140, 170],
    [200, 112, 260, 170],
    [440, 112, 380, 170],
    [440, 112, 500, 170],
  ];

  return (
    <svg viewBox="0 0 640 210" className="h-auto w-full max-w-[660px]" role="img" aria-label={`${title} Tree Diagram`}>
      <text x="28" y="24" fontSize="12" fontWeight="700" fill="currentColor" opacity="0.85">
        {shortText(title, 56)}
      </text>
      {edges.map(([x1, y1, x2, y2], idx) => (
        <line key={`e-${idx}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(148,163,184,0.65)" strokeWidth="2" />
      ))}
      {nodes.map((n, idx) => (
        <g key={`tn-${idx}`}>
          <circle cx={n.x} cy={n.y} r="19" fill={n.root ? "var(--accent)" : "var(--accent-soft)"} stroke="var(--accent)" strokeWidth="2" />
          <text x={n.x} y={n.y + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill={n.root ? "#ffffff" : "currentColor"} fontFamily="monospace">
            {n.id}
          </text>
        </g>
      ))}
    </svg>
  );
}

function GraphSvg({ title, labels }: { title: string; labels: string[] }) {
  const nodes = [
    { id: labels[0], x: 110, y: 110, start: true },
    { id: labels[1], x: 245, y: 60 },
    { id: labels[2], x: 245, y: 160 },
    { id: labels[3], x: 395, y: 60 },
    { id: labels[4], x: 395, y: 160 },
    { id: labels[5], x: 525, y: 110, end: true },
  ];
  const edges = [
    [110, 110, 245, 60],
    [110, 110, 245, 160],
    [245, 60, 395, 60],
    [245, 60, 395, 160],
    [245, 160, 395, 160],
    [395, 60, 525, 110],
    [395, 160, 525, 110],
  ];

  return (
    <svg viewBox="0 0 640 205" className="h-auto w-full max-w-[660px]" role="img" aria-label={`${title} Graph Diagram`}>
      <text x="28" y="24" fontSize="12" fontWeight="700" fill="currentColor" opacity="0.85">
        {shortText(title, 56)}
      </text>
      {edges.map(([x1, y1, x2, y2], idx) => (
        <line key={`ge-${idx}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(148,163,184,0.65)" strokeWidth="2" />
      ))}
      {nodes.map((n, idx) => (
        <g key={`gn-${idx}`}>
          <circle cx={n.x} cy={n.y} r="19" fill={n.start ? "var(--accent)" : n.end ? "#10b981" : "var(--accent-soft)"} stroke={n.end ? "#10b981" : "var(--accent)"} strokeWidth="2" />
          <text x={n.x} y={n.y + 5} textAnchor="middle" fontSize="12.5" fontWeight="700" fill={n.start || n.end ? "#ffffff" : "currentColor"} fontFamily="monospace">
            {n.id}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function LeetCodeDiagram({
  chart,
  topicNames = [],
  title = "",
  slug = "",
  examples = [],
}: LeetCodeDiagramProps) {
  const seedKey = slug || title || chart;
  const nums = seededNums(seedKey, 9, 1, 24);
  const firstEx = examples[0];

  // 1. If the example itself contains a 2D matrix, render the exact Input => Output matrices!
  const exInMatrix = firstEx ? parse2DMatrix(firstEx.input) : null;
  const exOutMatrix = firstEx ? parse2DMatrix(firstEx.output) : null;
  if (exInMatrix) {
    const fallbackOut = exInMatrix.map((row, r) =>
      row.map((_, c) => exInMatrix[exInMatrix.length - 1 - c]?.[r] ?? exInMatrix[r][c]),
    );
    return (
      <DiagramFrame>
        <MatrixBeforeAfterSvg
          title={title || "Matrix Transformation"}
          inGrid={exInMatrix}
          outGrid={exOutMatrix ?? fallbackOut}
          caption={firstEx.explanation || `Input: ${shortText(firstEx.input, 40)} -> Output: ${shortText(firstEx.output, 30)}`}
        />
      </DiagramFrame>
    );
  }

  const exInArray = firstEx ? parse1DArray(firstEx.input) : null;
  const kind = detectVisualKind(topicNames, chart, title, slug);

  // 2. Render question-specific visual based on kind + seeded/example values
  let body: React.ReactNode;

  if (kind === "matrix_rotate" || kind === "matrix") {
    const inGrid = [
      [String(nums[0]), String(nums[1]), String(nums[2])],
      [String(nums[3]), String(nums[4]), String(nums[5])],
      [String(nums[6]), String(nums[7]), String(nums[8])],
    ];
    const outGrid =
      kind === "matrix_rotate"
        ? [
            [String(nums[6]), String(nums[3]), String(nums[0])],
            [String(nums[7]), String(nums[4]), String(nums[1])],
            [String(nums[8]), String(nums[5]), String(nums[2])],
          ]
        : [
            [String(nums[0]), String(nums[0] + nums[1]), String(nums[0] + nums[1] + nums[2])],
            [String(nums[0] + nums[3]), String(nums[4]), String(nums[5])],
            [String(nums[6]), String(nums[7]), String(nums[8])],
          ];

    body = (
      <MatrixBeforeAfterSvg
        title={title || "2D Matrix"}
        inGrid={inGrid}
        outGrid={outGrid}
        caption={
          kind === "matrix_rotate"
            ? "Each cell (r, c) maps cleanly to its rotated target position in-place."
            : "2D grid traversal / DP state update across neighboring cells (r, c)."
        }
      />
    );
  } else if (kind === "hashing_freq") {
    const items = exInArray ?? [String(nums[0]), String(nums[1]), String(nums[0]), String(nums[2]), String(nums[1]), String(nums[3])];
    body = <HashingFreqSvg title={title || "Hashing"} items={items} outputLabel={firstEx?.output ?? String(nums[2])} />;
  } else if (kind === "hashing_pair") {
    const items = exInArray ?? nums.slice(0, 6).map(String);
    const i1 = nums[6] % Math.max(1, items.length - 1);
    const i2 = (i1 + 1 + (nums[7] % Math.max(1, items.length - 2))) % items.length;
    const target = (Number(items[i1]) || 4) + (Number(items[i2]) || 7);
    body = (
      <ArrayBeforeAfterSvg
        title={title || "Hash Complement / Subarray"}
        items={items}
        outputLabel={firstEx?.output ?? `[${Math.min(i1, i2)}, ${Math.max(i1, i2)}] (target=${target})`}
        highlightIndices={[i1, i2]}
        sublabel={firstEx?.explanation || `Input: ${shortText(firstEx?.input ?? `[${items.join(", ")}]`, 55)}`}
      />
    );
  } else if (kind === "hashing_group") {
    const items = exInArray ?? ["eat", "tea", "tan", "ate", "nat", "bat"];
    body = (
      <ArrayBeforeAfterSvg
        title={title || "Anagram Bucket Grouping"}
        items={items}
        outputLabel={firstEx?.output ?? "[ate, eat, tea], [nat, tan], [bat]"}
        highlightIndices={[0, 1, 3]}
        sublabel={firstEx?.explanation || `Input: ${shortText(firstEx?.input ?? `[${items.join(", ")}]`, 55)}`}
      />
    );
  } else if (kind === "linked_list" || kind === "linked_list_reverse") {
    const nodes = (exInArray ?? nums.slice(0, 4).map(String)).slice(0, 4);
    body = <LinkedListSvg title={title || "Linked List"} nodes={nodes} reversed={kind === "linked_list_reverse"} />;
  } else if (kind === "tree") {
    body = <TreeSvg title={title || "Binary Tree"} vals={nums.slice(0, 7)} />;
  } else if (kind === "graph") {
    const labels = nums.slice(0, 6).map((n, idx) => `${String.fromCharCode(65 + idx)}${n}`);
    body = <GraphSvg title={title || "Graph Traversal"} labels={labels} />;
  } else if (kind === "binary_search") {
    const sorted = [...nums.slice(0, 6)].sort((a, b) => a - b).map(String);
    const midIdx = 1 + (nums[7] % 4);
    body = (
      <ArrayBeforeAfterSvg
        title={title || "Binary Search"}
        items={exInArray ?? sorted}
        outputLabel={firstEx?.output ?? `index ${midIdx} (${(exInArray ?? sorted)[midIdx] ?? sorted[2]})`}
        highlightIndices={[midIdx]}
        sublabel={firstEx?.explanation || `Input: ${shortText(firstEx?.input ?? `[${sorted.join(", ")}]`, 55)}`}
      />
    );
  } else if (kind === "two_pointers") {
    const items = exInArray ?? nums.slice(0, 6).map(String);
    const l = nums[6] % 2;
    const r = Math.min(items.length - 1, l + 2 + (nums[7] % 2));
    const winIdx = Array.from({ length: r - l + 1 }, (_, k) => l + k);
    body = (
      <ArrayBeforeAfterSvg
        title={title || "Two Pointers / Sliding Window"}
        items={items}
        outputLabel={firstEx?.output ?? `window [${l}..${r}]`}
        highlightIndices={winIdx}
        sublabel={firstEx?.explanation || `Input: ${shortText(firstEx?.input ?? `[${items.join(", ")}]`, 55)}`}
      />
    );
  } else {
    const items = exInArray ?? nums.slice(0, 6).map(String);
    const hi1 = nums[6] % items.length;
    const hi2 = (hi1 + 2) % items.length;
    body = (
      <ArrayBeforeAfterSvg
        title={title || "Array Processing"}
        items={items}
        outputLabel={firstEx?.output ?? `computed from ${items.length} elements`}
        highlightIndices={[hi1, hi2]}
        sublabel={firstEx?.explanation || `Input: ${shortText(firstEx?.input ?? `[${items.join(", ")}]`, 55)}`}
      />
    );
  }

  return <DiagramFrame>{body}</DiagramFrame>;
}

function DiagramFrame({ children }: { children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  const [zoom, setZoom] = useState(125);

  return (
    <>
      <div className="min-w-0 overflow-hidden rounded-xl border border-accent/25 bg-surface-muted/70">
        <div className="flex items-center justify-between border-b border-border/70 bg-surface-muted px-3.5 py-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-accent">
            Visual Diagram
          </span>
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-foreground transition hover:border-accent/50 hover:text-accent"
          >
            Expand &amp; Zoom
          </button>
        </div>
        <div className="flex w-full justify-center overflow-x-auto bg-background/60 p-3 text-foreground sm:p-4 [&>svg]:h-auto [&>svg]:w-full">
          {children}
        </div>
      </div>

      {expanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Visual Diagram Zoom"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setExpanded(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-muted px-4 py-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-accent">
                Visual Diagram ({zoom}%)
              </span>
              <div className="flex items-center gap-1.5">
                {[100, 125, 150, 200].map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setZoom(level)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      zoom === level
                        ? "bg-accent text-accent-foreground"
                        : "border border-border bg-surface text-foreground hover:bg-surface-muted"
                    }`}
                  >
                    {level}%
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  className="ml-2 rounded-md border border-border bg-surface px-3 py-1 text-xs font-semibold text-foreground hover:bg-surface-muted"
                >
                  Close
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-background p-6">
              <div
                className="mx-auto origin-top transition-transform [&>svg]:h-auto [&>svg]:w-full"
                style={{ width: `${zoom}%`, maxWidth: "none" }}
              >
                {children}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
