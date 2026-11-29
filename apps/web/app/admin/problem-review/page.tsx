"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

type ReviewEvent = {
  id: string;
  action: string;
  comment: string | null;
  createdAt: string;
  actor?: { id: string };
};

type ReviewVariant = {
  id: string;
  userId: string;
  dnaId: string;
  variantType: string;
  title: string;
  algorithm: string;
  dataStructures: string[];
  inputSpec: string;
  outputSpec: string;
  constraints: string[];
  objective: string;
  simulationModel: string;
  interviewAngle: string;
  difficultyClass: string;
  status: string;
  reviewStatus: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  publishedAt: string | null;
  dna?: { title: string; sourceId?: string; patternId?: string };
  testSuites?: Array<{
    id: string;
    status: string;
    executionStatus: string;
    caseCount: number;
    validationRuns?: Array<{ status: string; passedCases: number; totalCases: number; createdAt: string }>;
  }>;
  similarityAssessments?: Array<{
    id: string;
    status: string;
    noveltyScore: number | null;
    maxSimilarity: number | null;
    comparisonCount: number;
    superficialRewrite: boolean;
    summary: string;
    createdAt: string;
  }>;
  reviewEvents?: ReviewEvent[];
};

type ApiEnvelope<T> = { success?: boolean; data?: T; message?: string; error?: { message?: string } };

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1").replace(/\/+$/, "");

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}/ai${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => ({}))) as ApiEnvelope<T>;
  if (!response.ok || payload.success === false) {
    throw new Error(payload.message || payload.error?.message || `Request failed (${response.status})`);
  }
  return (payload.data ?? payload) as T;
}

