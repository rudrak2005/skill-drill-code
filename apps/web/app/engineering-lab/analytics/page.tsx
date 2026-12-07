"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getEngineeringAnalyticsOverview } from "../../../lib/engineering-api";

export default function EngineeringAnalyticsPage() {
  const [data, setData] = useState<{
    publishedChallenges: number;
    totalSessions: number;
    completedSessions: number;
    averageScore: number;
    interviewsCount: number;
    systemDesignsCount: number;
    aiAssistsUsed: number;
    categoryStats: Array<{ category: string; attempts: number; averageScore: number }>;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getEngineeringAnalyticsOverview()
      .then((res) => setData(res))
      .catch((err) => setError(err instanceof Error ? err.message : "Sign in to view analytics."));
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div>
        <Link href="/engineering-lab" className="text-xs font-semibold text-accent hover:underline">
          ← Engineering Lab
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-foreground">
          Engineering Skill Profile & Analytics
        </h1>
        <p className="text-sm text-muted">
          Computed strictly from your completed evaluations, interview simulations, and architecture specs.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
          {error}
        </div>
      )}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Completed Sessions", `${data.completedSessions} / ${data.totalSessions}`],
              ["Average Score", `${data.averageScore} / 100`],
              ["Project Interviews", String(data.interviewsCount)],
              ["System Designs", String(data.systemDesignsCount)],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-2xl border border-border bg-surface-solid p-4"
              >
                <div className="text-xs text-muted">{label}</div>
                <div className="mt-1 text-2xl font-bold text-foreground">{value}</div>
              </div>
            ))}
          </div>

          <section className="rounded-2xl border border-border bg-surface-solid p-5">
            <h2 className="text-sm font-bold text-foreground">Category-wise Performance</h2>
            <div className="mt-4 space-y-3">
              {data.categoryStats.map((cat) => (
                <div key={cat.category} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-foreground">{cat.category}</span>
                    <span className="text-muted">
                      {cat.attempts} attempt(s) · Avg {cat.averageScore}/100
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${Math.min(100, cat.averageScore)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
