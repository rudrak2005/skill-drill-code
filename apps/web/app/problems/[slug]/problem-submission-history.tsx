"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  getProblemSubmissionHistory,
  type ProblemSubmissionHistoryResponse,
} from "../../../lib/problems-api";

interface HistoryResult {
  key: string;
  response: ProblemSubmissionHistoryResponse | null;
  error: string | null;
}

function formatVerdict(verdict: string): string {
  return verdict
    .split("_")
    .map(
      (part) =>
        part.charAt(0) + part.slice(1).toLowerCase(),
    )
    .join(" ");
}

function verdictClass(verdict: string): string {
  if (verdict === "ACCEPTED") {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
  }

  if (
    verdict === "WRONG_ANSWER" ||
    verdict === "COMPILATION_ERROR" ||
    verdict === "RUNTIME_ERROR"
  ) {
    return "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300";
  }

  return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300";
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unknown date";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function ProblemSubmissionHistory({
  slug,
}: {
  slug: string;
}) {
  const [page, setPage] = useState(1);
  const [retryCount, setRetryCount] = useState(0);
  const [historyResult, setHistoryResult] =
    useState<HistoryResult | null>(null);

  const limit = 10;
  const requestKey = `${slug}:${page}:${retryCount}`;

  useEffect(() => {
    const controller = new AbortController();

    void getProblemSubmissionHistory(
      slug,
      page,
      limit,
      controller.signal,
    )
      .then((response) => {
        if (!controller.signal.aborted) {
          setHistoryResult({
            key: requestKey,
            response,
            error: null,
          });
        }
      })
      .catch((requestError: unknown) => {
        if (!controller.signal.aborted) {
          setHistoryResult({
            key: requestKey,
            response: null,
            error:
              requestError instanceof Error
                ? requestError.message
                : "Unable to load submission history.",
          });
        }
      });

    return () => controller.abort();
  }, [slug, page, retryCount, requestKey]);

  useEffect(() => {
    const handleSubmissionCompleted = (event: Event) => {
      const detail = (event as CustomEvent<{ slug?: string }>).detail;

      if (detail?.slug !== slug) return;

      setPage(1);
      setRetryCount((count) => count + 1);
    };

    window.addEventListener(
      "algoarenaai:submission-completed",
      handleSubmissionCompleted,
    );

    return () => {
      window.removeEventListener(
        "algoarenaai:submission-completed",
        handleSubmissionCompleted,
      );
    };
  }, [slug]);

  const isCurrent = historyResult?.key === requestKey;
  const loading = !isCurrent;
  const response = isCurrent ? historyResult?.response : null;
  const error = isCurrent ? historyResult?.error : null;

  const needsLogin =
    error !== null &&
    (error.toLowerCase().includes("authentication") ||
      error.toLowerCase().includes("login") ||
      error.includes("401"));

  return (
    <section
      aria-labelledby="submission-history-heading"
      className="overflow-hidden rounded-2xl border border-border bg-surface"
    >
      <div className="flex flex-col gap-2 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="submission-history-heading"
            className="text-lg font-semibold"
          >
            Submission history
          </h2>

          <p className="mt-1 text-xs text-muted">
            Your attempts for this problem
          </p>
        </div>

        {response && (
          <span className="text-xs text-muted">
            {response.pagination.total} submission
            {response.pagination.total === 1 ? "" : "s"}
          </span>
        )}
      </div>

      {loading && (
        <div role="status" className="space-y-3 p-5">
          <div className="h-4 w-40 animate-pulse rounded bg-surface-muted" />
          <div className="h-16 animate-pulse rounded-xl bg-surface-muted" />
          <p className="text-xs text-muted">
            Loading your submissions...
          </p>
        </div>
      )}

      {!loading && error && (
        <div className="p-5">
          <p className="font-medium">
            {needsLogin
              ? "Log in to view submission history"
              : "Unable to load submission history"}
          </p>

          <p role="alert" className="mt-2 text-sm leading-6 text-muted">
            {needsLogin
              ? "Sign in using the account you submitted with."
              : error}
          </p>

          {needsLogin ? (
            <Link
              href="/login"
              className="mt-4 inline-flex rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white"
            >
              Log in
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
              className="mt-4 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-surface-muted"
            >
              Try again
            </button>
          )}
        </div>
      )}

      {!loading && !error && response?.data.length === 0 && (
        <div className="p-8 text-center">
          <p className="font-medium">No submissions yet</p>
          <p className="mt-2 text-sm leading-6 text-muted">
            Your attempts will appear here after you submit a solution.
          </p>
        </div>
      )}

      {!loading && !error && response && response.data.length > 0 && (
        <>
          <div className="divide-y divide-border">
            {response.data.map((submission) => (
              <article key={submission.submissionId} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span
                    className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${verdictClass(submission.verdict)}`}
                  >
                    {formatVerdict(submission.verdict)}
                  </span>

                  <span className="text-xs text-muted">
                    {formatDate(submission.submittedAt)}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl bg-surface-muted/60 p-3">
                    <p className="text-xs text-muted">Language</p>
                    <p className="mt-1 text-sm font-semibold">
                      {submission.language}
                    </p>
                  </div>

                  <div className="rounded-xl bg-surface-muted/60 p-3">
                    <p className="text-xs text-muted">Tests passed</p>
                    <p className="mt-1 text-sm font-semibold tabular-nums">
                      {submission.passedTestCases}/
                      {submission.totalTestCases}
                    </p>
                  </div>

                  <div className="rounded-xl bg-surface-muted/60 p-3">
                    <p className="text-xs text-muted">Runtime</p>
                    <p className="mt-1 text-sm font-semibold tabular-nums">
                      {submission.executionTimeMs == null
                        ? "—"
                        : `${submission.executionTimeMs} ms`}
                    </p>
                  </div>

                  <div className="rounded-xl bg-surface-muted/60 p-3">
                    <p className="text-xs text-muted">Memory</p>
                    <p className="mt-1 text-sm font-semibold tabular-nums">
                      {submission.memoryKb == null
                        ? "—"
                        : `${submission.memoryKb} KB`}
                    </p>
                  </div>
                </div>

                <p className="mt-3 break-all text-[11px] text-muted">
                  Submission ID: {submission.submissionId}
                </p>

                <details className="mt-3 overflow-hidden rounded-xl border border-border">
                  <summary className="cursor-pointer bg-surface-muted/50 px-3 py-2 text-xs font-semibold">
                    View submitted code snapshot
                  </summary>
                  <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap break-words bg-background p-3 font-mono text-xs leading-5">{submission.sourceCode ?? "Source snapshot unavailable for this submission."}</pre>
                </details>
              </article>
            ))}
          </div>

          {response.pagination.totalPages > 1 && (
            <nav
              aria-label="Submission history pagination"
              className="flex items-center justify-between gap-3 border-t border-border p-4"
            >
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                className="rounded-lg border border-border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
              >
                ← Previous
              </button>

              <span className="text-xs tabular-nums text-muted">
                Page {page} of {response.pagination.totalPages}
              </span>

              <button
                type="button"
                disabled={page >= response.pagination.totalPages}
                onClick={() => setPage((current) => current + 1)}
                className="rounded-lg border border-border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next →
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}