"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1";

const initialPayload = {
  slug: "sum-two-values",
  title: "Sum Two Values",
  statement: "Given two integers, calculate and print their sum.",
  inputFormat: "Two integers a and b.",
  outputFormat: "Print a + b.",
  difficulty: "ROOKIE",
  visibility: "PRIVATE",
  timeLimitMs: 2000,
  memoryLimitMb: 256,
  constraints: [
    {
      label: "Input range",
      description: "Both inputs must be valid integers.",
    },
  ],
  examples: [
    {
      input: "2 3",
      output: "5",
      explanation: "2 + 3 equals 5.",
    },
  ],
  testCases: [
    {
      input: "2 3",
      expectedOutput: "5",
      visibility: "SAMPLE",
    },
    {
      input: "10 20",
      expectedOutput: "30",
      visibility: "HIDDEN",
    },
  ],
  referenceSolutions: [
    {
      language: "CPP",
      sourceCode:
        "#include <iostream>\nint main() { long long a, b; std::cin >> a >> b; std::cout << a + b << '\\n'; return 0; }",
      timeComplexity: "O(1)",
      spaceComplexity: "O(1)",
    },
  ],
  hints: [],
};

type ApiResult = {
  id?: string;
  status?: string;
  message?: string;
  data?: {
    id?: string;
    status?: string;
  };
};

async function requestApi(
  path: string,
  method: "GET" | "POST",
  body?: unknown,
): Promise<ApiResult> {
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

  const result = (await response.json().catch(() => ({}))) as ApiResult;

  if (!response.ok) {
    throw new Error(
      result.message ?? `Request failed (${response.status}).`,
    );
  }

  return result;
}

