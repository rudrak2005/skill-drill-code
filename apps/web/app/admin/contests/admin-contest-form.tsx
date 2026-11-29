"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1").replace(/\/+$/, "");
function messageOf(payload: unknown, fallback: string) {
  if (typeof payload !== "object" || payload === null || !("message" in payload)) return fallback;
  const message = (payload as { message?: unknown }).message;
  return Array.isArray(message) ? message.join("; ") : typeof message === "string" ? message : fallback;
}

export function AdminContestForm() {
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [problemSlugs, setProblemSlugs] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function createContest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setSuccess("");
    try {
      const response = await fetch(`${API_BASE_URL}/contests`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ title, slug, description, startsAt: new Date(startsAt).toISOString(), endsAt: new Date(endsAt).toISOString(), problemSlugs: problemSlugs.split(/\r?\n/).map((value) => value.trim()).filter(Boolean) }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(messageOf(payload, `Could not create contest (${response.status}).`));
      setSuccess(`Contest '${slug}' created and published. It will accept submissions during the scheduled window.`);
      setTitle(""); setSlug(""); setDescription(""); setProblemSlugs("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to create contest."); }
    finally { setBusy(false); }
  }

  return <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
    <Link href="/contests" className="text-sm font-medium text-muted hover:text-accent">← All contests</Link>
    <header><p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Contest administration</p><h1 className="mt-2 text-3xl font-bold">Create a contest</h1><p className="mt-2 text-sm leading-6 text-muted">Requires the <code>contest.create</code> permission. Only published public problem slugs can be assigned. Each problem is worth 100 points by default.</p></header>
    <form onSubmit={createContest} className="space-y-5 rounded-2xl border border-border bg-surface p-5 sm:p-7">
      <div className="grid gap-4 sm:grid-cols-2"><label className="space-y-2 text-sm font-medium">Contest title<input value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={160} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 font-normal" placeholder="Weekly Algorithm Contest" /></label><label className="space-y-2 text-sm font-medium">Slug<input value={slug} onChange={(event) => setSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-"))} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={160} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 font-normal" placeholder="weekly-algorithm-contest" /></label></div>
      <label className="block space-y-2 text-sm font-medium">Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} rows={3} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 font-normal" placeholder="Rules and contest details" /></label>
      <div className="grid gap-4 sm:grid-cols-2"><label className="space-y-2 text-sm font-medium">Starts at<input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} required className="w-full rounded-xl border border-border bg-background px-3 py-2.5 font-normal" /></label><label className="space-y-2 text-sm font-medium">Ends at<input type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} required min={startsAt || undefined} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 font-normal" /></label></div>
      <label className="block space-y-2 text-sm font-medium">Problem slugs — one per line<textarea value={problemSlugs} onChange={(event) => setProblemSlugs(event.target.value)} required rows={6} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 font-mono text-sm font-normal" placeholder={"sum-two-values\nvalid-parentheses"} /><span className="block text-xs font-normal text-muted">Add 1–20 unique slugs from the public problem library. The contest stores the current published version for each problem.</span></label>
      {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-600">{error}</p>}{success && <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm text-emerald-700 dark:text-emerald-300">{success}</p>}
      <button type="submit" disabled={busy} className="rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Creating…" : "Create and publish contest"}</button>
    </form>
  </main>;
}