function StatusPill({ value }: { value: string }) {
  let color = "border-border bg-surface-muted text-muted";
  if (value === "APPROVED" || value === "PUBLISHED") {
    color = "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400";
  } else if (value === "REJECTED") {
    color = "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400";
  } else if (value === "PENDING_REVIEW") {
    color = "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400";
  }
  return <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide ${color}`}>{value.replace(/_/g, " ")}</span>;
}

export default function ProblemReviewPage() {
  const [queue, setQueue] = useState<ReviewVariant[]>([]);
  const [publishGateProblems, setPublishGateProblems] = useState<
    Array<{
      id: string;
      slug: string;
      title: string;
      difficulty: string;
      status: string;
      reviewStatus: string;
      visibility: string;
      publishedAt: string | null;
      authorEmail: string;
    }>
  >([]);
  const [publishGateCounts, setPublishGateCounts] = useState<{
    published: number;
    inReview: number;
    approved: number;
    draft: number;
  }>({ published: 0, inReview: 0, approved: 0, draft: 0 });
  const [selected, setSelected] = useState<ReviewVariant | null>(null);
  const [variantId, setVariantId] = useState("");
  const [submitComment, setSubmitComment] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedSimilarity = selected?.similarityAssessments?.[0];
  const selectedValidation = selected?.testSuites?.[0]?.validationRuns?.[0];
  const canDecide = selected?.reviewStatus === "PENDING_REVIEW";
  const canPublish = selected?.reviewStatus === "APPROVED";

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [data, gateRes] = await Promise.all([
        apiRequest<{ items: ReviewVariant[] }>("/problem-review/queue"),
        fetch(`${API_BASE}/admin/problem-reviews`, {
          credentials: "include",
          cache: "no-store",
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);
      const gate = gateRes?.data ?? gateRes;
      if (gate && Array.isArray(gate.problems)) {
        setPublishGateProblems(gate.problems);
        setPublishGateCounts({
          published: gate.statusCounts?.PUBLISHED ?? 0,
          inReview: gate.statusCounts?.IN_REVIEW ?? 0,
          approved: gate.reviewStatusCounts?.APPROVED ?? 0,
          draft: gate.statusCounts?.DRAFT ?? 0,
        });
      }
      setQueue(data.items ?? []);
      if (selected?.id) {
        const refreshed = (data.items ?? []).find((item) => item.id === selected.id);
        if (refreshed) setSelected(refreshed);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load the review queue.");
    } finally {
      setLoading(false);
    }
  }, [selected?.id]);

  useEffect(() => { void loadQueue(); }, [loadQueue]);

  const openReview = async (id: string) => {
    setBusy(`open:${id}`);
    setError("");
    try {
      const data = await apiRequest<{ variant: ReviewVariant }>(`/problem-variants/${id}/review`);
      setSelected(data.variant);
      setReviewComment("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load this review.");
    } finally {
      setBusy("");
    }
  };

  const submitForReview = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy("submit"); setError(""); setNotice("");
    try {
      await apiRequest(`/problem-variants/${encodeURIComponent(variantId.trim())}/review/submit`, {
        method: "POST",
        body: JSON.stringify({ comment: submitComment.trim() || undefined }),
      });
      setNotice("Variant submitted for human review.");
      setVariantId(""); setSubmitComment("");
      await loadQueue();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to submit this variant.");
    } finally { setBusy(""); }
  };

  const decide = async (decision: "APPROVE" | "REJECT") => {
    if (!selected) return;
    if (reviewComment.trim().length < 10) {
      setError("Reviewer comment must contain at least 10 characters.");
      return;
    }
    setBusy(decision); setError(""); setNotice("");
    try {
      await apiRequest(`/problem-variants/${selected.id}/review/decision`, {
        method: "POST", body: JSON.stringify({ decision, comment: reviewComment.trim() }),
      });
      setNotice(decision === "APPROVE" ? "Variant approved. Publishing still requires a separate confirmation." : "Variant rejected. The reason has been saved to the review history.");
      await openReview(selected.id);
      await loadQueue();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save the review decision.");
    } finally { setBusy(""); }
  };

  const publish = async () => {
    if (!selected) return;
    const confirmed = window.confirm(`Publish “${selected.title}” as a public generated variant? This is a separate, final action.`);
    if (!confirmed) return;
    setBusy("publish"); setError(""); setNotice("");
    try {
      await apiRequest(`/problem-variants/${selected.id}/publish`, {
        method: "POST", body: JSON.stringify({ confirmation: "PUBLISH" }),
      });
      setNotice("Variant published. It is now available through the public generated-variant endpoint.");
      await openReview(selected.id);
      await loadQueue();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to publish this variant.");
    } finally { setBusy(""); }
  };

  const statusCounts = useMemo(() => ({
    pending: queue.filter((item) => item.reviewStatus === "PENDING_REVIEW").length,
    approved: queue.filter((item) => item.reviewStatus === "APPROVED").length,
  }), [queue]);

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Link href="/admin/problems" className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline">
              ← Admin Panel
            </Link>
            <span className="text-xs text-muted">/ Day 45</span>
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Human Review &amp; Publish Gate</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Review lineage, validation, and similarity evidence, provide decision comments, and perform explicit publication.</p>
        </div>
        <button onClick={() => void loadQueue()} disabled={loading || !!busy} className="inline-flex w-fit rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-surface-muted disabled:opacity-50">Refresh queue</button>
      </header>

      {/* Top Counts */}
      <section className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm"><p className="text-xs uppercase font-medium text-muted">In queue</p><p className="mt-2 text-3xl font-bold tabular-nums">{queue.length}</p></article>
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm"><p className="text-xs uppercase font-medium text-amber-600 dark:text-amber-400">Pending review</p><p className="mt-2 text-3xl font-bold tabular-nums text-amber-600 dark:text-amber-400">{statusCounts.pending}</p></article>
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm"><p className="text-xs uppercase font-medium text-emerald-600 dark:text-emerald-400">Approved · awaiting publish</p><p className="mt-2 text-3xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{statusCounts.approved}</p></article>
      </section>

      {/* Submit Draft */}
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-semibold">Submit your generated draft for review</h2>
        <p className="mt-1 text-sm text-muted">Only the variant owner can submit. A PASSED Day 43 validation and eligible Day 44 similarity assessment are required.</p>
        <form onSubmit={submitForReview} className="mt-4 grid gap-3 lg:grid-cols-[minmax(240px,1fr)_minmax(200px,1fr)_auto]">
          <label className="text-xs font-semibold text-muted">Variant UUID<input value={variantId} onChange={(event) => setVariantId(event.target.value)} required placeholder="Paste Problem Variant ID" className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-accent" /></label>
          <label className="text-xs font-semibold text-muted">Submission note (optional)<input value={submitComment} onChange={(event) => setSubmitComment(event.target.value)} maxLength={2000} placeholder="Context for the reviewer" className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-accent" /></label>
          <div className="flex items-end"><button disabled={busy === "submit" || !variantId.trim()} className="w-full rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50">{busy === "submit" ? "Submitting…" : "Submit for review"}</button></div>
        </form>
      </section>

      {error && <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/5 p-4 text-sm text-red-600 dark:text-red-400">{error}{error.toLowerCase().includes("forbidden") || error.includes("403") ? " Configure reviewer access in the API environment." : ""}</div>}
      {notice && <div role="status" className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm text-emerald-600 dark:text-emerald-400">{notice}</div>}

      <div className="grid gap-6 lg:grid-cols-[minmax(300px,0.85fr)_minmax(0,1.5fr)]">
        {/* Review Queue list */}
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between"><h2 className="font-semibold">Review queue</h2><span className="text-xs text-muted">Newest first</span></div>
          {loading ? <p className="py-10 text-center text-sm text-muted">Loading review queue…</p> : queue.length === 0 ? <div className="py-10 text-center"><p className="text-sm font-medium">No review items available</p><p className="mt-1 text-xs text-muted">Submit an eligible draft or check reviewer access.</p></div> : <div className="mt-3 space-y-2">{queue.map((item) => <button key={item.id} onClick={() => void openReview(item.id)} className={`w-full rounded-xl border p-3 text-left transition ${selected?.id === item.id ? "border-accent bg-accent-soft/30" : "border-border bg-surface hover:bg-surface-muted"}`}><div className="flex items-start justify-between gap-2"><span className="text-sm font-semibold leading-5">{item.title}</span><StatusPill value={item.reviewStatus} /></div><p className="mt-2 text-xs text-muted">{item.variantType} · {item.algorithm} · {item.difficultyClass}</p><p className="mt-1 truncate font-mono text-[10px] text-muted">{item.id}</p></button>)}</div>}
        </section>

        {/* Selected Candidate Detail */}
        <section className="min-w-0 rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-sm">
          {!selected ? <div className="flex min-h-80 items-center justify-center text-center"><div><p className="text-lg font-semibold">Select a variant to review</p><p className="mt-2 text-sm text-muted">Its content, validation, similarity evidence and review history will appear here.</p></div></div> : <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs uppercase tracking-wider text-muted">Review candidate</p><h2 className="mt-1 text-2xl font-bold">{selected.title}</h2><p className="mt-1 text-sm text-muted">Parent DNA: {selected.dna?.title ?? selected.dnaId}</p></div><StatusPill value={selected.reviewStatus} /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-surface-muted/50 p-3"><p className="text-xs text-muted">Latest test validation</p><p className="mt-1 font-semibold">{selectedValidation ? `${selectedValidation.status} · ${selectedValidation.passedCases}/${selectedValidation.totalCases} passed` : "No validation run"}</p></div>
              <div className="rounded-xl border border-border bg-surface-muted/50 p-3"><p className="text-xs text-muted">Latest similarity</p><p className="mt-1 font-semibold">{selectedSimilarity ? `${selectedSimilarity.status} · novelty ${selectedSimilarity.noveltyScore ?? "n/a"}` : "No assessment"}</p></div>
            </div>
            {selectedSimilarity && <div className="rounded-xl border border-border bg-surface-muted/50 p-3"><div className="flex flex-wrap gap-4 text-xs"><span>Max similarity: <b className="text-foreground">{selectedSimilarity.maxSimilarity ?? "n/a"}</b></span><span>Comparisons: <b className="text-foreground">{selectedSimilarity.comparisonCount}</b></span><span>Superficial rewrite: <b className="text-foreground">{selectedSimilarity.superficialRewrite ? "Yes" : "No"}</b></span></div><p className="mt-2 text-sm leading-6 text-muted">{selectedSimilarity.summary}</p></div>}
            <div className="space-y-3"><h3 className="text-sm font-semibold">Problem specification</h3><div className="grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-border p-3"><p className="text-xs font-semibold text-muted">Input</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{selected.inputSpec}</p></div><div className="rounded-xl border border-border p-3"><p className="text-xs font-semibold text-muted">Output</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{selected.outputSpec}</p></div></div><div className="rounded-xl border border-border p-3"><p className="text-xs font-semibold text-muted">Objective</p><p className="mt-2 text-sm leading-6">{selected.objective}</p><p className="mt-3 text-xs font-semibold text-muted">Constraints</p><ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{selected.constraints.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul></div></div>
            <div className="rounded-xl border border-border p-4 bg-surface-muted/30"><h3 className="text-sm font-semibold">Reviewer comment</h3><textarea value={reviewComment} onChange={(event) => setReviewComment(event.target.value)} rows={3} maxLength={2000} placeholder="Explain correctness, originality, clarity, missing edge cases, or reason for rejection…" className="mt-2 w-full resize-y rounded-xl border border-border bg-surface p-3 text-sm text-foreground outline-none focus:border-accent" /><p className="mt-1 text-right text-[11px] text-muted">Minimum 10 characters for a decision</p>
              {canDecide && <div className="mt-3 flex flex-wrap gap-2"><button onClick={() => void decide("APPROVE")} disabled={!!busy} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">{busy === "APPROVE" ? "Saving…" : "Approve"}</button><button onClick={() => void decide("REJECT")} disabled={!!busy} className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/20 disabled:opacity-50">{busy === "REJECT" ? "Saving…" : "Reject"}</button></div>}
              {canPublish && <div className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3"><p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">Reviewer approval saved. Publishing is a separate final action.</p><button onClick={() => void publish()} disabled={!!busy} className="mt-3 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50">{busy === "publish" ? "Publishing…" : "Confirm & publish"}</button></div>}
            </div>
            <div><h3 className="text-sm font-semibold">Review audit history</h3>{(selected.reviewEvents ?? []).length === 0 ? <p className="mt-2 text-xs text-muted">No review events recorded yet.</p> : <ol className="mt-2 space-y-2">{selected.reviewEvents?.map((event) => <li key={event.id} className="rounded-lg border border-border p-3 bg-surface-muted/40"><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-bold text-foreground">{event.action}</span><time className="text-[11px] text-muted">{new Date(event.createdAt).toLocaleString()}</time></div>{event.comment && <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{event.comment}</p>}</li>)}</ol>}</div>
          </div>}
        </section>
      </div>
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">Platform Problems Publish Gate</h2>
            <p className="text-xs text-muted">
              Live status from PostgreSQL: {publishGateCounts.published} Published · {publishGateCounts.inReview} In Review · {publishGateCounts.approved} Approved Gate · {publishGateCounts.draft} Drafts
            </p>
          </div>
          <Link href="/admin/problems" className="text-xs font-semibold text-accent hover:underline">
            Manage All Problems →
          </Link>
        </div>
        <div className="mt-4 max-h-80 overflow-auto rounded-xl border border-border">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 border-b border-border bg-surface-muted text-muted">
              <tr>
                <th className="px-3 py-2">Problem</th>
                <th className="px-3 py-2">Difficulty</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Review Gate</th>
                <th className="px-3 py-2">Visibility</th>
                <th className="px-3 py-2">Published</th>
              </tr>
            </thead>
            <tbody>
              {publishGateProblems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-muted">
                    No problems loaded yet.
                  </td>
                </tr>
              ) : (
                publishGateProblems.map((p) => (
                  <tr key={p.id} className="border-b border-border/60">
                    <td className="px-3 py-2 font-medium">
                      <Link href={`/problems/${p.slug}`} className="text-accent hover:underline">
                        {p.title}
                      </Link>
                    </td>
                    <td className="px-3 py-2">{p.difficulty}</td>
                    <td className="px-3 py-2 font-semibold">{p.status}</td>
                    <td className="px-3 py-2">{p.reviewStatus}</td>
                    <td className="px-3 py-2">{p.visibility}</td>
                    <td className="px-3 py-2 text-muted">
                      {p.publishedAt ? new Date(p.publishedAt).toLocaleDateString() : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="text-center text-xs leading-5 text-muted">Similarity is a review signal, not proof of global originality. Approval does not publish automatically. Publishing requires an authorized reviewer and a separate confirmation.</p>
    </main>
  );
}
