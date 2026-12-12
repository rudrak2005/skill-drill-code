
"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import {
  getMyProblemProgress,
  listAllPublishedProblems,
  listPublicProblems,
  type ProblemDifficulty,
  type ProblemSummary,
  type ProblemsListResponse,
} from "../../lib/problems-api";
import { ProblemLevelMap } from "./problem-level-map";
import { TopicFlowBoard } from "./topic-flow-board";

const difficulties: ProblemDifficulty[] = [
  "ROOKIE",
  "CORE",
  "ELITE",
  "APEX",
  "QUANTUM",
  "MINDBEND",
];

type RequestResult =
  | {
    key: string;
    response: ProblemsListResponse;
    error: null;
  }
  | {
    key: string;
    response: null;
    error: string;
  };

function displayDifficulty(value: string): string {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function DifficultyBadge({
  difficulty,
}: {
  difficulty: ProblemDifficulty;
}) {
  return (
    <span className="inline-flex rounded-full border border-border bg-surface-muted px-2.5 py-1 text-xs font-semibold">
      {displayDifficulty(difficulty)}
    </span>
  );
}

function ProblemRow({
  problem,
  solved,
}: {
  problem: ProblemSummary;
  solved: boolean;
}) {
  return (
    <article className="group rounded-2xl border border-border bg-surface p-5 transition hover:border-accent/40 hover:shadow-md sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/problems/${encodeURIComponent(problem.slug)}`}
              className="text-base font-semibold text-foreground transition hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:text-lg"
            >
              {problem.title}
            </Link>

            {solved && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <span aria-hidden="true">✓</span>
                Solved
              </span>
            )}
          </div>

          <p className="mt-2 text-xs text-muted">
            {problem.topics.length > 0
              ? problem.topics.map((topic) => topic.name).join(" · ")
              : "Coding problem"}
          </p>

          {problem.tags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {problem.tags.map((tag) => (
                <span
                  key={tag.slug}
                  className="rounded-lg border border-border bg-surface-muted px-2.5 py-1 text-xs text-muted"
                >
                  {tag.name}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <DifficultyBadge difficulty={problem.difficulty} />

          <Link
            href={`/problems/${encodeURIComponent(problem.slug)}`}
            aria-label={`Open ${problem.title}`}
            className="rounded-lg border border-border px-3 py-2 text-sm font-medium transition hover:bg-surface-muted"
          >
            Solve <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}

export function ProblemsClient({
  initialSearch = "",
}: {
  initialSearch?: string;
}) {
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [difficultyInput, setDifficultyInput] =
    useState<ProblemDifficulty | "">("");
  const [difficulty, setDifficulty] =
    useState<ProblemDifficulty | "">("");
  const [tagInput, setTagInput] = useState("");
  const [tag, setTag] = useState("");
  const [page, setPage] = useState(1);
  const [retryCount, setRetryCount] = useState(0);
  const [requestResult, setRequestResult] =
    useState<RequestResult | null>(null);
  const [solvedSlugs, setSolvedSlugs] = useState<Set<string>>(
    () => new Set(),
  );
  const [failedSlugs, setFailedSlugs] = useState<Set<string>>(
    () => new Set(),
  );
  useEffect(() => {
    const controller = new AbortController();

    void getMyProblemProgress(controller.signal)
      .then((progress) => {
        if (!controller.signal.aborted) {
          setSolvedSlugs(new Set(progress.solvedProblemSlugs));
          setFailedSlugs(new Set(progress.failedProblemSlugs ?? []));
        }
      })
      .catch(() => {
        // Guests and users with expired sessions can still browse problems.
      });

    return () => controller.abort();
  }, []);
  const request = useMemo(
    () => ({
      page: 1,
      limit: 50,
      search,
      difficulty,
      tag,
      retryCount,
    }),
    [search, difficulty, tag, retryCount],
  );

  const requestKey = JSON.stringify(request);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchAllFiltered() {
      const firstPage = await listPublicProblems(
        {
          page: 1,
          limit: 50,
          search: request.search,
          difficulty: request.difficulty,
          tag: request.tag,
        },
        controller.signal,
      );

      if (!controller.signal.aborted) {
        setRequestResult({
          key: requestKey,
          response: {
            data: firstPage.data,
            pagination: {
              ...firstPage.pagination,
              page: 1,
              totalPages: 1,
            },
          },
          error: null,
        });
      }

      const allItems = [...firstPage.data];
      const totalPages = firstPage.pagination.totalPages;

      if (totalPages > 1) {
        const isUnfiltered =
          !request.search && !request.difficulty && !request.tag;
        if (isUnfiltered) {
          const allCatalog = await listAllPublishedProblems(controller.signal);
          return {
            data: allCatalog,
            pagination: {
              ...firstPage.pagination,
              page: 1,
              totalPages: 1,
            },
          };
        }

        const remainingPages = Array.from(
          { length: totalPages - 1 },
          (_, index) => index + 2,
        );
        const BATCH_SIZE = 6;
        for (let i = 0; i < remainingPages.length; i += BATCH_SIZE) {
          const batch = remainingPages.slice(i, i + BATCH_SIZE);
          const batchResults = await Promise.all(
            batch.map((p) =>
              listPublicProblems(
                {
                  page: p,
                  limit: 50,
                  search: request.search,
                  difficulty: request.difficulty,
                  tag: request.tag,
                },
                controller.signal,
              ),
            ),
          );
          for (const nextPage of batchResults) {
            allItems.push(...nextPage.data);
          }
        }
      }

      const uniqueBySlug = new Map<string, ProblemSummary>();
      for (const item of allItems) {
        if (!uniqueBySlug.has(item.slug)) {
          uniqueBySlug.set(item.slug, item);
        }
      }

      return {
        data: Array.from(uniqueBySlug.values()),
        pagination: {
          ...firstPage.pagination,
          page: 1,
          totalPages: 1,
        },
      };
    }

    void fetchAllFiltered()
      .then((response) => {
        if (!controller.signal.aborted) {
          setRequestResult({
            key: requestKey,
            response,
            error: null,
          });
        }
      })
      .catch((requestError: unknown) => {
        if (!controller.signal.aborted) {
          setRequestResult({
            key: requestKey,
            response: null,
            error:
              requestError instanceof Error
                ? requestError.message
                : "Unable to load problems.",
          });
        }
      });

    return () => controller.abort();
  }, [request, requestKey]);

  const resultIsCurrent = requestResult?.key === requestKey;
  const loading = !resultIsCurrent;
  const error =
    resultIsCurrent && requestResult?.error
      ? requestResult.error
      : null;
  const response =
    resultIsCurrent && requestResult?.response
      ? requestResult.response
      : null;
  const problems = response?.data ?? [];
  const [cachedTierCounts, setCachedTierCounts] = useState<
    Partial<Record<ProblemDifficulty, number>>
  >({});
  const [totalPublishedCount, setTotalPublishedCount] = useState<number | null>(
    null,
  );

  useEffect(() => {
    if (!response || request.search || request.difficulty || request.tag) {
      return;
    }
    const counts: Partial<Record<ProblemDifficulty, number>> = {};
    for (const item of response.data) {
      counts[item.difficulty] = (counts[item.difficulty] ?? 0) + 1;
    }
    setCachedTierCounts(counts);
    setTotalPublishedCount(response.data.length);
  }, [response, request.search, request.difficulty, request.tag]);

  const pagination = response?.pagination ?? {
    page,
    limit: 10,
    total: 0,
    totalPages: 0,
  };

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextSearch = searchInput.trim();
    const nextTag = tagInput.trim().toLowerCase();

    setPage(1);
    setSearch(nextSearch);
    setDifficulty(difficultyInput);
    setTag(nextTag);

    const nextUrl = new URL(window.location.href);

    if (nextSearch) {
      nextUrl.searchParams.set("search", nextSearch);
    } else {
      nextUrl.searchParams.delete("search");
    }

    window.history.replaceState(
      {},
      "",
      `${nextUrl.pathname}${nextUrl.search}`,
    );
  }

  function clearFilters() {
    setSearchInput("");
    setSearch("");
    setDifficultyInput("");
    setDifficulty("");
    setTagInput("");
    setTag("");
    setPage(1);

    window.history.replaceState(
      {},
      "",
      window.location.pathname,
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 pb-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Problem Library
          </h1>

          <p className="mt-1 max-w-2xl text-sm text-muted">
            Explore coding challenges, practice your problem-solving skills, and build consistency.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="rounded-xl border border-border bg-surface px-4 py-2.5 shadow-sm">
            <p className="text-xs text-muted">Solved</p>
            <p className="mt-0.5 text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {loading ? "—" : solvedSlugs.size}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface px-4 py-2.5 shadow-sm">
            <p className="text-xs text-muted">
              {request.search || request.difficulty || request.tag
                ? "Matching"
                : "Published"}
            </p>
            <p className="mt-0.5 text-xl font-bold tabular-nums text-foreground">
              {loading
                ? "—"
                : request.search || request.difficulty || request.tag
                  ? `${problems.length.toLocaleString()}${totalPublishedCount ? ` / ${totalPublishedCount.toLocaleString()}` : ""}`
                  : (totalPublishedCount ?? pagination.total).toLocaleString()}
            </p>
          </div>
        </div>
      </header>

      <ProblemLevelMap
        selectedDifficulty={difficulty}
        tierCounts={cachedTierCounts}
        onSelectDifficulty={(next) => {
          setDifficultyInput(next);
          setDifficulty(next);
          setPage(1);
        }}
      />

      <form
        onSubmit={applyFilters}
        className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5"
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <label className="block min-w-0">
            <span className="mb-2 block text-xs font-semibold text-muted">
              Search
            </span>
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by title or problem number (e.g. R-01, Q-08)..."
              maxLength={120}
              className="h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none transition placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/15"
            />
          </label>

          <label className="block min-w-0">
            <span className="mb-2 block text-xs font-semibold text-muted">
              Difficulty
            </span>
            <select
              value={difficultyInput}
              onChange={(event) =>
                setDifficultyInput(
                  event.target.value as ProblemDifficulty | "",
                )
              }
              className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-accent focus:ring-2 focus:ring-accent/15"
            >
              <option value="">All difficulties</option>
              {difficulties.map((item) => (
                <option key={item} value={item}>
                  {displayDifficulty(item)}
                </option>
              ))}
            </select>
          </label>

          <label className="block min-w-0">
            <span className="mb-2 block text-xs font-semibold text-muted">
              Tag
            </span>
            <input
              value={tagInput}
              onChange={(event) => setTagInput(event.target.value)}
              placeholder="e.g. two-pointers"
              maxLength={120}
              className="h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/15"
            />
          </label>

          <div className="flex items-end gap-2">
            <button
              type="submit"
              className="h-11 flex-1 rounded-xl bg-accent px-4 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              Search
            </button>
            <button
              type="button"
              onClick={clearFilters}
              className="h-11 rounded-xl border border-border px-3 text-sm font-medium transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Clear
            </button>
          </div>
        </div>
      </form>

      <section aria-labelledby="problem-list-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2
            id="problem-list-heading"
            className="text-lg font-semibold text-foreground"
          >
            Available Challenges
          </h2>
          {!loading && problems.length > 0 && (
            <p className="text-xs font-medium text-muted">
              {problems.length.toLocaleString()} problems grouped by topic
            </p>
          )}
        </div>

        {loading && (
          <div
            role="status"
            className="rounded-2xl border border-border bg-surface p-8 text-center"
          >
            <div
              className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-border border-t-accent"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm text-muted">
              Loading published problems…
            </p>
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="rounded-2xl border border-red-500/30 bg-red-500/5 p-6"
          >
            <h3 className="font-semibold">Couldn’t load problems</h3>
            <p className="mt-2 break-words text-sm text-muted">{error}</p>
            <button
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
              className="mt-4 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-surface-muted"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && problems.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
            <h3 className="text-lg font-semibold">
              No problems found
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
              Try a different search term or clear the filters.
              Only publicly published problems appear here.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 rounded-xl border border-border px-4 py-2 text-sm font-medium hover:bg-surface-muted"
            >
              Clear filters
            </button>
          </div>
        )}

        {!loading && !error && problems.length > 0 && (
          <TopicFlowBoard
            problems={problems}
            solvedSlugs={solvedSlugs}
            failedSlugs={failedSlugs}
          />
        )}
      </section>
    </div>
  );
}