export default function AdminProblemsPage() {
    const [reviewDecision, setReviewDecision] = useState<
  "APPROVED" | "CHANGES_REQUESTED" | "REJECTED"
>("APPROVED");

const [reviewNote, setReviewNote] = useState("");
  const [payloadText, setPayloadText] = useState(
    JSON.stringify(initialPayload, null, 2),
  );
  const [problemId, setProblemId] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const [catalog, setCatalog] = useState<
    Array<{
      id: string;
      slug: string;
      title: string;
      difficulty: string;
      status: string;
      visibility: string;
      reviewStatus: string;
      testCaseCount: number;
      exampleCount: number;
      referenceSolutionCount?: number;
      hintCount?: number;
      topics: string[];
    }>
  >([]);
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogDifficulty, setCatalogDifficulty] = useState("ALL");
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogMeta, setCatalogMeta] = useState({ total: 0, totalPages: 1 });
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError("");
    try {
      const qs = new URLSearchParams({
        page: String(catalogPage),
        limit: "15",
        ...(catalogSearch.trim() ? { search: catalogSearch.trim() } : {}),
        ...(catalogDifficulty !== "ALL" ? { difficulty: catalogDifficulty } : {}),
      });
      const res = await fetch(`${API_BASE}/admin/problems?${qs}`, {
        credentials: "include",
        cache: "no-store",
      });
      const raw = (await res.json().catch(() => ({}))) as {
        message?: string;
        data?: { items?: typeof catalog; pagination?: { total: number; totalPages: number } };
        items?: typeof catalog;
        pagination?: { total: number; totalPages: number };
      };
      if (!res.ok) {
        throw new Error(raw.message ?? `Failed (${res.status})`);
      }
      const payload = raw.data ?? raw;
      setCatalog(payload.items ?? []);
      setCatalogMeta({
        total: payload.pagination?.total ?? 0,
        totalPages: payload.pagination?.totalPages ?? 1,
      });
    } catch (err) {
      setCatalogError(
        err instanceof Error ? err.message : "Failed to load problems.",
      );
    } finally {
      setCatalogLoading(false);
    }
  }, [catalogPage, catalogSearch, catalogDifficulty]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  async function loadProblemIntoEditor(id: string) {
    setLoadingDetailId(id);
    setStatus("");
    try {
      const res = await fetch(`${API_BASE}/admin/problems/${encodeURIComponent(id)}`, {
        credentials: "include",
        cache: "no-store",
      });
      const raw = (await res.json().catch(() => ({}))) as {
        message?: string;
        data?: { id?: string; status?: string; payload?: unknown };
        id?: string;
        status?: string;
        payload?: unknown;
      };
      if (!res.ok) {
        throw new Error(raw.message ?? `Failed (${res.status})`);
      }
      const detail = raw.data ?? raw;
      if (detail.id) setProblemId(detail.id);
      if (detail.payload) {
        setPayloadText(JSON.stringify(detail.payload, null, 2));
      }
      setStatus(`Loaded JSON for ${detail.id ?? id}${detail.status ? ` (${detail.status})` : ""}`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load problem JSON.");
    } finally {
      setLoadingDetailId(null);
    }
  }

  async function runAction(
    action: () => Promise<ApiResult>,
    successMessage: string,
  ) {
    setBusy(true);
    setStatus("");

    try {
      const result = await action();
      const data = result.data ?? result;

      if (data.id) {
        setProblemId(data.id);
      }

      setStatus(
        `${successMessage}${data.status ? ` — ${data.status}` : ""}`,
      );
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : "Something went wrong.",
      );
    } finally {
      setBusy(false);
    }
  }

  function parsePayload() {
    const parsed: unknown = JSON.parse(payloadText);

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      throw new Error("Problem payload must be a JSON object.");
    }

    return parsed;
  }

  function createDraft() {
    let payload: unknown;

    try {
      payload = parsePayload();
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : "Invalid JSON payload.",
      );
      return;
    }

    void runAction(
      () => requestApi("/admin/problems/drafts", "POST", payload),
      "Draft created",
    );
  }

  function workflowAction(
    action: "submit" | "publish" | "archive",
  ) {
    if (!problemId.trim()) {
      setStatus("Enter or create a problem ID first.");
      return;
    }

    if (
      action === "publish" &&
      !window.confirm("Publish the approved problem version?")
    ) {
      return;
    }

    if (
      action === "archive" &&
      !window.confirm("Archive this problem?")
    ) {
      return;
    }

    void runAction(
      () =>
        requestApi(
          `/admin/problems/${encodeURIComponent(problemId)}/${action}`,
          "POST",
        ),
      `Action completed: ${action}`,
    );
  }

  return (
    <main className="min-h-screen bg-[var(--background)] px-4 py-8 text-[var(--foreground)] sm:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="space-y-2 border-b border-border pb-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            SkillDrillCode / Admin
          </p>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                Problem Editor
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-muted">
                Create a problem draft, validate its structured content,
                and manage the review workflow.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin/contests"
                className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-foreground transition hover:bg-surface-muted"
              >
                Contests
              </Link>
              <Link
                href="/admin/problem-review"
                className="rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-2 text-xs font-semibold text-accent transition hover:opacity-90"
              >
                AI Problem Review &amp; Publish Gate
              </Link>
            </div>
          </div>
        </header>

        <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-foreground">
                Problems Catalog ({catalogMeta.total})
              </h2>
              <p className="text-xs text-muted">
                Browse all seeded and authored problems in PostgreSQL.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="search"
                value={catalogSearch}
                onChange={(e) => {
                  setCatalogSearch(e.target.value);
                  setCatalogPage(1);
                }}
                placeholder="Search title…"
                className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground outline-none focus:border-accent"
              />
              <select
                value={catalogDifficulty}
                onChange={(e) => {
                  setCatalogDifficulty(e.target.value);
                  setCatalogPage(1);
                }}
                className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground outline-none focus:border-accent"
              >
                <option value="ALL">All Tiers</option>
                <option value="ROOKIE">ROOKIE</option>
                <option value="CORE">CORE</option>
                <option value="ELITE">ELITE</option>
                <option value="APEX">APEX</option>
                <option value="QUANTUM">QUANTUM</option>
                <option value="MINDBEND">MINDBEND</option>
              </select>
            </div>
          </div>

          {catalogError && (
            <p className="mt-3 text-xs text-red-500">{catalogError}</p>
          )}

          <div className="mt-4 overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-muted text-muted">
                <tr>
                  <th className="px-3 py-2">Title</th>
                  <th className="px-3 py-2">Difficulty</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Review Gate</th>
                  <th className="px-3 py-2">Tests</th>
                  <th className="px-3 py-2">Solutions</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {catalogLoading ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-6 text-center text-muted">
                      Loading problems…
                    </td>
                  </tr>
                ) : catalog.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-6 text-center text-muted">
                      No problems found.
                    </td>
                  </tr>
                ) : (
                  catalog.map((p) => (
                    <tr key={p.id} className="border-b border-border/60">
                      <td className="px-3 py-2 font-medium text-foreground">
                        {p.title}
                        <div className="font-mono text-[10px] text-muted">{p.slug}</div>
                      </td>
                      <td className="px-3 py-2">{p.difficulty}</td>
                      <td className="px-3 py-2 font-semibold">{p.status}</td>
                      <td className="px-3 py-2">{p.reviewStatus}</td>
                      <td className="px-3 py-2">{p.testCaseCount}</td>
                      <td className="px-3 py-2">{p.referenceSolutionCount ?? 0}</td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={loadingDetailId === p.id}
                            onClick={() => void loadProblemIntoEditor(p.id)}
                            className="rounded border border-border px-2 py-1 text-[11px] hover:bg-surface-muted disabled:opacity-50"
                          >
                            {loadingDetailId === p.id ? "Loading…" : "Load JSON"}
                          </button>
                          <Link
                            href={`/problems/${p.slug}`}
                            className="rounded border border-accent/30 px-2 py-1 text-[11px] text-accent hover:bg-accent-soft"
                          >
                            View
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-muted">
            <span>
              Page {catalogPage} of {catalogMeta.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={catalogPage <= 1}
                onClick={() => setCatalogPage((p) => Math.max(1, p - 1))}
                className="rounded border border-border px-2.5 py-1 disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={catalogPage >= catalogMeta.totalPages}
                onClick={() => setCatalogPage((p) => p + 1)}
                className="rounded border border-border px-2.5 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-foreground">Problem content</h2>
            <p className="mt-1 text-sm text-muted">
              Edit the JSON payload. Server-side DTO and domain
              validation remain authoritative.
            </p>
          </div>

          <label
            htmlFor="problem-payload"
            className="mb-2 block text-sm font-medium text-foreground"
          >
            Problem JSON
          </label>

          <textarea
            id="problem-payload"
            value={payloadText}
            onChange={(event) => setPayloadText(event.target.value)}
            spellCheck={false}
            className="min-h-[480px] w-full rounded-xl border border-border bg-surface-muted p-4 font-mono text-sm leading-6 text-foreground outline-none focus:border-accent"
          />

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={createDraft}
              disabled={busy}
              className="rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? "Working…" : "Create draft"}
            </button>

            <button
              type="button"
              onClick={() => setPayloadText(JSON.stringify(initialPayload, null, 2))}
              disabled={busy}
              className="rounded-xl border border-border bg-surface-muted px-4 py-2.5 text-sm font-medium text-foreground hover:border-accent disabled:opacity-50"
            >
              Reset example
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-foreground">Workflow actions</h2>
          <p className="mt-1 text-sm text-muted">
            Actions are authorized by the API. Your account must have
            the relevant permission.
          </p>

          <label
            htmlFor="problem-id"
            className="mb-2 mt-4 block text-sm font-medium text-foreground"
          >
            Problem UUID
          </label>

          <input
            id="problem-id"
            value={problemId}
            onChange={(event) => setProblemId(event.target.value)}
            placeholder="Paste a problem ID"
            className="w-full rounded-xl border border-border bg-surface-muted px-3 py-2.5 text-sm text-foreground outline-none focus:border-accent"
          />

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => workflowAction("submit")}
              disabled={busy}
              className="rounded-xl border border-border bg-surface-muted px-4 py-2.5 text-sm font-medium text-foreground hover:border-accent disabled:opacity-50"
            >
              Submit for review
            </button>
            <div className="mt-4 grid w-full gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium text-foreground">
                Review decision
                <select
                  value={reviewDecision}
                  onChange={(event) =>
                    setReviewDecision(
                      event.target.value as
                        | "APPROVED"
                        | "CHANGES_REQUESTED"
                        | "REJECTED",
                    )
                  }
                  className="mt-2 w-full rounded-xl border border-border bg-surface-muted px-3 py-2.5 text-foreground"
                >
                  <option value="APPROVED">Approve</option>
                  <option value="CHANGES_REQUESTED">Request changes</option>
                  <option value="REJECTED">Reject</option>
                </select>
              </label>

              <label className="text-sm font-medium text-foreground">
                Review note
                <input
                  value={reviewNote}
                  onChange={(event) => setReviewNote(event.target.value)}
                  maxLength={5000}
                  placeholder="Explain the decision"
                  className="mt-2 w-full rounded-xl border border-border bg-surface-muted px-3 py-2.5 text-foreground"
                />
              </label>
            </div>

            <button
              type="button"
              disabled={busy || !problemId.trim()}
              onClick={() =>
                void runAction(
                  () =>
                    requestApi(
                      `/admin/problems/${encodeURIComponent(problemId)}/review`,
                      "POST",
                      { decision: reviewDecision, note: reviewNote },
                    ),
                  "Review saved",
                )
              }
              className="mt-2 rounded-xl border border-accent/40 bg-accent-soft px-4 py-2.5 text-sm font-semibold text-accent hover:opacity-90 disabled:opacity-50"
            >
              Save review
            </button>
            <button
              type="button"
              onClick={() => workflowAction("publish")}
              disabled={busy}
              className="mt-2 rounded-xl bg-success px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              Publish approved version
            </button>

            <button
              type="button"
              onClick={() => workflowAction("archive")}
              disabled={busy}
              className="mt-2 rounded-xl border border-danger/40 bg-danger/10 px-4 py-2.5 text-sm font-medium text-danger hover:opacity-90 disabled:opacity-50"
            >
              Archive
            </button>
          </div>

          {status && (
            <p
              role="status"
              aria-live="polite"
              className="mt-4 rounded-xl border border-border bg-surface-muted p-3 text-sm text-foreground"
            >
              {status}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}