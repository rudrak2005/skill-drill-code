"use client";

import { useCallback, useEffect, useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface PipelineCandidate {
  id: string;
  candidateEmail: string;
  candidateName: string;
  stage: string;
  score: number | null;
  shortlisted: boolean;
  inviteToken: string;
  notes: string | null;
}

interface AuditLogEntry {
  id: string;
  actorEmail: string;
  action: string;
  target: string;
  createdAt: string;
}

interface OrgAnalytics {
  totalInvited: number;
  completedCount: number;
  shortlistedCount: number;
  interviewCount: number;
  avgScore: number;
  shortlistRatePercent: number;
}

export function RecruiterWorkflowPanel() {
  const [pipeline, setPipeline] = useState<PipelineCandidate[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [analytics, setAnalytics] = useState<OrgAnalytics>({
    totalInvited: 0,
    completedCount: 0,
    shortlistedCount: 0,
    interviewCount: 0,
    avgScore: 0,
    shortlistRatePercent: 0,
  });
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadWorkflow = useCallback(async () => {
    const res = await fetch(`${API_BASE_URL}/recruiter/workflow`, {
      credentials: "include",
    });
    if (!res.ok) return;
    const raw = await res.json();
    const payload = raw?.data ?? raw;
    setPipeline(Array.isArray(payload?.pipeline) ? payload.pipeline : []);
    setAuditLogs(Array.isArray(payload?.auditLogs) ? payload.auditLogs : []);
    if (payload?.analytics) setAnalytics(payload.analytics);
  }, []);

  useEffect(() => {
    void loadWorkflow();
  }, [loadWorkflow]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/recruiter/invites`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          candidateEmail: inviteEmail.trim(),
          candidateName: inviteName.trim(),
        }),
      });
      if (res.ok) {
        const raw = await res.json();
        const payload = raw?.data ?? raw;
        setInviteEmail("");
        setInviteName("");
        setNotice(`Invited candidate (Token: ${payload?.candidate?.inviteToken}).`);
        await loadWorkflow();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleStageChange = async (
    id: string,
    updates: { stage?: string; score?: number; shortlisted?: boolean },
  ) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE_URL}/recruiter/pipeline/${id}/stage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(updates),
      });
      if (res.ok) await loadWorkflow();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex flex-col gap-5 rounded-xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Hiring Workflow, Pipeline & Organization Analytics
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Send assessment invites, shortlist candidates, manage interview
            stages, and inspect the audit trail.
          </p>
        </div>
        {notice && <span className="text-xs text-foreground">{notice}</span>}
      </div>

      {/* Org Analytics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Invited", val: analytics.totalInvited },
          { label: "Completed", val: analytics.completedCount },
          { label: "Shortlisted", val: analytics.shortlistedCount },
          { label: "Interviews", val: analytics.interviewCount },
          { label: "Avg Score", val: `${analytics.avgScore}/100` },
          { label: "Shortlist Rate", val: `${analytics.shortlistRatePercent}%` },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-lg border border-border bg-surface-muted p-3 text-xs"
          >
            <div className="text-muted">{stat.label}</div>
            <div className="mt-1 text-lg font-semibold text-foreground tabular-nums">
              {stat.val}
            </div>
          </div>
        ))}
      </div>

      {/* Invite Candidate */}
      <form onSubmit={handleInvite} className="flex flex-wrap gap-2">
        <input
          type="email"
          value={inviteEmail}
          onChange={(e) => setInviteEmail(e.target.value)}
          placeholder="candidate@example.com"
          className="min-w-[200px] flex-1 rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground"
        />
        <input
          type="text"
          value={inviteName}
          onChange={(e) => setInviteName(e.target.value)}
          placeholder="Candidate Name"
          className="w-44 rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground"
        />
        <button
          type="submit"
          disabled={busy || !inviteEmail.trim()}
          className="rounded-lg bg-accent px-4 py-1.5 text-xs font-medium text-white disabled:opacity-50"
        >
          Send Invite
        </button>
      </form>

      {/* Pipeline + Audit Trail */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-2 lg:col-span-7">
          <h3 className="text-xs font-semibold text-foreground">
            Candidate Pipeline ({pipeline.length})
          </h3>
          {pipeline.length === 0 ? (
            <p className="text-xs text-muted">
              No candidates invited yet. Send an invite above to begin tracking.
            </p>
          ) : (
            pipeline.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-muted p-3 text-xs"
              >
                <div>
                  <div className="font-medium text-foreground">
                    {p.candidateName} ({p.candidateEmail})
                  </div>
                  <div className="font-mono text-[11px] text-muted">
                    Token: {p.inviteToken} · Score: {p.score ?? "Pending"}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void handleStageChange(p.id, { shortlisted: !p.shortlisted })
                    }
                    className={`rounded border px-2 py-1 text-xs ${
                      p.shortlisted
                        ? "border-accent bg-accent text-white"
                        : "border-border bg-surface text-foreground"
                    }`}
                  >
                    {p.shortlisted ? "Shortlisted" : "Shortlist"}
                  </button>
                  <select
                    value={p.stage}
                    onChange={(e) =>
                      void handleStageChange(p.id, { stage: e.target.value })
                    }
                    className="rounded border border-border bg-surface px-2 py-1 text-xs text-foreground"
                  >
                    <option value="INVITED">Invited</option>
                    <option value="ASSESSMENT_COMPLETED">Completed</option>
                    <option value="SHORTLISTED">Shortlisted</option>
                    <option value="INTERVIEW_SCHEDULED">Interview</option>
                    <option value="OFFER">Offer</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex flex-col gap-2 lg:col-span-5">
          <h3 className="text-xs font-semibold text-foreground">
            Audit Trail ({auditLogs.length})
          </h3>
          <div className="flex max-h-56 flex-col gap-1.5 overflow-y-auto">
            {auditLogs.length === 0 ? (
              <p className="text-xs text-muted">No audit events recorded yet.</p>
            ) : (
              auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs"
                >
                  <div className="font-medium text-foreground">
                    {log.action} → {log.target}
                  </div>
                  <div className="text-[11px] text-muted">by {log.actorEmail}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
