"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatPowersOfTen } from "../../../../lib/format-math";
import {
  getEngineeringChallenge,
  startEngineeringSession,
  type EngineeringChallengeDetail,
} from "../../../../lib/engineering-api";

export default function EngineeringChallengeDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const [challenge, setChallenge] = useState<EngineeringChallengeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.slug) return;
    let cancelled = false;
    setLoading(true);
    getEngineeringChallenge(params.slug)
      .then((res) => {
        if (!cancelled) setChallenge(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load challenge.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [params?.slug]);

  async function handleStartWorkspace() {
    if (!challenge) return;
    setStarting(true);
    setError(null);
    try {
      const session = await startEngineeringSession(challenge.id);
      router.push(`/engineering-lab/workspace/${session.id}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Sign in to launch your Engineering Lab workspace.",
      );
      setStarting(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl p-6 text-sm text-muted">
        Loading engineering challenge...
      </div>
    );
  }

  if (!challenge) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 p-6">
        <div className="rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
          {error ?? "Challenge not found."}
        </div>
        <Link href="/engineering-lab" className="text-sm font-semibold text-accent">
          ← Back to Engineering Lab
        </Link>
      </div>
    );
  }

  const latestVersion = challenge.versions[0];

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div className="flex items-center justify-between gap-2 text-xs text-muted">
        <Link href="/engineering-lab" className="font-semibold text-accent hover:underline">
          ← Engineering Lab
        </Link>
        <span>
          {challenge.category} · {challenge.difficulty} · {challenge.language.toUpperCase()}
        </span>
      </div>

      <section className="rounded-2xl border border-border bg-surface-solid p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-foreground">{challenge.title}</h1>
            <p className="text-sm text-muted">{formatPowersOfTen(challenge.description)}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              {(challenge.skillsTested ?? []).map((skill) => (
                <span
                  key={skill}
                  className="rounded-md border border-border bg-surface-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={starting}
            onClick={handleStartWorkspace}
            className="shrink-0 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground hover:opacity-90 disabled:opacity-50"
          >
            {starting ? "Launching Workspace..." : "Launch Engineering Workspace"}
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
            {error}
          </div>
        )}

        <div className="mt-6 grid gap-4 border-t border-border pt-5 sm:grid-cols-3 text-xs">
          <div>
            <span className="text-muted">Estimated Time</span>
            <p className="mt-0.5 font-semibold text-foreground">{challenge.estimatedMinutes} mins</p>
          </div>
          <div>
            <span className="text-muted">AI Policy</span>
            <p className="mt-0.5 font-semibold text-foreground">{challenge.aiPolicy}</p>
          </div>
          <div>
            <span className="text-muted">Sandbox Limits</span>
            <p className="mt-0.5 font-semibold text-foreground">
              {challenge.timeLimitSeconds}s · {challenge.memoryLimitMb}MB
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-border bg-surface-solid p-5">
          <h2 className="text-sm font-bold text-foreground">Task Instructions</h2>
          <pre className="mt-3 whitespace-pre-wrap font-sans text-xs leading-relaxed text-muted">
            {formatPowersOfTen(challenge.taskInstructions)}
          </pre>
          <h3 className="mt-5 text-xs font-bold uppercase tracking-wider text-muted">
            Setup
          </h3>
          <p className="mt-1.5 text-xs text-foreground">{challenge.setupInstructions}</p>
        </section>

        <section className="rounded-2xl border border-border bg-surface-solid p-5">
          <h2 className="text-sm font-bold text-foreground">Evaluation Criteria</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs text-muted">
            {(challenge.evaluationCriteriaJson ?? []).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>

          <h3 className="mt-5 text-xs font-bold uppercase tracking-wider text-muted">
            Public Test Suite ({latestVersion?.publicTestsJson?.length ?? 0})
          </h3>
          <div className="mt-2 space-y-2">
            {(latestVersion?.publicTestsJson ?? []).map((t) => (
              <div
                key={t.id}
                className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
              >
                <div className="font-semibold text-foreground">{t.name}</div>
                <div className="text-muted">{t.description}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
