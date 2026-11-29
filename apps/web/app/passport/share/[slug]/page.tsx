"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

export default function PublicPassportSharePage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug ?? "";
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    setLoading(true);
    fetch(`${API_BASE_URL}/public/passport/${encodeURIComponent(slug)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error("This Skill Passport is private or does not exist.");
        }
        const raw = await res.json();
        if (!cancelled) setData(raw?.data ?? raw);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Unable to load passport.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl py-10 space-y-4">
        <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface" />
        <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface" />
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="mx-auto max-w-4xl py-10 space-y-4">
        <div className="rounded-2xl border border-border bg-surface p-6">
          <h1 className="text-xl font-bold text-foreground">Skill Passport unavailable</h1>
          <p className="mt-2 text-sm text-muted">{error}</p>
          <Link href="/passport" className="mt-4 inline-flex text-sm font-medium text-accent hover:underline">
            ← Back to Skill Passport
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 py-4">
      <header className="rounded-2xl border border-border bg-surface p-6 shadow-sm flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            ✓ Verified Public Passport · {data.verificationCode}
          </span>
          <h1 className="mt-2 text-2xl font-bold text-foreground">
            {data.identity?.username} — {data.identity?.headline}
          </h1>
          {data.identity?.summaryBio && (
            <p className="mt-1 text-sm text-muted">{data.identity.summaryBio}</p>
          )}
        </div>
        <div className="text-left sm:text-right">
          <p className="text-xs text-muted">Passport index</p>
          <p className="text-3xl font-bold tabular-nums text-foreground">{data.overallScore} / 100</p>
        </div>
      </header>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">DSA solved</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
            {data.pillars?.dsa?.solvedCount ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">SQL & DBMS</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
            {(data.pillars?.sqlDbms?.sqlChallengesSolved ?? 0) +
              (data.pillars?.sqlDbms?.dbmsScenariosMastered ?? 0)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">Assessments completed</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
            {data.pillars?.assessments?.completedCount ?? 0}
          </p>
        </div>
      </section>

      {Array.isArray(data.certificates) && data.certificates.length > 0 && (
        <section className="rounded-2xl border border-border bg-surface p-6 space-y-3">
          <h2 className="text-base font-semibold text-foreground">Certificates</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {data.certificates.map((c: any) => (
              <div key={c.id} className="rounded-xl border border-border bg-background/40 p-3">
                <p className="text-xs font-semibold text-foreground">{c.title}</p>
                <p className="text-[11px] text-muted">
                  {c.issuer} · {c.credentialId} · {c.issuedAt}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
