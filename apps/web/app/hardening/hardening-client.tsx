"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface HardeningCheckItem {
  id: string;
  name: string;
  domain: "security" | "data" | "performance" | "observability";
  status: "pass" | "warn";
  detail: string;
  recommendation: string;
}

interface HardeningMetrics {
  dbConnected: boolean;
  dbLatencyMs: number;
  migrationsCount: number;
  memoryRssMb: number;
  uptimeSec: number;
  nodeVersion: string;
}

interface HardeningAuditRecord {
  id: string;
  overallScore: number;
  passedChecks: number;
  totalChecks: number;
  notes: string | null;
  createdAt: string;
}

interface SmokeRouteResult {
  path: string;
  status: number | "error";
  latencyMs: number;
}

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  (process.env.NEXT_PUBLIC_API_URL
    ? `${process.env.NEXT_PUBLIC_API_URL.replace(/\/api\/v1\/?$/, "")}/api/v1`
    : "http://localhost:4000/api/v1")
).replace(/\/+$/, "");

const SMOKE_ROUTES = [
  "/",
  "/problems",
  "/proctoring",
  "/notifications",
  "/accessibility",
  "/mobile",
  "/hardening",
];

export function HardeningClient() {
  const initialLoadedRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [metrics, setMetrics] = useState<HardeningMetrics | null>(null);
  const [overallScore, setOverallScore] = useState(0);
  const [passedChecks, setPassedChecks] = useState(0);
  const [totalChecks, setTotalChecks] = useState(0);
  const [checks, setChecks] = useState<HardeningCheckItem[]>([]);
  const [audits, setAudits] = useState<HardeningAuditRecord[]>([]);
  const [smokeResults, setSmokeResults] = useState<SmokeRouteResult[]>([]);

  const loadOverview = useCallback(async () => {
    if (!initialLoadedRef.current) setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/hardening/overview`, {
        credentials: "include",
      });
      const raw = await res.json();
      if (!res.ok) {
        throw new Error(raw?.message || "Sign in to view Production Hardening.");
      }
      const payload = raw?.data ?? raw;
      setMetrics(payload.metrics ?? null);
      setOverallScore(Number(payload.evaluation?.overallScore ?? 0));
      setPassedChecks(Number(payload.evaluation?.passedChecks ?? 0));
      setTotalChecks(Number(payload.evaluation?.totalChecks ?? 0));
      setChecks(
        Array.isArray(payload.evaluation?.checks) ? payload.evaluation.checks : [],
      );
      setAudits(Array.isArray(payload.audits) ? payload.audits : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load production hardening overview.",
      );
    } finally {
      initialLoadedRef.current = true;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleRunAudit = async () => {
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/hardening/audit`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes: "Manual Day 89 production readiness audit",
        }),
      });
      const raw = await res.json();
      if (!res.ok) {
        throw new Error(raw?.message || "Hardening audit failed.");
      }
      setNotice("Production hardening audit saved to database.");
      await loadOverview();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to run hardening audit.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreTest = async () => {
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/hardening/restore-test`, {
        method: "POST",
        credentials: "include",
      });
      const raw = await res.json();
      if (!res.ok) {
        throw new Error(raw?.message || "Restore test failed.");
      }
      const payload = raw?.data ?? raw;
      setNotice(
        payload.verified
          ? `Transactional DB write/read/rollback restore probe PASSED in ${payload.latencyMs} ms.`
          : "Transactional DB restore probe failed.",
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to run restore test.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRunUiSmoke = async () => {
    setBusy(true);
    const results: SmokeRouteResult[] = [];
    for (const route of SMOKE_ROUTES) {
      const start = performance.now();
      try {
        const res = await fetch(route, { credentials: "include" });
        results.push({
          path: route,
          status: res.status,
          latencyMs: Math.round(performance.now() - start),
        });
      } catch {
        results.push({
          path: route,
          status: "error",
          latencyMs: Math.round(performance.now() - start),
        });
      }
    }
    setSmokeResults(results);
    setBusy(false);
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Day 89 • Production Hardening
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            Security, Reliability, Observability &amp; Smoke Console
          </h1>
          <p className="mt-1 text-sm text-muted">
            Auth, RBAC, validation, rate limits, secret hygiene, sandbox, backups/restore, query profiling, AI cost, logs/metrics, and runner health.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleRestoreTest}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground transition hover:bg-surface-muted disabled:opacity-50"
          >
            Run DB Restore Test
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleRunUiSmoke}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground transition hover:bg-surface-muted disabled:opacity-50"
          >
            Run Production UI Smoke
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleRunAudit}
            className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            {busy ? "Running..." : "Save Hardening Audit"}
          </button>
        </div>
      </header>

      {loading && (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
          Profiling database, runtime health, and security posture...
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
          <p className="text-xs text-muted">Readiness Score</p>
          <p className="mt-1 text-2xl font-bold text-success">
            {overallScore}% ({passedChecks}/{totalChecks})
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">DB Query Latency</p>
          <p className="mt-1 text-2xl font-bold text-foreground">
            {metrics ? `${metrics.dbLatencyMs} ms` : "--"}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">Migrations Applied</p>
          <p className="mt-1 text-2xl font-bold text-foreground">
            {metrics ? metrics.migrationsCount : "--"}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">API Memory / Uptime</p>
          <p className="mt-1 text-lg font-bold text-foreground">
            {metrics ? `${metrics.memoryRssMb} MB • ${metrics.uptimeSec}s` : "--"}
          </p>
        </div>
      </div>

      {smokeResults.length > 0 && (
        <section className="rounded-xl border border-border bg-surface p-5">
          <div className="border-b border-border pb-3">
            <h2 className="text-base font-semibold text-foreground">
              Production UI Smoke Results
            </h2>
          </div>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {smokeResults.map((item) => (
              <div
                key={item.path}
                className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs"
              >
                <span className="font-mono text-foreground">{item.path}</span>
                <span
                  className={`font-semibold ${
                    item.status === 200 ? "text-success" : "text-danger"
                  }`}
                >
                  {item.status} ({item.latencyMs}ms)
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="border-b border-border pb-3">
          <h2 className="text-base font-semibold text-foreground">
            17-Point Production Hardening Matrix
          </h2>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {checks.map((item) => (
            <div
              key={item.id}
              className="rounded-lg border border-border bg-surface-muted p-3.5 text-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">{item.name}</span>
                <span
                  className={`rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                    item.status === "pass" ? "text-success" : "text-warning"
                  }`}
                >
                  {item.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted">{item.detail}</p>
              <p className="mt-1 text-[11px] text-accent">{item.recommendation}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="border-b border-border pb-3">
          <h2 className="text-base font-semibold text-foreground">
            Audit History ({audits.length})
          </h2>
        </div>
        <div className="mt-4 space-y-2.5">
          {audits.length === 0 ? (
            <p className="text-sm text-muted">
              No hardening audits saved yet. Click &quot;Save Hardening Audit&quot; above.
            </p>
          ) : (
            audits.map((audit) => (
              <div
                key={audit.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-muted p-3 text-sm"
              >
                <div>
                  <p className="font-medium text-foreground">
                    {audit.notes || "Production Hardening Audit"}
                  </p>
                  <p className="text-xs text-muted">
                    {new Date(audit.createdAt).toLocaleString()} •{" "}
                    {audit.passedChecks}/{audit.totalChecks} checks passed
                  </p>
                </div>
                <span className="rounded-full border border-border bg-surface px-3 py-0.5 text-xs font-bold text-success">
                  {audit.overallScore}%
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
