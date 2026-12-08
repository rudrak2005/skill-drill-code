"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ProblemDifficulty, ProblemSummary } from "../../lib/problems-api";

const DIFFICULTY_ORDER: Record<ProblemDifficulty, number> = {
  ROOKIE: 1,
  CORE: 2,
  ELITE: 3,
  APEX: 4,
  QUANTUM: 5,
  MINDBEND: 6,
};

const TOPIC_STEP_PRIORITY: Array<[string, number]> = [
  ["array", 1],
  ["hashing", 2],
  ["two pointer", 3],
  ["sliding window", 4],
  ["string", 5],
  ["binary search", 6],
  ["sorting", 7],
  ["greedy", 7],
  ["linked list", 8],
  ["stack", 9],
  ["queue", 10],
  ["search", 11],
  ["recursion", 12],
  ["math", 13],
  ["heap", 14],
  ["bit", 15],
  ["tree", 16],
  ["trie", 17],
  ["segment", 18],
  ["graph", 19],
  ["shortest path", 20],
  ["dp", 21],
  ["dynamic programming", 22],
  ["game", 23],
  ["design", 24],
];

function getTopicOrder(topicName: string): number {
  const lower = topicName.toLowerCase();
  for (const [kw, rank] of TOPIC_STEP_PRIORITY) {
    if (lower.includes(kw)) return rank;
  }
  return 99;
}

