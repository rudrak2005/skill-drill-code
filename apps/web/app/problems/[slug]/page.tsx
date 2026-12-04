
"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import {
  getPublicProblem,
  type PublicProblem,
} from "../../../lib/problems-api";
import { ProblemWorkspace } from "./problem-workspace";
import { ProblemSubmissionHistory } from "./problem-submission-history";
import { ProblemStatementRenderer } from "./problem-statement-renderer";
import { ProblemVisualizerPanel } from "./problem-visualizer-panel";
function ContentSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-foreground">
        {title}
      </h2>
      <div className="mt-4 min-w-0">{children}</div>
    </section>
  );
}

export default function ProblemDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [problem, setProblem] = useState<PublicProblem | null>(null);
  const [loadedSlug, setLoadedSlug] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    void getPublicProblem(slug, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;

        setProblem(result);
        setError(null);
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;

        setProblem(null);
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load this problem.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadedSlug(slug);
        }
      });

    return () => controller.abort();
  }, [slug, retryCount]);

  const loading = loadedSlug !== slug;

  if (loading) {
    return (
      <div
        role="status"
        className="mx-auto max-w-4xl py-16 text-center"
      >
        <div
          className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-border border-t-accent"
          aria-hidden="true"
        />
        <p className="mt-4 text-sm text-muted">
          Loading problem…
        </p>
      </div>
    );
  }

  if (error || !problem) {
    const isNotFound =
      error?.includes("404") ||
      error?.toLowerCase().includes("not found");

    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-border bg-surface p-8 text-center">
        <h1 className="text-2xl font-semibold">
          Problem unavailable
        </h1>

        <p
          role="status"
          className="mt-3 text-sm leading-6 text-muted"
        >
          {isNotFound
            ? "This problem does not exist or is not publicly available."
            : error || "This problem could not be found."}
        </p>

        {!isNotFound && (
          <button
            type="button"
            onClick={() => {
              setProblem(null);
              setError(null);
              setLoadedSlug(null);
              setRetryCount((count) => count + 1);
            }}
            className="mt-5 rounded-xl border border-border px-4 py-2 text-sm font-medium hover:bg-surface-muted"
          >
            Try again
          </button>
        )}

        <div>
          <Link
            href="/problems"
            className="mt-5 inline-flex rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:brightness-110"
          >
            Back to Problem Library
          </Link>
        </div>
      </div>
    );
  }

  return (
    <article className="mx-auto w-full max-w-6xl space-y-6 pb-12">
      <Link
        href="/problems"
        className="inline-flex items-center gap-2 text-sm font-medium text-muted transition hover:text-accent"
      >
        <span aria-hidden="true">←</span>
        Problem Library
      </Link>

      <header className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-border bg-surface-muted px-3 py-1 text-xs font-semibold">
            {problem.difficulty}
          </span>

          {problem.tags.map((tag) => (
            <span
              key={tag.slug}
              className="rounded-full border border-border px-3 py-1 text-xs text-muted"
            >
              {tag.name}
            </span>
          ))}
        </div>

        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          {problem.title}
        </h1>

        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted">
          <span>Time limit: {problem.timeLimitMs} ms</span>
          <span>Memory limit: {problem.memoryLimitMb} MB</span>
        </div>
      </header>

      <ContentSection title="Problem Statement">
        <ProblemStatementRenderer
          content={problem.statement}
          topics={problem.topics}
          title={problem.title}
          slug={problem.slug}
          examples={problem.examples}
        />
      </ContentSection>

      {(() => {
        const complexityItems = problem.constraints.filter((c) =>
          /complexity/i.test(c.label),
        );
        if (complexityItems.length === 0) return null;
        return (
          <ContentSection title="Accepted Complexity">
            <div className="grid gap-3 sm:grid-cols-2">
              {complexityItems.map((item, idx) => (
                <div
                  key={`${item.label}-${idx}`}
                  className="min-w-0 rounded-xl border border-accent/25 bg-accent-soft/30 p-3.5"
                >
                  <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                    {item.label}
                  </p>
                  <p className="mt-1 break-words font-mono text-sm font-semibold text-foreground">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </ContentSection>
        );
      })()}

      {problem.constraints.length > 0 && (
        <ContentSection title="Constraints">
          <ul className="space-y-3">
            {problem.constraints.map((constraint, index) => (
              <li
                key={`${constraint.label}-${index}`}
                className="rounded-xl bg-surface-muted p-3"
              >
                <p className="text-sm font-medium">
                  {constraint.label}
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-muted">
                  {constraint.description}
                </p>
              </li>
            ))}
          </ul>
        </ContentSection>
      )}

      <ContentSection title="Input Format">
        <p className="whitespace-pre-wrap break-words text-sm leading-7">
          {problem.inputFormat}
        </p>
      </ContentSection>

      <ContentSection title="Output Format">
        <p className="whitespace-pre-wrap break-words text-sm leading-7">
          {problem.outputFormat}
        </p>
      </ContentSection>

      <ContentSection title="Examples">
        {problem.examples.length === 0 ? (
          <p className="text-sm text-muted">
            No examples have been published for this problem.
          </p>
        ) : (
          <div className="space-y-5">
            {problem.examples.map((example, index) => (
              <div
                key={`example-${index}`}
                className="rounded-xl border border-border p-4"
              >
                <h3 className="text-sm font-semibold">
                  Example {index + 1}
                </h3>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="min-w-0">
                    <p className="mb-2 text-xs font-semibold text-muted">
                      Input
                    </p>
                    <pre className="max-w-full overflow-x-auto whitespace-pre-wrap break-words rounded-lg bg-surface-muted p-3 text-sm">
                      {example.input}
                    </pre>
                  </div>

                  <div className="min-w-0">
                    <p className="mb-2 text-xs font-semibold text-muted">
                      Output
                    </p>
                    <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-lg bg-surface-muted p-3 text-sm">
                      {example.output}
                    </pre>
                  </div>
                </div>

                {example.explanation && (
                  <div className="mt-4">
                    <p className="mb-1 text-xs font-semibold text-muted">
                      Explanation
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm leading-6">
                      {example.explanation}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </ContentSection>

      <ProblemVisualizerPanel problem={problem} />

      <div className="border-t border-border pt-8">
        <ProblemWorkspace key={problem.id} problem={problem} />
      </div>
      <ProblemSubmissionHistory key={problem.id} slug={problem.slug} />
    </article>
  );
}
