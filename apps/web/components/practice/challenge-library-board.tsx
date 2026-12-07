"use client";

import { useMemo, useState } from "react";

export type ChallengeDifficulty =
  | "ROOKIE"
  | "CORE"
  | "ELITE"
  | "APEX"
  | "QUANTUM"
  | "MINDBEND";

export interface LibraryChallengeItem {
  id: string;
  code?: string;
  title: string;
  topic: string;
  difficulty: string;
  summary?: string;
  solved?: boolean;
  failed?: boolean;
}

const DIFFICULTY_META: Array<{
  id: ChallengeDifficulty;
  step: string;
  label: string;
  subtitle: string;
  offsetClass: string;
}> = [
  { id: "ROOKIE", step: "01", label: "Rookie", subtitle: "Basic", offsetClass: "lg:translate-y-0" },
  { id: "CORE", step: "02", label: "Core", subtitle: "Easy", offsetClass: "lg:translate-y-7" },
  { id: "ELITE", step: "03", label: "Elite", subtitle: "Medium", offsetClass: "lg:translate-y-0" },
  { id: "APEX", step: "04", label: "Apex", subtitle: "Hard", offsetClass: "lg:translate-y-7" },
  { id: "QUANTUM", step: "05", label: "Quantum", subtitle: "Complex", offsetClass: "lg:translate-y-0" },
  { id: "MINDBEND", step: "06", label: "Mindbend", subtitle: "Unique", offsetClass: "lg:translate-y-7" },
];

const DIFFICULTY_ORDER: Record<string, number> = {
  ROOKIE: 1,
  CORE: 2,
  ELITE: 3,
  APEX: 4,
  QUANTUM: 5,
  MINDBEND: 6,
};

function normalizeDifficulty(value: string): ChallengeDifficulty {
  const upper = value.toUpperCase();
  if (upper in DIFFICULTY_ORDER) {
    return upper as ChallengeDifficulty;
  }
  if (upper === "EASY" || upper === "BASIC") return "ROOKIE";
  if (upper === "MEDIUM") return "ELITE";
  if (upper === "HARD") return "APEX";
  return "CORE";
}

function displayDifficulty(value: string): string {
  const norm = normalizeDifficulty(value);
  return norm.charAt(0) + norm.slice(1).toLowerCase();
}

function chunkIntoColumns<T>(items: T[], maxRows = 3): T[][] {
  const cols: T[][] = [];
  for (let i = 0; i < items.length; i += maxRows) {
    cols.push(items.slice(i, i + maxRows));
  }
  return cols;
}

interface ChallengeLibraryBoardProps {
  trackLabel: string;
  heading: string;
  subtitle: string;
  items: LibraryChallengeItem[];
  totalCount?: number;
  onSelectChallenge: (item: LibraryChallengeItem) => void;
  actionLabel?: string;
}

/**
 * Reusable DSA-style Problem Library & Topic Flow Board for SQL, DBMS,
 * System Design, and OOP practice tracks.
 */
