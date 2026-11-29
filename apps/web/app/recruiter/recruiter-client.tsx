"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { RecruiterWorkflowPanel } from "./recruiter-workflow-panel";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface RecruiterMember {
  id: string;
  email: string;
  role: string;
  permissionsJson: string[];
}

interface RecruiterAssessment {
  id: string;
  title: string;
  roleTitle: string;
  difficulty: string;
  durationMinutes: number;
  inviteCode: string;
  skillsJson: string[];
}

interface RecruiterOrg {
  id: string;
  name: string;
  domain: string;
  planTier: string;
  members: RecruiterMember[];
  assessments: RecruiterAssessment[];
}

interface CandidateResult {
  userId: string;
  displayName: string;
  overallScore: number;
  verificationCode: string;
  shareSlug: string;
}

export function RecruiterClient() {
  const [org, setOrg] = useState<RecruiterOrg | null>(null);
  const [orgName, setOrgName] = useState("Acme Engineering");
  const [orgDomain, setOrgDomain] = useState("acme.dev");
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState<"ADMIN" | "RECRUITER" | "REVIEWER">("RECRUITER");
  const [candQuery, setCandQuery] = useState("");
  const [minScore, setMinScore] = useState("0");
  const [candidates, setCandidates] = useState<CandidateResult[]>([]);
  const [assessTitle, setAssessTitle] = useState("Backend Systems Screen");
  const [assessRole, setAssessRole] = useState("Senior Backend Engineer");
  const [assessSkills, setAssessSkills] = useState("DSA, System Design, SQL");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    try {
      const [wsRes, candRes] = await Promise.all([
        fetch(`${API_BASE_URL}/recruiter/workspace`, { credentials: "include" }),
        fetch(
          `${API_BASE_URL}/recruiter/candidates?q=${encodeURIComponent(candQuery)}&minScore=${encodeURIComponent(minScore)}`,
          { credentials: "include" },
        ),
      ]);
      if (!wsRes.ok) {
        throw new Error(`Sign in to access Recruiter Platform (${wsRes.status})`);
      }
      const wsRaw = await wsRes.json();
      const wsPayload = wsRaw?.data ?? wsRaw;
      setOrg(wsPayload?.org ?? null);

      if (candRes.ok) {
        const candRaw = await candRes.json();
        const candPayload = candRaw?.data ?? candRaw;
        setCandidates(
          Array.isArray(candPayload?.candidates) ? candPayload.candidates : [],
        );
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load recruiter portal.");
    }
  }, [candQuery, minScore]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/recruiter/org`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: orgName, domain: orgDomain }),
      });
      if (res.ok) {
        setNotice("Recruiter organization saved.");
        await loadWorkspace();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberEmail.trim() || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/recruiter/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: memberEmail, role: memberRole }),
      });
      if (res.ok) {
        setMemberEmail("");
        setNotice("Team member & role permissions updated.");
        await loadWorkspace();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assessTitle.trim() || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const skills = assessSkills
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch(`${API_BASE_URL}/recruiter/assessments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: assessTitle,
          roleTitle: assessRole,
          skills,
          difficulty: "CORE",
          durationMinutes: 60,
        }),
      });
      if (res.ok) {
        setNotice("Recruiter assessment created with invite code.");
        await loadWorkspace();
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
            Recruiter Platform
          </h1>
          <p className="mt-1 text-sm text-muted">
            Manage recruiter organization, role permissions, Skill Passport
            candidate search, and hiring assessments.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/jobs"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            Job Board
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Organization & Permissions */}
        <aside className="flex flex-col gap-4 lg:col-span-5">
          <form
            onSubmit={handleSaveOrg}
            className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4"
          >
            <h2 className="text-sm font-semibold text-foreground">
              {org ? `Organization: ${org.name}` : "Create Recruiter Organization"}
            </h2>
            <input
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="Company Name"
              className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground"
            />
            <input
              type="text"
              value={orgDomain}
              onChange={(e) => setOrgDomain(e.target.value)}
              placeholder="company.com"
              className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
            >
              {org ? "Update Organization" : "Create Organization"}
            </button>
          </form>

          {org && (
            <div className="rounded-xl border border-border bg-surface p-4">
              <h2 className="text-sm font-semibold text-foreground">
                Team & Permissions
              </h2>
              <form onSubmit={handleAddMember} className="mt-3 flex flex-col gap-2">
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={memberEmail}
                    onChange={(e) => setMemberEmail(e.target.value)}
                    placeholder="recruiter@company.com"
                    className="flex-1 rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground"
                  />
                  <select
                    value={memberRole}
                    onChange={(e) => setMemberRole(e.target.value as any)}
                    className="rounded-lg border border-border bg-surface-muted px-2 py-1.5 text-xs text-foreground"
                  >
                    <option value="ADMIN">Admin</option>
                    <option value="RECRUITER">Recruiter</option>
                    <option value="REVIEWER">Reviewer</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground"
                >
                  Add / Update Member
                </button>
              </form>

              <div className="mt-3 flex flex-col gap-2">
                {org.members.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-lg border border-border bg-surface-muted p-2.5 text-xs"
                  >
                    <div className="font-medium text-foreground">
                      {m.email} · {m.role}
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted">
                      {m.permissionsJson.join(", ")}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Candidate Search & Assessments */}
        <section className="flex flex-col gap-4 lg:col-span-7">
          <div className="rounded-xl border border-border bg-surface p-4">
            <h2 className="text-sm font-semibold text-foreground">
              Candidate Search (Verified Skill Passports)
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <input
                type="text"
                value={candQuery}
                onChange={(e) => setCandQuery(e.target.value)}
                placeholder="Search candidate email or slug..."
                className="flex-1 rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground"
              />
              <input
                type="number"
                value={minScore}
                onChange={(e) => setMinScore(e.target.value)}
                placeholder="Min Score"
                className="w-24 rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 text-xs text-foreground tabular-nums"
              />
            </div>

            <div className="mt-3 flex flex-col gap-2">
              {candidates.length === 0 ? (
                <span className="text-xs text-muted">
                  No matching Skill Passports found.
                </span>
              ) : (
                candidates.map((c) => (
                  <div
                    key={c.userId}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-medium text-foreground">
                        {c.displayName}
                      </div>
                      <div className="font-mono text-[11px] text-muted">
                        Passport: {c.verificationCode}
                      </div>
                    </div>
                    <span className="rounded border border-border bg-surface px-2.5 py-1 font-semibold text-foreground tabular-nums">
                      {c.overallScore}/100
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {org && (
            <div className="rounded-xl border border-border bg-surface p-4">
              <h2 className="text-sm font-semibold text-foreground">
                Create Assessment
              </h2>
              <form
                onSubmit={handleCreateAssessment}
                className="mt-3 flex flex-col gap-2.5"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={assessTitle}
                    onChange={(e) => setAssessTitle(e.target.value)}
                    placeholder="Assessment Title"
                    className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground"
                  />
                  <input
                    type="text"
                    value={assessRole}
                    onChange={(e) => setAssessRole(e.target.value)}
                    placeholder="Target Role"
                    className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={assessSkills}
                    onChange={(e) => setAssessSkills(e.target.value)}
                    placeholder="Skills (comma-separated)"
                    className="flex-1 rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-accent px-4 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                  >
                    Create
                  </button>
                </div>
              </form>

              <div className="mt-3 flex flex-col gap-2">
                {org.assessments.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-medium text-foreground">
                        {a.title} ({a.roleTitle})
                      </div>
                      <div className="text-[11px] text-muted">
                        {a.skillsJson.join(", ")} · {a.durationMinutes}m
                      </div>
                    </div>
                    <span className="font-mono text-foreground">
                      {a.inviteCode}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {org && <RecruiterWorkflowPanel />}
    </div>
  );
}
