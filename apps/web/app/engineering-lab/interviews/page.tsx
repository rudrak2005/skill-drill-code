"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  createEngineeringInterview,
  listEngineeringChallenges,
  listEngineeringInterviews,
  startEngineeringSession,
  type EngineeringChallengeSummary,
} from "../../../lib/engineering-api";

const FORMATS = [
  { value: "BUG_FIX", label: "Format A: Bug Fix Interview" },
  { value: "FEATURE_DEV", label: "Format B: Feature Development Interview" },
  { value: "CODE_REVIEW", label: "Format C: Code Review Interview" },
  { value: "PRODUCTION_INCIDENT", label: "Format D: Production Incident Interview" },
  { value: "ARCHITECTURE", label: "Format E: Architecture Interview" },
  { value: "LEGACY_CODE", label: "Format F: Legacy Code Interview" },
  { value: "AI_PAIR", label: "Format G: AI Pair Programming Interview" },
];

export default function EngineeringInterviewsPage() {
  const router = useRouter();
  const [interviews, setInterviews] = useState<
    Array<{
      id: string;
      title: string;
      format: string;
      status: string;
      durationMinutes: number;
      score: number | null;
      createdAt: string;
      challenge: { id: string; slug: string; title: string; category: string; difficulty: string };
    }>
  >([]);
  const [challenges, setChallenges] = useState<EngineeringChallengeSummary[]>([]);
  const [title, setTitle] = useState("Backend Debugging & Root Cause Interview");
  const [format, setFormat] = useState("BUG_FIX");
  const [challengeId, setChallengeId] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listEngineeringChallenges({ limit: 30 })
      .then((res) => {
        setChallenges(res.items);
        if (res.items[0]) setChallengeId(res.items[0].id);
      })
      .catch(() => undefined);

    listEngineeringInterviews()
      .then((rows) => setInterviews(rows))
      .catch((err) => setError(err instanceof Error ? err.message : null));
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!challengeId) return;
    setBusy(true);
    setError(null);
    try {
      await createEngineeringInterview({ title, format, challengeId, durationMinutes });
      const session = await startEngineeringSession(challengeId);
      router.push(`/engineering-lab/workspace/${session.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start interview.");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/engineering-lab" className="text-xs font-semibold text-accent hover:underline">
            ← Engineering Lab
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-foreground">
            Project-Based Interview Simulator
          </h1>
          <p className="text-sm text-muted">
            Timed engineering interviews across Bug Fix, Incident Investigation, Code Review, and AI Pair formats.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
          {error}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="grid gap-4 rounded-2xl border border-border bg-surface-solid p-5 sm:grid-cols-2"
      >
        <div>
          <label className="block text-xs font-semibold text-foreground">Interview Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-foreground">Format</label>
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value)}
            className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
          >
            {FORMATS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-foreground">Scenario Challenge</label>
          <select
            value={challengeId}
            onChange={(e) => setChallengeId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
          >
            {challenges.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} ({c.category})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-foreground">Duration (Minutes)</label>
          <input
            type="number"
            min={15}
            max={120}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
          />
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={busy || !challengeId}
            className="rounded-xl bg-accent px-5 py-2 text-xs font-semibold text-accent-foreground disabled:opacity-50"
          >
            {busy ? "Starting Interview..." : "Start Timed Project Interview"}
          </button>
        </div>
      </form>

      <section className="rounded-2xl border border-border bg-surface-solid p-5">
        <h2 className="text-sm font-bold text-foreground">My Interview Sessions</h2>
        {interviews.length === 0 ? (
          <p className="mt-3 text-xs text-muted">No project interviews started yet.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {interviews.map((iv) => (
              <div
                key={iv.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-foreground">{iv.title}</div>
                  <div className="text-muted">
                    {iv.format} · {iv.challenge.title} · {iv.durationMinutes} min
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-md bg-accent-soft px-2 py-0.5 font-semibold text-accent">
                    {iv.status}
                  </span>
                  {iv.score != null && <span className="font-bold">{iv.score}/100</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
