"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface PolicyItem {
  id: string;
  scope: "PRACTICE" | "CONTEST" | "ASSESSMENT";
  allowCopy: boolean;
  allowPaste: boolean;
  blockExternalPaste: boolean;
  visibleNotice: string;
}

interface AuditEventItem {
  id: string;
  scope: string;
  eventType: string;
  severity: string;
  detailsJson: Record<string, unknown> | null;
  createdAt: string;
}

interface AntiCheatFlagItem {
  id: string;
  submissionRef: string;
  signalType: string;
  confidenceScore: number;
  status: string;
  evidenceJson: Record<string, unknown>;
  reviewerNotes: string | null;
}

export function IntegrityClient() {
  const [policies, setPolicies] = useState<PolicyItem[]>([]);
  const [activeScope, setActiveScope] = useState<"PRACTICE" | "CONTEST" | "ASSESSMENT">("ASSESSMENT");
  const [sandboxCode, setSandboxCode] = useState(
    "function twoSum(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    if (seen.has(target - nums[i])) return [seen.get(target - nums[i]), i];\n    seen.set(nums[i], i);\n  }\n}",
  );
  const [compareCode, setCompareCode] = useState(
    "function twoSum(arr, target) {\n  const seen = new Map();\n  for (let i = 0; i < arr.length; i++) {\n    if (seen.has(target - arr[i])) return [seen.get(target - arr[i]), i];\n    seen.set(arr[i], i);\n  }\n}",
  );
  const [solveSeconds, setSolveSeconds] = useState("9");
  const [tabSwitches, setTabSwitches] = useState("6");
  const [sharedIpAccounts, setSharedIpAccounts] = useState("2");
  const [events, setEvents] = useState<AuditEventItem[]>([]);
  const [flags, setFlags] = useState<AntiCheatFlagItem[]>([]);
  const [summary, setSummary] = useState({ totalEvents: 0, openFlags: 0, confirmedFlags: 0 });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const initialLoadedRef = useRef(false);

  const loadAll = useCallback(async () => {
    if (!initialLoadedRef.current) setLoading(true);
    try {
      const [polRes, dashRes] = await Promise.all([
        fetch(`${API_BASE_URL}/integrity/policies`, { credentials: "include" }),
        fetch(`${API_BASE_URL}/integrity/dashboard`, { credentials: "include" }),
      ]);
      if (!polRes.ok) {
        throw new Error(`Sign in to access Integrity & Anti-Cheat (${polRes.status})`);
      }
      const polRaw = await polRes.json();
      const polPayload = polRaw?.data ?? polRaw;
      setPolicies(Array.isArray(polPayload?.policies) ? polPayload.policies : []);

      if (dashRes.ok) {
        const dashRaw = await dashRes.json();
        const dashPayload = dashRaw?.data ?? dashRaw;
        setEvents(Array.isArray(dashPayload?.events) ? dashPayload.events : []);
        setFlags(Array.isArray(dashPayload?.flags) ? dashPayload.flags : []);
        if (dashPayload?.summary) setSummary(dashPayload.summary);
      }
      setError(null);
      initialLoadedRef.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load integrity data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const activePolicy =
    policies.find((p) => p.scope === activeScope) ?? policies[0] ?? null;

  const logEvent = async (eventType: string, severity = "MEDIUM") => {
    await fetch(`${API_BASE_URL}/integrity/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        scope: activeScope,
        eventType,
        severity,
        details: { timestamp: new Date().toISOString() },
      }),
    });
    await loadAll();
  };

  const handleTogglePolicy = async (
    field: "allowCopy" | "allowPaste" | "blockExternalPaste",
    nextVal: boolean,
  ) => {
    if (!activePolicy || busy) return;
    setBusy(true);
    try {
      await fetch(`${API_BASE_URL}/integrity/policies/${activePolicy.scope}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ [field]: nextVal }),
      });
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleAnalyzeSignals = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/integrity/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          code: sandboxCode,
          compareCode,
          solveSeconds: Number(solveSeconds) || 0,
          tabSwitches: Number(tabSwitches) || 0,
          pasteEvents: 2,
          sharedIpAccounts: Number(sharedIpAccounts) || 1,
        }),
      });
      if (res.ok) {
        const raw = await res.json();
        const payload = raw?.data ?? raw;
        setNotice(`Detected ${payload?.detectedCount ?? 0} anti-cheat signal(s).`);
        await loadAll();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleReviewFlag = async (
    id: string,
    status: "CONFIRMED" | "DISMISSED",
  ) => {
    if (busy) return;
    setBusy(true);
    try {
      await fetch(`${API_BASE_URL}/integrity/flags/${id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Integrity, Clipboard Controls & Anti-Cheat
          </h1>
          <p className="mt-1 text-sm text-muted">
            Practice/Contest/Assessment clipboard policies, visible notices,
            similarity & timing anomaly detection, and review dashboard.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/assessments"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            Assessments
          </Link>
        </div>
      </header>

      {error && (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm text-foreground">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm text-foreground">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
          Loading integrity policies & review dashboard...
        </div>
      ) : (
        <>
          {/* Day 83: Clipboard Policy Controls & Enforced Sandbox */}
          <section className="rounded-xl border border-border bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
              <h2 className="text-base font-semibold text-foreground">
                Clipboard & Copy-Paste Policies
              </h2>
              <div className="flex gap-1.5">
                {(["PRACTICE", "CONTEST", "ASSESSMENT"] as const).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => setActiveScope(sc)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                      activeScope === sc
                        ? "border-accent bg-accent text-white"
                        : "border-border bg-surface-muted text-muted hover:text-foreground"
                    }`}
                  >
                    {sc}
                  </button>
                ))}
              </div>
            </div>

            {activePolicy && (
              <div className="mt-4 flex flex-col gap-4">
                <div className="rounded-lg border border-border bg-surface-muted px-4 py-2.5 text-xs text-foreground">
                  <span className="font-semibold">Visible Policy Notice:</span>{" "}
                  {activePolicy.visibleNotice}
                </div>

                <div className="flex flex-wrap gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      void handleTogglePolicy("allowCopy", !activePolicy.allowCopy)
                    }
                    className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 font-medium text-foreground"
                  >
                    Allow Copy: {activePolicy.allowCopy ? "ON" : "OFF"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleTogglePolicy("allowPaste", !activePolicy.allowPaste)
                    }
                    className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 font-medium text-foreground"
                  >
                    Allow Paste: {activePolicy.allowPaste ? "ON" : "OFF"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void logEvent("TAB_SWITCH", "MEDIUM")}
                    className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 font-medium text-foreground"
                  >
                    Simulate Tab Switch Event
                  </button>
                </div>

                <textarea
                  rows={6}
                  value={sandboxCode}
                  onChange={(e) => setSandboxCode(e.target.value)}
                  onCopy={(e) => {
                    if (!activePolicy.allowCopy) {
                      e.preventDefault();
                      setNotice(`Blocked COPY under ${activeScope} policy and logged audit event.`);
                      void logEvent("COPY_BLOCKED", "HIGH");
                    }
                  }}
                  onPaste={(e) => {
                    if (!activePolicy.allowPaste) {
                      e.preventDefault();
                      setNotice(`Blocked PASTE under ${activeScope} policy and logged audit event.`);
                      void logEvent("PASTE_BLOCKED", "HIGH");
                    }
                  }}
                  className="w-full rounded-lg border border-border bg-surface-muted p-3 font-mono text-xs text-foreground outline-none focus:border-accent"
                />
              </div>
            )}
          </section>

          {/* Day 84: Anti-Cheat Signal Detector & Review Dashboard */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleAnalyzeSignals}
              className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-5 lg:col-span-5"
            >
              <h2 className="text-base font-semibold text-foreground">
                Anti-Cheat Signal Detector
              </h2>
              <textarea
                rows={4}
                value={compareCode}
                onChange={(e) => setCompareCode(e.target.value)}
                placeholder="Reference code for similarity comparison..."
                className="w-full rounded-lg border border-border bg-surface-muted p-2.5 font-mono text-xs text-foreground"
              />
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <label className="mb-1 block text-muted">Solve (sec)</label>
                  <input
                    type="number"
                    value={solveSeconds}
                    onChange={(e) => setSolveSeconds(e.target.value)}
                    className="w-full rounded border border-border bg-surface-muted px-2 py-1.5 text-foreground tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-muted">Tab Switches</label>
                  <input
                    type="number"
                    value={tabSwitches}
                    onChange={(e) => setTabSwitches(e.target.value)}
                    className="w-full rounded border border-border bg-surface-muted px-2 py-1.5 text-foreground tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-muted">IP Accounts</label>
                  <input
                    type="number"
                    value={sharedIpAccounts}
                    onChange={(e) => setSharedIpAccounts(e.target.value)}
                    className="w-full rounded border border-border bg-surface-muted px-2 py-1.5 text-foreground tabular-nums"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
              >
                Run Anti-Cheat Scan
              </button>
            </form>

            <section className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-foreground">
                  Review Dashboard
                </h2>
                <div className="flex gap-2 text-xs tabular-nums">
                  <span className="rounded border border-border bg-surface-muted px-2 py-0.5">
                    Events: {summary.totalEvents}
                  </span>
                  <span className="rounded border border-border bg-surface-muted px-2 py-0.5">
                    Open Flags: {summary.openFlags}
                  </span>
                  <span className="rounded border border-border bg-surface-muted px-2 py-0.5">
                    Confirmed: {summary.confirmedFlags}
                  </span>
                </div>
              </div>

              <div className="flex max-h-56 flex-col gap-2 overflow-y-auto">
                {flags.length === 0 ? (
                  <p className="text-xs text-muted">
                    No anti-cheat flags yet. Run a scan on the left to test
                    similarity, timing, and multi-account detection.
                  </p>
                ) : (
                  flags.map((f) => (
                    <div
                      key={f.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-muted p-3 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-foreground">
                          {f.signalType} · {f.confidenceScore}% ({f.status})
                        </div>
                        <div className="font-mono text-[11px] text-muted">
                          {JSON.stringify(f.evidenceJson)}
                        </div>
                      </div>
                      {f.status === "OPEN" && (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleReviewFlag(f.id, "CONFIRMED")}
                            className="rounded border border-border bg-surface px-2.5 py-1 text-foreground"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReviewFlag(f.id, "DISMISSED")}
                            className="rounded border border-border bg-surface px-2.5 py-1 text-muted"
                          >
                            Dismiss
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="border-t border-border pt-3">
                <h3 className="text-xs font-semibold text-foreground">
                  Recent Audit Events ({events.length})
                </h3>
                <div className="mt-2 flex max-h-32 flex-col gap-1 overflow-y-auto text-xs">
                  {events.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex justify-between rounded bg-surface-muted px-2.5 py-1"
                    >
                      <span className="text-foreground">
                        [{ev.scope}] {ev.eventType}
                      </span>
                      <span className="text-muted">{ev.severity}</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
