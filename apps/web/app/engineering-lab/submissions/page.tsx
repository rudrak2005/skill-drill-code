"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { listMyEngineeringSessions, type EngineeringChallengeSummary, type EngineeringSessionDetail } from "../../../lib/engineering-api";

export default function EngineeringSubmissionsPage() {
  const [rows, setRows] = useState<
    Array<{
      id: string;
      status: string;
      updatedAt: string;
      submittedAt: string | null;
      challenge: EngineeringChallengeSummary;
      evaluation: EngineeringSessionDetail["evaluation"];
    }>
  >([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listMyEngineeringSessions()
      .then((res) => setRows(res))
      .catch((err) => setError(err instanceof Error ? err.message : "Sign in to view submissions."));
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div>
        <Link href="/engineering-lab" className="text-xs font-semibold text-accent hover:underline">
          ← Engineering Lab
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-foreground">My Engineering Submissions</h1>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
          {error}
        </div>
      )}

      <div className="space-y-3">
        {rows.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface-solid p-6 text-xs text-muted">
            No Engineering Lab sessions yet. Launch a challenge to get started.
          </div>
        ) : (
          rows.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface-solid p-4 text-xs"
            >
              <div>
                <Link
                  href={`/engineering-lab/workspace/${r.id}`}
                  className="text-sm font-bold text-foreground hover:text-accent"
                >
                  {r.challenge.title}
                </Link>
                <div className="mt-1 text-muted">
                  {r.challenge.category} · {r.challenge.difficulty} · Status: {r.status}
                </div>
                {r.evaluation && (
                  <p className="mt-1 text-foreground">{r.evaluation.feedbackSummary}</p>
                )}
              </div>
              <div className="flex items-center gap-3">
                {r.evaluation && (
                  <span className="rounded-lg bg-accent-soft px-3 py-1 font-bold text-accent">
                    {r.evaluation.totalScore}/100
                  </span>
                )}
                <Link
                  href={`/engineering-lab/workspace/${r.id}`}
                  className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 font-semibold text-foreground"
                >
                  Open Workspace
                </Link>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