export function ChallengeLibraryBoard({
  trackLabel,
  heading,
  subtitle,
  items,
  totalCount,
  onSelectChallenge,
  actionLabel = "Solve",
}: ChallengeLibraryBoardProps) {
  const [search, setSearch] = useState("");
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>("");
  const [selectedTopic, setSelectedTopic] = useState<string>("ALL");
  const [topicsExpanded, setTopicsExpanded] = useState(false);
  const [topicPage, setTopicPage] = useState(1);

  const TOPICS_PER_PAGE = 3;

  const tierCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of items) {
      const diff = normalizeDifficulty(item.difficulty);
      counts[diff] = (counts[diff] ?? 0) + 1;
    }
    return counts;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedDifficulty && normalizeDifficulty(item.difficulty) !== selectedDifficulty) {
        return false;
      }
      if (q) {
        const hay = `${item.code ?? ""} ${item.title} ${item.topic} ${item.summary ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, search, selectedDifficulty]);

  const topicGroups = useMemo(() => {
    const map = new Map<string, LibraryChallengeItem[]>();
    for (const item of filteredItems) {
      const bucket = map.get(item.topic) ?? [];
      bucket.push(item);
      map.set(item.topic, bucket);
    }
    return Array.from(map.entries()).map(([topic, list]) => ({
      topic,
      items: [...list].sort(
        (a, b) =>
          (DIFFICULTY_ORDER[normalizeDifficulty(a.difficulty)] ?? 99) -
            (DIFFICULTY_ORDER[normalizeDifficulty(b.difficulty)] ?? 99) ||
          a.title.localeCompare(b.title),
      ),
    }));
  }, [filteredItems]);

  const filteredGroups =
    selectedTopic === "ALL"
      ? topicGroups
      : topicGroups.filter((g) => g.topic === selectedTopic);

  const totalTopicPages = Math.max(1, Math.ceil(filteredGroups.length / TOPICS_PER_PAGE));
  const safePage = Math.min(topicPage, totalTopicPages);
  const visibleGroups = filteredGroups.slice(
    (safePage - 1) * TOPICS_PER_PAGE,
    safePage * TOPICS_PER_PAGE,
  );

  const collapsedLimit = 14;
  const visibleTopicChips = topicsExpanded
    ? topicGroups
    : topicGroups.slice(0, collapsedLimit);

  const solvedTotal = items.filter((i) => i.solved).length;

  return (
    <div className="space-y-6">
      {/* Header matching DSA Problem Library */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            {trackLabel}
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            {heading}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            {subtitle}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-border bg-surface px-4 py-3">
            <p className="text-xs text-muted">Solved</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {solvedTotal}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface px-4 py-3">
            <p className="text-xs text-muted">Challenges</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
              {totalCount ?? items.length}
            </p>
          </div>
        </div>
      </header>

      {/* 6 Arena Level Cards (Zig-Zag Circuit Path matching DSA) */}
      <section className="relative overflow-hidden rounded-3xl border border-border bg-surface p-5 shadow-sm sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            backgroundImage:
              "radial-gradient(rgba(59,130,246,0.2) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
              Progression Path · 6 Levels
            </p>
            <h2 className="mt-0.5 text-base font-semibold text-foreground sm:text-lg">
              Choose Your Level
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedDifficulty("");
              setTopicPage(1);
            }}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
              selectedDifficulty === ""
                ? "border-accent bg-accent text-accent-foreground"
                : "border-border bg-surface-muted text-muted hover:border-accent/40 hover:text-foreground"
            }`}
          >
            All Levels
          </button>
        </div>

        <div className="relative z-10 mt-6 lg:pb-8">
          {/* Dashed zig-zag SVG connector (desktop) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1000 110"
            preserveAspectRatio="none"
            className="pointer-events-none absolute top-7 right-8 left-8 hidden h-20 w-[calc(100%-4rem)] lg:block"
            fill="none"
          >
            <polyline
              points="40,25 225,75 410,25 595,75 780,25 960,75"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray="6 6"
              className="text-accent/40"
            />
          </svg>

          <div className="relative grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 lg:gap-4">
            {DIFFICULTY_META.map((node) => {
              const isSelected = selectedDifficulty === node.id;
              const count = tierCounts[node.id] ?? 0;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => {
                    setSelectedDifficulty(isSelected ? "" : node.id);
                    setTopicPage(1);
                  }}
                  className={`group relative flex flex-col items-start rounded-2xl border p-3.5 text-left transition duration-200 ${node.offsetClass} ${
                    isSelected
                      ? "border-accent bg-accent text-accent-foreground shadow-md"
                      : "border-border bg-background/95 text-foreground shadow-2xs hover:-translate-y-0.5 hover:border-accent/50"
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                        isSelected ? "bg-white/20 text-accent-foreground" : "bg-accent-soft text-accent"
                      }`}
                    >
                      L{node.step}
                    </span>
                    <span
                      className={`font-mono text-[11px] font-semibold ${
                        isSelected ? "text-accent-foreground/90" : "text-muted"
                      }`}
                    >
                      {count} Qs
                    </span>
                  </div>
                  <p className="mt-2.5 text-sm font-bold tracking-tight">{node.label}</p>
                  <p className={`text-[11px] ${isSelected ? "text-accent-foreground/80" : "text-muted"}`}>
                    {node.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Search Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:flex-row sm:items-center">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setTopicPage(1);
          }}
          placeholder="Search challenges by title, topic, or keyword..."
          className="h-10 flex-1 rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-accent"
        />
        {(search || selectedDifficulty || selectedTopic !== "ALL") && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setSelectedDifficulty("");
              setSelectedTopic("ALL");
              setTopicPage(1);
            }}
            className="h-10 rounded-xl border border-border px-4 text-xs font-medium text-muted hover:bg-surface-muted hover:text-foreground"
          >
            Clear Filters
          </button>
        )}
      </div>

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
                ? "bg-accent font-semibold text-accent-foreground shadow-2xs"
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
              {filteredItems.length}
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

          {topicGroups.length > collapsedLimit && (
            <button
              type="button"
              onClick={() => setTopicsExpanded((prev) => !prev)}
              className="ml-auto rounded-full px-2.5 py-1 text-xs font-medium text-muted hover:bg-surface-muted hover:text-foreground"
            >
              {topicsExpanded ? "Collapse ^" : `Expand (${topicGroups.length - collapsedLimit} more) v`}
            </button>
          )}
        </div>
      </div>

      {/* Topic Flow Roadmap */}
      <div className="relative overflow-hidden rounded-3xl border border-border bg-surface p-4 shadow-sm sm:p-5">
        {visibleGroups.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted">
            No challenges match your current filters.
          </div>
        ) : (
          <div className="space-y-4">
            {visibleGroups.map((group, groupIdx) => {
              const solvedCount = group.items.filter((i) => i.solved).length;
              const columns = chunkIntoColumns(group.items, 3);

              return (
                <div
                  key={group.topic}
                  className="flex flex-col gap-3 rounded-2xl border border-border bg-background/90 p-3 lg:flex-row lg:items-center lg:gap-0"
                >
                  {/* Left: Topic Node */}
                  <div className="flex shrink-0 items-center lg:w-48">
                    <div className="w-full rounded-xl border-2 border-accent/60 bg-surface p-2.5 shadow-2xs">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-accent font-mono text-[9px] font-bold text-accent-foreground">
                          {String((safePage - 1) * TOPICS_PER_PAGE + groupIdx + 1).padStart(2, "0")}
                        </span>
                        <span className="font-mono text-[10px] font-semibold text-muted">
                          {solvedCount}/{group.items.length}
                        </span>
                      </div>
                      <h3 className="mt-1 truncate text-xs font-bold text-foreground">
                        {group.topic}
                      </h3>
                    </div>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 28 16"
                      className="hidden h-4 w-7 shrink-0 text-accent lg:block"
                      fill="none"
                    >
                      <circle cx="2" cy="8" r="2" className="fill-accent" />
                      <line x1="4" y1="8" x2="23" y2="8" stroke="currentColor" strokeWidth="1.8" />
                      <polyline points="18,4 24,8 18,12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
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
                              {displayCol.map((item, rowIdx) => {
                                const globalIdx = isReverseSnake
                                  ? colIdx * 3 + (colItems.length - 1 - rowIdx)
                                  : colIdx * 3 + rowIdx;
                                const code =
                                  item.code ||
                                  `#${String(globalIdx + 1).padStart(2, "0")}`;
                                const isSolved = Boolean(item.solved);
                                const isFailed = !isSolved && Boolean(item.failed);
                                const hasVertNext = rowIdx < displayCol.length - 1;

                                return (
                                  <div
                                    key={item.id}
                                    className="flex flex-col items-center"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => onSelectChallenge(item)}
                                      className={`group flex w-[132px] flex-col justify-between rounded-lg border p-1.5 text-left transition hover:-translate-y-0.5 hover:border-accent hover:shadow-xs ${
                                        isSolved
                                          ? "border-emerald-500/70 bg-emerald-500/10"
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
                                            {displayDifficulty(item.difficulty)}
                                          </span>
                                        </div>
                                      </div>

                                      <p
                                        title={item.title}
                                        className="mt-1 truncate text-[10px] font-semibold text-foreground group-hover:text-accent"
                                      >
                                        {item.title}
                                      </p>

                                      <div className="mt-0.5 flex items-center justify-between text-[8px] text-muted">
                                        <span>Step {globalIdx + 1}</span>
                                        <span className="font-semibold text-accent">
                                          {actionLabel} →
                                        </span>
                                      </div>
                                    </button>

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
                                className={`mx-1.5 flex shrink-0 self-stretch ${
                                  isReverseSnake
                                    ? "items-start pt-5"
                                    : "items-end pb-5"
                                }`}
                              >
                                <svg
                                  aria-hidden="true"
                                  viewBox="0 0 28 16"
                                  className="h-4 w-7 text-accent/80"
                                  fill="none"
                                >
                                  <circle
                                    cx="2"
                                    cy="8"
                                    r="2"
                                    className="fill-accent"
                                  />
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
        )}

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
                onClick={() => setTopicPage((p) => Math.min(totalTopicPages, p + 1))}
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