function displayDifficulty(value: string): string {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function extractProblemCode(slug: string, fallbackIndex: number): string {
  const m = slug.match(/^([a-z]-\d{2})-/i);
  if (m) return m[1].toUpperCase();
  return `#${String(fallbackIndex).padStart(2, "0")}`;
}

function chunkIntoColumns<T>(items: T[], maxRows = 3): T[][] {
  const cols: T[][] = [];
  for (let i = 0; i < items.length; i += maxRows) {
    cols.push(items.slice(i, i + maxRows));
  }
  return cols;
}

const MAX_VERTICAL_TOPICS = 3;
const COLLAPSED_TOPIC_COUNT = 18;

export function TopicFlowBoard({
  problems,
  solvedSlugs,
  failedSlugs = new Set<string>(),
}: {
  problems: ProblemSummary[];
  solvedSlugs: Set<string>;
  failedSlugs?: Set<string>;
}) {
  const [selectedTopic, setSelectedTopic] = useState<string>("ALL");
  const [topicPage, setTopicPage] = useState(1);
  const [topicsExpanded, setTopicsExpanded] = useState(false);

  const { topicGroups, uniqueProblemCount } = useMemo(() => {
    const uniqueProblems = new Map<string, ProblemSummary>();
    for (const prob of problems) {
      if (!uniqueProblems.has(prob.slug)) {
        uniqueProblems.set(prob.slug, prob);
      }
    }

    const map = new Map<string, Map<string, ProblemSummary>>();
    for (const prob of uniqueProblems.values()) {
      const topicNames =
        prob.topics.length > 0
          ? Array.from(new Set(prob.topics.map((t) => t.name)))
          : ["General Algorithms"];
      for (const topicName of topicNames) {
        let bucket = map.get(topicName);
        if (!bucket) {
          bucket = new Map<string, ProblemSummary>();
          map.set(topicName, bucket);
        }
        bucket.set(prob.slug, prob);
      }
    }

    const groups = Array.from(map.entries())
      .map(([topic, bucket]) => ({
        topic,
        order: getTopicOrder(topic),
        items: Array.from(bucket.values()).sort(
          (a, b) =>
            (DIFFICULTY_ORDER[a.difficulty] ?? 99) -
              (DIFFICULTY_ORDER[b.difficulty] ?? 99) ||
            a.slug.localeCompare(b.slug),
        ),
      }))
      .sort((a, b) => a.order - b.order || b.items.length - a.items.length || a.topic.localeCompare(b.topic));

    return {
      topicGroups: groups,
      uniqueProblemCount: uniqueProblems.size,
    };
  }, [problems]);

  const filteredGroups =
    selectedTopic === "ALL"
      ? topicGroups
      : topicGroups.filter((g) => g.topic === selectedTopic);

  const totalTopicPages = Math.max(
    1,
    Math.ceil(filteredGroups.length / MAX_VERTICAL_TOPICS),
  );
  const safePage = Math.min(topicPage, totalTopicPages);
  const visibleGroups = filteredGroups.slice(
    (safePage - 1) * MAX_VERTICAL_TOPICS,
    safePage * MAX_VERTICAL_TOPICS,
  );

  const visibleTopicChips = topicsExpanded
    ? topicGroups
    : topicGroups.slice(0, COLLAPSED_TOPIC_COUNT);
  const hasMoreTopics = topicGroups.length > COLLAPSED_TOPIC_COUNT;

  return (
    <div className="space-y-4">
      {/* Compact LeetCode-style Topic Bar */}
      <div className="rounded-2xl border border-border bg-surface p-3.5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
          <button
            type="button"
            onClick={() => {
              setSelectedTopic("ALL");
              setTopicPage(1);
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
              selectedTopic === "ALL"
                ? "bg-accent text-accent-foreground font-semibold shadow-2xs"
                : "text-foreground hover:text-accent"
            }`}
          >
            <span>All Topics</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                selectedTopic === "ALL"
                  ? "bg-white/20 text-accent-foreground"
                  : "bg-surface-muted text-muted"
              }`}
            >
              {uniqueProblemCount}
            </span>
          </button>

          {visibleTopicChips.map((g) => {
            const isActive = selectedTopic === g.topic;
            return (
              <button
                key={g.topic}
                type="button"
                onClick={() => {
                  setSelectedTopic(isActive ? "ALL" : g.topic);
                  setTopicPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs transition ${
                  isActive
                    ? "bg-accent font-semibold text-accent-foreground shadow-2xs"
                    : "text-foreground/90 hover:bg-surface-muted hover:text-accent"
                }`}
              >
                <span>{g.topic}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium tabular-nums ${
                    isActive
                      ? "bg-white/20 text-accent-foreground"
                      : "bg-surface-muted text-muted"
                  }`}
                >
                  {g.items.length}
                </span>
              </button>
            );
          })}

          {hasMoreTopics && (
            <button
              type="button"
              onClick={() => setTopicsExpanded((prev) => !prev)}
              className="ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-muted transition hover:bg-surface-muted hover:text-foreground"
            >
              {topicsExpanded ? "Collapse ^" : `Expand (${topicGroups.length - COLLAPSED_TOPIC_COUNT} more) v`}
            </button>
          )}
        </div>
      </div>

      {/* Roadmap Canvas (Max 3 Topic Rows, Max 3 Questions Vertically per Column + Horizontal Scroll) */}
      <div className="relative overflow-hidden rounded-3xl border border-border bg-surface p-4 shadow-sm sm:p-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "radial-gradient(rgba(59,130,246,0.18) 1px, transparent 1px)",
            backgroundSize: "20px 20px",
          }}
        />

        <div className="relative z-10 space-y-4">
          {visibleGroups.map((group) => {
            const globalStepIndex =
              topicGroups.findIndex((g) => g.topic === group.topic) + 1;
            const solvedCount = group.items.filter((p) =>
              solvedSlugs.has(p.slug),
            ).length;
            const columns = chunkIntoColumns(group.items, 3);

            return (
              <div
                key={group.topic}
                className="flex flex-col gap-3 rounded-2xl border border-border bg-background/90 p-3 lg:flex-row lg:items-center lg:gap-0"
              >
                {/* Left: Topic Step Node */}
                <div className="flex shrink-0 items-center lg:w-44">
                  <div className="w-full rounded-xl border-2 border-accent/60 bg-surface p-2 shadow-2xs">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-accent font-mono text-[9px] font-bold text-accent-foreground">
                        {String(globalStepIndex).padStart(2, "0")}
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-muted">
                        {solvedCount}/{group.items.length}
                      </span>
                    </div>
                    <h3 className="mt-1 truncate text-xs font-bold text-foreground">
                      {group.topic}
                    </h3>
                  </div>

                  {/* Connector arrow from Topic Node into Column 1 */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 28 16"
                    className="hidden h-4 w-7 shrink-0 text-accent lg:block"
                    fill="none"
                  >
                    <circle cx="2" cy="8" r="2" className="fill-accent" />
                    <line
                      x1="4"
                      y1="8"
                      x2="23"
                      y2="8"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    />
                    <polyline
                      points="18,4 24,8 18,12"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                {/* Right: Horizontal Scrollable Columns (Max 3 boxes vertically per column) */}
                <div className="min-w-0 flex-1 overflow-x-auto pb-1.5">
                  <div className="flex w-max flex-nowrap items-stretch">
                    {columns.map((colItems, colIdx) => {
                      const hasNextCol = colIdx < columns.length - 1;
                      const isReverseSnake = colIdx % 2 === 1;
                      const displayCol = isReverseSnake
                        ? [...colItems].reverse()
                        : colItems;

                      return (
                        <div
                          key={`${group.topic}-col-${colIdx}`}
                          className="flex shrink-0 items-center"
                        >
                          {/* Vertical column of max 3 compact question boxes */}
                          <div className="flex flex-col items-center">
                            {displayCol.map((problem, rowIdx) => {
                              const globalIdx = isReverseSnake
                                ? colIdx * 3 + (colItems.length - 1 - rowIdx)
                                : colIdx * 3 + rowIdx;
                              const isSolved = solvedSlugs.has(problem.slug);
                              const isFailed = !isSolved && failedSlugs.has(problem.slug);
                              const code = extractProblemCode(
                                problem.slug,
                                globalIdx + 1,
                              );
                              const hasVertNext = rowIdx < displayCol.length - 1;

                              return (
                                <div
                                  key={problem.id}
                                  className="flex flex-col items-center"
                                >
                                  <Link
                                    href={`/problems/${encodeURIComponent(problem.slug)}`}
                                    className={`group flex w-[132px] flex-col justify-between rounded-lg border p-1.5 transition hover:-translate-y-0.5 hover:border-accent hover:shadow-xs ${
                                      isSolved
                                        ? "border-emerald-600/80 bg-emerald-500/25 dark:border-emerald-500/70 dark:bg-emerald-900/45"
                                        : isFailed
                                          ? "border-amber-500/70 bg-amber-500/10"
                                          : "border-border bg-surface"
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="rounded bg-accent-soft px-1 py-0.5 font-mono text-[8px] font-bold text-accent">
                                        {code}
                                      </span>
                                      <div className="flex items-center gap-0.5">
                                        {isSolved && (
                                          <span
                                            title="Solved"
                                            className="rounded-full bg-emerald-500/20 px-1 text-[8px] font-bold text-emerald-700 dark:text-emerald-300"
                                          >
                                            ✓
                                          </span>
                                        )}
                                        {isFailed && (
                                          <span
                                            title="Failed submission"
                                            className="rounded-full bg-amber-500/25 px-1 text-[8px] font-bold text-amber-800 dark:text-amber-300"
                                          >
                                            !
                                          </span>
                                        )}
                                        <span className="rounded border border-border bg-surface-muted px-1 py-0.5 text-[8px] font-medium text-muted">
                                          {displayDifficulty(problem.difficulty)}
                                        </span>
                                      </div>
                                    </div>

                                    <p
                                      title={problem.title}
                                      className="mt-1 truncate text-[10px] font-semibold text-foreground group-hover:text-accent"
                                    >
                                      {problem.title}
                                    </p>

                                    <div className="mt-0.5 flex items-center justify-between text-[8px] text-muted">
                                      <span>Step {globalIdx + 1}</span>
                                      <span className="font-semibold text-accent">
                                        Solve →
                                      </span>
                                    </div>
                                  </Link>

                                  {/* Vertical flow arrow between boxes in same column */}
                                  {hasVertNext && (
                                    <svg
                                      aria-hidden="true"
                                      viewBox="0 0 16 18"
                                      className="my-0.5 h-4 w-4 shrink-0 text-accent/75"
                                      fill="none"
                                    >
                                      <line
                                        x1="8"
                                        y1="1"
                                        x2="8"
                                        y2="14"
                                        stroke="currentColor"
                                        strokeWidth="1.6"
                                      />
                                      {isReverseSnake ? (
                                        <polyline
                                          points="4,5 8,1 12,5"
                                          stroke="currentColor"
                                          strokeWidth="1.6"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        />
                                      ) : (
                                        <polyline
                                          points="4,10 8,14 12,10"
                                          stroke="currentColor"
                                          strokeWidth="1.6"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        />
                                      )}
                                    </svg>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {/* Horizontal snake connector to next column */}
                          {hasNextCol && (
                            <div
                              className={`mx-1.5 flex shrink-0 self-stretch ${isReverseSnake ? "items-start pt-5" : "items-end pb-5"
                                }`}
                            >
                              <svg
                                aria-hidden="true"
                                viewBox="0 0 28 16"
                                className="h-4 w-7 text-accent/80"
                                fill="none"
                              >
                                <circle cx="2" cy="8" r="2" className="fill-accent" />
                                <line
                                  x1="4"
                                  y1="8"
                                  x2="23"
                                  y2="8"
                                  stroke="currentColor"
                                  strokeWidth="1.8"
                                />
                                <polyline
                                  points="18,4 24,8 18,12"
                                  stroke="currentColor"
                                  strokeWidth="1.8"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Vertical Topic Pagination (Max 3 topics per view) */}
        {totalTopicPages > 1 && (
          <div className="relative z-10 mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3.5 text-xs text-muted">
            <span>
              Showing {visibleGroups.length} of {filteredGroups.length} topics (max 3 rows)
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setTopicPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-border bg-background px-3 py-1 font-medium text-foreground transition hover:bg-surface-muted disabled:opacity-40"
              >
                ← Prev Topics
              </button>
              {Array.from({ length: totalTopicPages }, (_, i) => i + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setTopicPage(pageNum)}
                  className={`min-w-[28px] rounded-lg border px-2 py-1 font-mono text-[11px] font-semibold transition ${
                    pageNum === safePage
                      ? "border-accent bg-accent text-accent-foreground"
                      : "border-border bg-background text-foreground hover:bg-surface-muted"
                  }`}
                >
                  {pageNum}
                </button>
              ))}
              <button
                type="button"
                disabled={safePage >= totalTopicPages}
                onClick={() =>
                  setTopicPage((p) => Math.min(totalTopicPages, p + 1))
                }
                className="rounded-lg border border-border bg-background px-3 py-1 font-medium text-foreground transition hover:bg-surface-muted disabled:opacity-40"
              >
                Next Topics →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
