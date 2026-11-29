"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

interface ReleaseGateItem {
  id: string;
  title: string;
  passed: boolean;
  criteria: string[];
}

interface ProductLoopStage {
  step: number;
  name: string;
  route: string;
  apiModule: string;
}

interface SignOffRecord {
  id: string;
  overallScore: number;
  notes: string | null;
  createdAt: string;
}

interface RouteProbeResult {
  route: string;
  status: number | "error";
  latencyMs: number;
}

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  (process.env.NEXT_PUBLIC_API_URL
    ? `${process.env.NEXT_PUBLIC_API_URL.replace(/\/api\/v1\/?$/, "")}/api/v1`
    : "http://localhost:4000/api/v1")
).replace(/\/+$/, "");

export function ReleaseClient() {
  const initialLoadedRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [releaseVersion, setReleaseVersion] = useState("v1.0.0-day90");
  const [allPassed, setAllPassed] = useState(false);
  const [hardeningScore, setHardeningScore] = useState(0);
  const [gates, setGates] = useState<ReleaseGateItem[]>([]);
  const [stages, setStages] = useState<ProductLoopStage[]>([]);
  const [catalogCounts, setCatalogCounts] = useState({
    usersCount: 0,
    problemsCount: 0,
    submissionsCount: 0,
  });
  const [signOffs, setSignOffs] = useState<SignOffRecord[]>([]);
  const [probeMap, setProbeMap] = useState<Record<string, RouteProbeResult>>(
    {},
  );

  const loadRelease = useCallback(async () => {
    if (!initialLoadedRef.current) setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/hardening/release`, {
        credentials: "include",
      });
      const raw = await res.json();
      if (!res.ok) {
        throw new Error(raw?.message || "Sign in to open the Release Center.");
      }
      const payload = raw?.data ?? raw;
      setReleaseVersion(payload.releaseGates?.releaseVersion || "v1.0.0-day90");
      setAllPassed(Boolean(payload.releaseGates?.allPassed));
      setHardeningScore(Number(payload.hardeningScore ?? 0));
      setGates(
        Array.isArray(payload.releaseGates?.gates)
          ? payload.releaseGates.gates
          : [],
      );
      setStages(
        Array.isArray(payload.productLoopStages)
          ? payload.productLoopStages
          : [],
      );
      if (payload.catalogCounts) setCatalogCounts(payload.catalogCounts);
      setSignOffs(Array.isArray(payload.signOffs) ? payload.signOffs : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load release summary.",
      );
    } finally {
      initialLoadedRef.current = true;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRelease();
  }, [loadRelease]);

  const handleVerifyAllRoutes = async () => {
    setBusy(true);
    setNotice(null);
    const uniqueRoutes = [...new Set(stages.map((s) => s.route))];
    const nextMap: Record<string, RouteProbeResult> = {};

    for (const route of uniqueRoutes) {
      const start = performance.now();
      try {
        const res = await fetch(route, { credentials: "include" });
        nextMap[route] = {
          route,
          status: res.status,
          latencyMs: Math.round(performance.now() - start),
        };
      } catch {
        nextMap[route] = {
          route,
          status: "error",
          latencyMs: Math.round(performance.now() - start),
        };
      }
    }
    setProbeMap(nextMap);
    const okCount = Object.values(nextMap).filter((r) => r.status === 200).length;
    setNotice(
      `E2E Route Verification complete: ${okCount}/${uniqueRoutes.length} unique product-loop routes returned HTTP 200.`,
    );
    setBusy(false);
  };

  const handleSignOff = async () => {
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/hardening/release/signoff`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes: "Day 90 v1.0.0 Final Integration + Release Approved",
        }),
      });
      const raw = await res.json();
      if (!res.ok) {
        throw new Error(raw?.message || "Release sign-off failed.");
      }
      setNotice("v1.0.0 Release Sign-Off recorded in PostgreSQL.");
      await loadRelease();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to sign off release.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Day 90 • Final Integration + Release ({releaseVersion})
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            End-to-End Product Loop &amp; Release Gates
          </h1>
          <p className="mt-1 text-sm text-muted">
            Full 30-stage integration loop from Landing to Recruiter Workflow with Frontend, Backend, Database, and Production gates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy || stages.length === 0}
            onClick={handleVerifyAllRoutes}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground transition hover:bg-surface-muted disabled:opacity-50"
          >
            Verify All E2E Routes
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleSignOff}
            className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            {busy ? "Signing Off..." : "Sign Off v1.0.0 Release"}
          </button>
        </div>
      </header>

      {loading && (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
          Validating release gates and 30-stage product loop...
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm text-success">
          {notice}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">Release Gate Status</p>
          <p
            className={`mt-1 text-xl font-bold ${
              allPassed ? "text-success" : "text-warning"
            }`}
          >
            {allPassed ? "ALL GATES PASSED" : "REVIEW REQUIRED"}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">Hardening Score</p>
          <p className="mt-1 text-xl font-bold text-foreground">
            {hardeningScore}%
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">Product Loop Stages</p>
          <p className="mt-1 text-xl font-bold text-foreground">
            {stages.length} / 30
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">Live DB Records</p>
          <p className="mt-1 text-sm font-semibold text-foreground">
            {catalogCounts.usersCount} Users • {catalogCounts.problemsCount} Problems •{" "}
            {catalogCounts.submissionsCount} Submissions
          </p>
        </div>
      </div>

      <section className="grid gap-4 md:grid-cols-2">
        {gates.map((gate) => (
          <div
            key={gate.id}
            className="rounded-xl border border-border bg-surface p-5"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-base font-semibold text-foreground">
                {gate.title}
              </h2>
              <span
                className={`rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-semibold uppercase ${
                  gate.passed ? "text-success" : "text-warning"
                }`}
              >
                {gate.passed ? "Passed" : "Pending"}
              </span>
            </div>
            <ul className="mt-3 space-y-1.5 text-xs text-muted">
              {gate.criteria.map((line) => (
                <li key={line}>• {line}</li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="border-b border-border pb-3">
          <h2 className="text-base font-semibold text-foreground">
            30-Stage End-to-End Product Loop
          </h2>
        </div>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {stages.map((stage) => {
            const probe = probeMap[stage.route];
            return (
              <Link
                key={stage.step}
                href={stage.route}
                className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3.5 py-2.5 text-xs transition hover:border-accent"
              >
                <div>
                  <span className="font-semibold text-accent">
                    #{stage.step}
                  </span>{" "}
                  <span className="font-medium text-foreground">
                    {stage.name}
                  </span>
                  <p className="font-mono text-[11px] text-muted">
                    {stage.route} • {stage.apiModule}
                  </p>
                </div>
                {probe && (
                  <span
                    className={`font-semibold ${
                      probe.status === 200 ? "text-success" : "text-danger"
                    }`}
                  >
                    {probe.status}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="border-b border-border pb-3">
          <h2 className="text-base font-semibold text-foreground">
            Release Sign-Off History ({signOffs.length})
          </h2>
        </div>
        <div className="mt-4 space-y-2">
          {signOffs.length === 0 ? (
            <p className="text-sm text-muted">No sign-off records yet.</p>
          ) : (
            signOffs.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-lg border border-border bg-surface-muted p-3 text-xs"
              >
                <div>
                  <p className="font-medium text-foreground">
                    {item.notes || "Release Sign-Off"}
                  </p>
                  <p className="text-muted">
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
                <span className="font-bold text-success">
                  {item.overallScore}%
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
