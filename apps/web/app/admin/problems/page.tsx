"use client";

import { useState } from "react";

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
        <header className="space-y-2">
          <p className="text-sm font-medium text-blue-600">
            AlgoArenaAI / Admin
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">
            Problem Editor
          </h1>
          <p className="max-w-2xl text-sm text-gray-600">
            Create a problem draft, validate its structured content,
            and manage the review workflow.
          </p>
        </header>

        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Problem content</h2>
            <p className="mt-1 text-sm text-gray-500">
              Edit the JSON payload. Server-side DTO and domain
              validation remain authoritative.
            </p>
          </div>

          <label
            htmlFor="problem-payload"
            className="mb-2 block text-sm font-medium"
          >
            Problem JSON
          </label>

          <textarea
            id="problem-payload"
            value={payloadText}
            onChange={(event) => setPayloadText(event.target.value)}
            spellCheck={false}
            className="min-h-[480px] w-full rounded-xl border border-gray-300 bg-gray-50 p-4 font-mono text-sm leading-6 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={createDraft}
              disabled={busy}
              className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? "Working…" : "Create draft"}
            </button>

            <button
              type="button"
              onClick={() => setPayloadText(JSON.stringify(initialPayload, null, 2))}
              disabled={busy}
              className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
            >
              Reset example
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold">Workflow actions</h2>
          <p className="mt-1 text-sm text-gray-500">
            Actions are authorized by the API. Your account must have
            the relevant permission.
          </p>

          <label
            htmlFor="problem-id"
            className="mb-2 mt-4 block text-sm font-medium"
          >
            Problem UUID
          </label>

          <input
            id="problem-id"
            value={problemId}
            onChange={(event) => setProblemId(event.target.value)}
            placeholder="Paste a problem ID"
            className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => workflowAction("submit")}
              disabled={busy}
              className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
            >
              Submit for review
            </button>
<div className="mt-4 grid gap-3 sm:grid-cols-2">
  <label className="text-sm font-medium">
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
      className="mt-2 w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5"
    >
      <option value="APPROVED">Approve</option>
      <option value="CHANGES_REQUESTED">Request changes</option>
      <option value="REJECTED">Reject</option>
    </select>
  </label>

  <label className="text-sm font-medium">
    Review note
    <input
      value={reviewNote}
      onChange={(event) => setReviewNote(event.target.value)}
      maxLength={5000}
      placeholder="Explain the decision"
      className="mt-2 w-full rounded-xl border border-gray-300 px-3 py-2.5"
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
  className="mt-4 rounded-xl border border-blue-200 px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
>
  Save review
</button>
            <button
              type="button"
              onClick={() => workflowAction("publish")}
              disabled={busy}
              className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              Publish approved version
            </button>

            <button
              type="button"
              onClick={() => workflowAction("archive")}
              disabled={busy}
              className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              Archive
            </button>
          </div>

          {status && (
            <p
              role="status"
              aria-live="polite"
              className="mt-4 rounded-xl bg-gray-50 p-3 text-sm"
            >
              {status}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}