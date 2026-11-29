"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface PlanSpec {
  planKey: string;
  name: string;
  priceCents: number;
  interval: string;
  isOrgPlan: boolean;
  entitlements: string[];
  usageLimits: {
    aiInterviewsPerMonth: number;
    workspaces: number;
    collaboratorsPerRoom: number;
  };
}

interface SubscriptionState {
  planKey: string;
  status: string;
  entitlementsJson: string[];
  usageLimitsJson: Record<string, number>;
  usageCountersJson: Record<string, number>;
  featureFlagsJson: Record<string, boolean>;
}

interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  amountCents: number;
  currency: string;
  status: string;
  refundedAmountCents: number;
  createdAt: string;
}

interface AuditItem {
  id: string;
  action: string;
  detailsJson: Record<string, unknown> | null;
  createdAt: string;
}

export function BillingClient() {
  const [plans, setPlans] = useState<PlanSpec[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionState | null>(null);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const initialLoadedRef = useRef(false);

  const loadState = useCallback(async () => {
    if (!initialLoadedRef.current) setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/billing/state`, {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(`Sign in to manage SaaS plans & billing (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      setPlans(Array.isArray(payload?.plans) ? payload.plans : []);
      setSubscription(payload?.subscription ?? null);
      setInvoices(Array.isArray(payload?.invoices) ? payload.invoices : []);
      setAuditLogs(Array.isArray(payload?.auditLogs) ? payload.auditLogs : []);
      setError(null);
      initialLoadedRef.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load billing.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const handleSubscribe = async (planKey: string) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const idempotencyKey = `checkout-${planKey}-${Date.now()}`;
      const res = await fetch(`${API_BASE_URL}/billing/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ planKey, idempotencyKey }),
      });
      if (res.ok) {
        setNotice(`Switched plan to ${planKey} and generated invoice.`);
        await loadState();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleFlag = async (flagKey: string, nextVal: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE_URL}/billing/feature-flags`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ flags: { [flagKey]: nextVal } }),
      });
      if (res.ok) await loadState();
    } finally {
      setBusy(false);
    }
  };

  const handleRefund = async (invoiceId: string) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/billing/invoices/${invoiceId}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ reason: "Requested from Billing Dashboard" }),
      });
      if (res.ok) {
        setNotice("Invoice refunded and recorded in billing audit.");
        await loadState();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            SaaS Plans & Billing
          </h1>
          <p className="mt-1 text-sm text-muted">
            Plans, entitlements, usage limits, feature flags, idempotent
            invoices, refunds, and billing audit logs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/recruiter"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            Recruiter Portal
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
          Loading subscription & billing state...
        </div>
      ) : (
        <>
          {/* Plans Grid (Day 81) */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {plans.map((p) => {
              const isCurrent = subscription?.planKey === p.planKey;
              return (
                <div
                  key={p.planKey}
                  className={`flex flex-col justify-between rounded-xl border p-4 ${
                    isCurrent
                      ? "border-accent bg-surface-muted"
                      : "border-border bg-surface"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-muted">
                      <span>{p.isOrgPlan ? "Organization Plan" : "Individual"}</span>
                      {isCurrent && (
                        <span className="font-semibold text-accent">Active</span>
                      )}
                    </div>
                    <h2 className="mt-1 text-base font-semibold text-foreground">
                      {p.name}
                    </h2>
                    <div className="mt-1 text-2xl font-semibold text-foreground tabular-nums">
                      ${(p.priceCents / 100).toFixed(0)}
                      <span className="text-xs font-normal text-muted">
                        /{p.interval}
                      </span>
                    </div>
                    <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-muted">
                      <li>{p.usageLimits.aiInterviewsPerMonth} AI interviews/mo</li>
                      <li>{p.usageLimits.workspaces} Workspaces</li>
                      <li>{p.usageLimits.collaboratorsPerRoom} Peers/room</li>
                      {p.entitlements.slice(0, 2).map((e) => (
                        <li key={e}>{e.replace(/_/g, " ")}</li>
                      ))}
                    </ul>
                  </div>
                  <button
                    type="button"
                    disabled={busy || isCurrent}
                    onClick={() => void handleSubscribe(p.planKey)}
                    className="mt-4 w-full rounded-lg bg-accent px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
                  >
                    {isCurrent ? "Current Plan" : `Switch to ${p.planKey}`}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Entitlements & Feature Flags (Day 81) */}
          {subscription && (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <section className="rounded-xl border border-border bg-surface p-5">
                <h2 className="text-base font-semibold text-foreground">
                  Subscription Status & Entitlements
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Plan: {subscription.planKey} · Status: {subscription.status}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(subscription.entitlementsJson ?? []).map((e) => (
                    <span
                      key={e}
                      className="rounded border border-border bg-surface-muted px-2.5 py-1 text-xs text-foreground"
                    >
                      {e}
                    </span>
                  ))}
                </div>
              </section>

              <section className="rounded-xl border border-border bg-surface p-5">
                <h2 className="text-base font-semibold text-foreground">
                  Feature Flags
                </h2>
                <div className="mt-3 flex flex-col gap-2">
                  {Object.entries(subscription.featureFlagsJson ?? {}).map(
                    ([k, v]) => (
                      <div
                        key={k}
                        className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs"
                      >
                        <span className="font-mono text-foreground">{k}</span>
                        <button
                          type="button"
                          onClick={() => void handleToggleFlag(k, !v)}
                          className={`rounded border px-2.5 py-1 font-medium ${
                            v
                              ? "border-accent bg-accent text-white"
                              : "border-border bg-surface text-muted"
                          }`}
                        >
                          {v ? "Enabled" : "Disabled"}
                        </button>
                      </div>
                    ),
                  )}
                </div>
              </section>
            </div>
          )}

          {/* Invoices & Billing Audit (Day 82) */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="text-base font-semibold text-foreground">
                Invoices & Refunds
              </h2>
              <div className="mt-3 flex flex-col gap-2">
                {invoices.length === 0 ? (
                  <span className="text-xs text-muted">
                    No invoices yet. Upgrade or switch plans above to generate an
                    invoice.
                  </span>
                ) : (
                  invoices.map((inv) => (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="font-mono font-medium text-foreground">
                          {inv.invoiceNumber} · ${(inv.amountCents / 100).toFixed(2)}
                        </div>
                        <div className="text-[11px] text-muted">
                          Status: {inv.status}
                        </div>
                      </div>
                      {inv.status === "PAID" && inv.amountCents > 0 && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRefund(inv.id)}
                          className="rounded border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground"
                        >
                          Refund
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="text-base font-semibold text-foreground">
                Billing Audit Trail
              </h2>
              <div className="mt-3 flex max-h-56 flex-col gap-2 overflow-y-auto">
                {auditLogs.length === 0 ? (
                  <span className="text-xs text-muted">
                    No billing events recorded yet.
                  </span>
                ) : (
                  auditLogs.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs"
                    >
                      <div className="font-medium text-foreground">{a.action}</div>
                      <div className="font-mono text-[11px] text-muted">
                        {JSON.stringify(a.detailsJson ?? {})}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
