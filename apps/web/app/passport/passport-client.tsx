"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface PassportProject {
  title: string;
  description: string;
  techStack: string[];
  repoUrl?: string;
}

interface PassportAchievement {
  id: string;
  title: string;
  description: string;
  category: string;
  earned: boolean;
}

interface PassportCertificate {
  id: string;
  title: string;
  issuer: string;
  issuedAt: string;
  credentialId: string;
  verifyUrl?: string;
}

interface PassportResponse {
  version: string;
  identity: {
    username: string;
    email: string;
    headline: string;
    summaryBio: string | null;
    githubUrl: string | null;
    linkedinUrl: string | null;
    websiteUrl: string | null;
  };
  visibility?: {
    isPublic: boolean;
    shareSlug: string;
    verificationCode: string;
  };
  overallScore: number;
  tierLabel: string;
  lastSyncedAt: string;
  achievements?: PassportAchievement[];
  certificates?: PassportCertificate[];
  pillars: {
    dsa: {
      solvedCount: number;
      totalSubmissions: number;
      avgTopicMastery: number;
      topTopics: Array<{ slug: string; name: string; masteryScore: number }>;
    };
    languages: Array<{
      language: string;
      submissions: number;
      accepted: number;
      acceptanceRatePercent: number;
    }>;
    sqlDbms: {
      sqlChallengesSolved: number;
      dbmsScenariosMastered: number;
    };
    contests: {
      contestsJoined: number;
      contestSubmissions: number;
    };
    projects: PassportProject[];
    interviewPractice: {
      targetRole: string;
      readinessScore: number;
      sessions: Array<{ topic: string; scorePercent: number; date: string }>;
    };
    assessments: {
      completedCount: number;
      averageScorePercent: number;
      recent: Array<{
        id: string;
        title: string;
        totalScore: number;
        maxPoints: number;
        submittedAt: string;
      }>;
    };
  };
}

export function PassportClient() {
  const [data, setData] = useState<PassportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Portfolio edit modal
  const [showEditModal, setShowEditModal] = useState(false);
  const [headline, setHeadline] = useState("");
  const [summaryBio, setSummaryBio] = useState("");
  const [projects, setProjects] = useState<PassportProject[]>([]);
  const [newProjTitle, setNewProjTitle] = useState("");
  const [newProjDesc, setNewProjDesc] = useState("");
  const [newProjStack, setNewProjStack] = useState("");
  const [newProjUrl, setNewProjUrl] = useState("");
  const [savingPortfolio, setSavingPortfolio] = useState(false);

  // Day 55 Visibility & Certificates state
  const [togglingVisibility, setTogglingVisibility] = useState(false);
  const [verifyInput, setVerifyInput] = useState("");
  const [verifyResult, setVerifyResult] = useState<{
    verified: boolean;
    holderName?: string;
    overallScore?: number;
    message?: string;
  } | null>(null);
  const [certTitle, setCertTitle] = useState("");
  const [certIssuer, setCertIssuer] = useState("");
  const [certCredId, setCertCredId] = useState("");
  const [addingCert, setAddingCert] = useState(false);

  const handleToggleVisibility = async () => {
    if (!data || togglingVisibility) return;
    setTogglingVisibility(true);
    try {
      const nextPublic = !data.visibility?.isPublic;
      const res = await fetch(`${API_BASE_URL}/passport/visibility`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublic: nextPublic }),
      });
      if (res.ok) {
        const raw = await res.json();
        setData((raw?.data ?? raw) as PassportResponse);
      }
    } finally {
      setTogglingVisibility(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyInput.trim()) return;
    const res = await fetch(
      `${API_BASE_URL}/public/passport/verify/${encodeURIComponent(verifyInput.trim())}`,
      { cache: "no-store" }
    );
    if (res.ok) {
      const raw = await res.json();
      setVerifyResult(raw?.data ?? raw);
    }
  };

  const handleAddCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !certTitle.trim() || !certIssuer.trim() || addingCert) return;
    setAddingCert(true);
    try {
      const nextCerts: PassportCertificate[] = [
        ...(data.certificates || []),
        {
          id: `cert-${Date.now()}`,
          title: certTitle.trim(),
          issuer: certIssuer.trim(),
          issuedAt: new Date().toISOString().slice(0, 10),
          credentialId: certCredId.trim() || `AA-CERT-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        },
      ];
      const res = await fetch(`${API_BASE_URL}/passport/visibility`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ certificates: nextCerts }),
      });
      if (res.ok) {
        const raw = await res.json();
        setData((raw?.data ?? raw) as PassportResponse);
        setCertTitle("");
        setCertIssuer("");
        setCertCredId("");
      }
    } finally {
      setAddingCert(false);
    }
  };

  const handleRemoveCertificate = async (certId: string) => {
    if (!data) return;
    const nextCerts = (data.certificates || []).filter((c) => c.id !== certId);
    const res = await fetch(`${API_BASE_URL}/passport/visibility`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ certificates: nextCerts }),
    });
    if (res.ok) {
      const raw = await res.json();
      setData((raw?.data ?? raw) as PassportResponse);
    }
  };

  const loadPassport = useCallback(async (isSync = false) => {
    if (isSync) setSyncing(true);
    else setLoading(true);
    setError(null);
    try {
      const endpoint = isSync ? `${API_BASE_URL}/passport/sync` : `${API_BASE_URL}/passport`;
      const res = await fetch(endpoint, {
        method: isSync ? "POST" : "GET",
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) {
        if (res.status === 401) {
          throw new Error("Please log in to view your Skill Passport.");
        }
        throw new Error(`Failed to load Skill Passport (${res.status})`);
      }
      const raw = await res.json();
      const payload = (raw?.data ?? raw) as PassportResponse;
      setData(payload);
      setHeadline(payload.identity.headline || "");
      setSummaryBio(payload.identity.summaryBio || "");
      setProjects(payload.pillars.projects || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load Skill Passport.");
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    void loadPassport();
  }, [loadPassport]);

  const handleAddProject = () => {
    if (!newProjTitle.trim()) return;
    setProjects((prev) => [
      ...prev,
      {
        title: newProjTitle.trim(),
        description: newProjDesc.trim(),
        techStack: newProjStack
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        repoUrl: newProjUrl.trim() || undefined,
      },
    ]);
    setNewProjTitle("");
    setNewProjDesc("");
    setNewProjStack("");
    setNewProjUrl("");
  };

  const handleSavePortfolio = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPortfolio(true);
    try {
      const res = await fetch(`${API_BASE_URL}/passport/portfolio`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ headline, summaryBio, projects }),
      });
      if (!res.ok) throw new Error("Failed to save portfolio.");
      const raw = await res.json();
      setData((raw?.data ?? raw) as PassportResponse);
      setShowEditModal(false);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to save portfolio.");
    } finally {
      setSavingPortfolio(false);
    }
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl space-y-6">
        <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl border border-border bg-surface" />
          ))}
        </div>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="mx-auto max-w-6xl space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Skill Passport
        </h1>
        <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/5 p-6">
          <p className="font-semibold text-foreground">Unable to load Skill Passport</p>
          <p className="mt-2 text-sm text-muted">{error}</p>
          {error?.toLowerCase().includes("log in") ? (
            <Link
              href="/login"
              className="mt-4 inline-flex rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white"
            >
              Log in
            </Link>
          ) : (
            <button
              onClick={() => void loadPassport(false)}
              className="mt-4 inline-flex rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold hover:bg-surface-muted"
            >
              Try again
            </button>
          )}
        </div>
      </main>
    );
  }

  const { identity, overallScore, tierLabel, pillars } = data;

  return (
    <main className="mx-auto max-w-6xl space-y-8">
      {/* Header Card */}
      <header className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-muted">
                @{identity.username}
              </span>
              <span className="inline-flex rounded-full border border-accent/30 bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                {tierLabel}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {identity.headline}
            </h1>
            {identity.summaryBio && (
              <p className="mt-1 max-w-2xl text-sm text-muted">{identity.summaryBio}</p>
            )}
          </div>

          <div className="flex flex-col items-start gap-3 sm:items-end">
            <div className="text-left sm:text-right">
              <p className="text-xs font-medium text-muted">Passport index</p>
              <p className="text-3xl font-bold tabular-nums text-foreground">
                {overallScore} <span className="text-sm font-normal text-muted">/ 100</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowEditModal(true)}
                className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
              >
                Edit projects & bio
              </button>
              <button
                type="button"
                disabled={syncing}
                onClick={() => void loadPassport(true)}
                className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
              >
                {syncing ? "Syncing…" : "Sync passport"}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* 7-Pillar Grid */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {/* 1. DSA */}
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">DSA & problem solving</h2>
            <Link href="/skill-graph" className="text-xs text-accent hover:underline">
              Skill Graph →
            </Link>
          </div>
          <p className="text-2xl font-bold tabular-nums text-foreground">
            {pillars.dsa.solvedCount} <span className="text-xs font-normal text-muted">problems solved</span>
          </p>
          <p className="text-xs text-muted">Avg topic mastery: {pillars.dsa.avgTopicMastery}%</p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {pillars.dsa.topTopics.map((t) => (
              <span
                key={t.slug}
                className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-xs text-muted"
              >
                {t.name} ({t.masteryScore}%)
              </span>
            ))}
          </div>
        </article>

        {/* 2. Languages */}
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-semibold text-foreground">Programming languages</h2>
          {pillars.languages.length === 0 ? (
            <p className="text-xs text-muted py-4">No code submissions recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {pillars.languages.slice(0, 4).map((l) => (
                <div key={l.language} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-foreground">{l.language}</span>
                    <span className="text-muted tabular-nums">
                      {l.accepted}/{l.submissions} ({l.acceptanceRatePercent}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${l.acceptanceRatePercent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        {/* 3. SQL & DBMS */}
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">SQL & DBMS</h2>
            <Link href="/sql-workspace" className="text-xs text-accent hover:underline">
              Open lab →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <p className="text-xs text-muted">SQL solved</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                {pillars.sqlDbms.sqlChallengesSolved}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <p className="text-xs text-muted">DBMS mastered</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                {pillars.sqlDbms.dbmsScenariosMastered}
              </p>
            </div>
          </div>
        </article>

        {/* 4. Contests */}
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Contests</h2>
            <Link href="/contests" className="text-xs text-accent hover:underline">
              Contests →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <p className="text-xs text-muted">Joined</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                {pillars.contests.contestsJoined}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <p className="text-xs text-muted">Submissions</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                {pillars.contests.contestSubmissions}
              </p>
            </div>
          </div>
        </article>

        {/* 5. Interview Practice */}
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Interview practice</h2>
            <Link href="/roadmap" className="text-xs text-accent hover:underline">
              Roadmap →
            </Link>
          </div>
          <p className="text-2xl font-bold tabular-nums text-foreground">
            {pillars.interviewPractice.readinessScore}%{" "}
            <span className="text-xs font-normal text-muted">readiness</span>
          </p>
          <p className="text-xs text-muted">Target: {pillars.interviewPractice.targetRole}</p>
        </article>

        {/* 6. Assessments */}
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Assessments</h2>
            <Link href="/assessments" className="text-xs text-accent hover:underline">
              Assessments →
            </Link>
          </div>
          <p className="text-2xl font-bold tabular-nums text-foreground">
            {pillars.assessments.completedCount}{" "}
            <span className="text-xs font-normal text-muted">
              completed ({pillars.assessments.averageScorePercent}% avg)
            </span>
          </p>
          {pillars.assessments.recent.length > 0 && (
            <div className="space-y-1.5 pt-1">
              {pillars.assessments.recent.slice(0, 2).map((a) => (
                <div key={a.id} className="flex justify-between text-xs">
                  <span className="text-foreground truncate pr-2">{a.title}</span>
                  <span className="text-muted tabular-nums">
                    {a.totalScore}/{a.maxPoints}
                  </span>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      {/* 7. Projects Showcase */}
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">Engineering projects</h2>
            <p className="text-xs text-muted">Verified projects attached to your Skill Passport</p>
          </div>
          <button
            type="button"
            onClick={() => setShowEditModal(true)}
            className="rounded-xl border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
          >
            + Manage projects
          </button>
        </div>

        {pillars.projects.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">
            No projects added yet. Click &quot;+ Manage projects&quot; to showcase your work.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {pillars.projects.map((proj, idx) => (
              <div key={idx} className="rounded-xl border border-border bg-background/40 p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">{proj.title}</h3>
                  {proj.repoUrl && (
                    <a
                      href={proj.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-accent hover:underline"
                    >
                      Repo →
                    </a>
                  )}
                </div>
                <p className="text-xs text-muted">{proj.description}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {proj.techStack.map((tech) => (
                    <span
                      key={tech}
                      className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-[11px] text-muted"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Day 55: Visibility, Share, Verification, Achievements & Certificates */}
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm space-y-5">
        <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">Visibility, sharing & verification</h2>
            <p className="text-xs text-muted">
              Control public access, share your verified Skill Passport link, and verify credentials.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="rounded-full border border-border bg-surface-muted px-2.5 py-1 text-xs font-medium text-muted">
              {data.visibility?.isPublic ? "Public" : "Private"}
            </span>
            <button
              type="button"
              disabled={togglingVisibility}
              onClick={() => void handleToggleVisibility()}
              className="rounded-xl border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-surface-muted disabled:opacity-50"
            >
              {data.visibility?.isPublic ? "Make private" : "Make public"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-border bg-background/40 p-4 space-y-2">
            <p className="text-xs font-semibold text-muted">Public share URL & verification code</p>
            <p className="text-xs text-foreground break-all">
              Code:{" "}
              <strong className="code-font font-semibold">
                {data.visibility?.verificationCode || "Not generated"}
              </strong>
            </p>
            {data.visibility?.shareSlug && (
              <div className="flex items-center gap-2 pt-1">
                <Link
                  href={`/passport/share/${encodeURIComponent(data.visibility.shareSlug)}`}
                  className="text-xs font-medium text-accent hover:underline"
                >
                  Open public view (/passport/share/{data.visibility.shareSlug}) →
                </Link>
              </div>
            )}
          </div>

          <form onSubmit={handleVerifyCode} className="rounded-xl border border-border bg-background/40 p-4 space-y-2">
            <p className="text-xs font-semibold text-muted">Verify a passport code</p>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Enter AA-PASS-..."
                value={verifyInput}
                onChange={(e) => setVerifyInput(e.target.value)}
                className="h-9 flex-1 rounded-xl border border-border bg-surface px-3 text-xs text-foreground outline-none focus:border-accent"
              />
              <button
                type="submit"
                className="rounded-xl border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
              >
                Verify
              </button>
            </div>
            {verifyResult && (
              <p className="text-xs text-foreground">
                {verifyResult.verified
                  ? `✓ Verified: ${verifyResult.holderName} (${verifyResult.overallScore}/100)`
                  : verifyResult.message || "Code not found."}
              </p>
            )}
          </form>
        </div>

        {/* Achievements */}
        <div className="space-y-3 pt-2">
          <h3 className="text-sm font-semibold text-foreground">Achievements</h3>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {(data.achievements || []).map((ach) => (
              <div
                key={ach.id}
                className={`rounded-xl border p-3.5 ${
                  ach.earned
                    ? "border-emerald-500/30 bg-emerald-500/5"
                    : "border-border bg-background/40 opacity-60"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-muted">{ach.category}</span>
                  <span className="text-[11px] font-semibold text-foreground">
                    {ach.earned ? "✓ Earned" : "Locked"}
                  </span>
                </div>
                <p className="mt-1 text-xs font-semibold text-foreground">{ach.title}</p>
                <p className="mt-1 text-[11px] text-muted">{ach.description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Certificate References */}
        <div className="space-y-3 pt-2 border-t border-border">
          <h3 className="text-sm font-semibold text-foreground">Certificate references</h3>
          <form onSubmit={handleAddCertificate} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
            <input
              type="text"
              required
              placeholder="Certificate title"
              value={certTitle}
              onChange={(e) => setCertTitle(e.target.value)}
              className="h-9 rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-accent"
            />
            <input
              type="text"
              required
              placeholder="Issuer (e.g. AWS, Coursera)"
              value={certIssuer}
              onChange={(e) => setCertIssuer(e.target.value)}
              className="h-9 rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-accent"
            />
            <input
              type="text"
              placeholder="Credential ID (optional)"
              value={certCredId}
              onChange={(e) => setCertCredId(e.target.value)}
              className="h-9 rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-accent"
            />
            <button
              type="submit"
              disabled={addingCert}
              className="rounded-xl bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
            >
              {addingCert ? "Adding…" : "+ Add certificate"}
            </button>
          </form>

          {(data.certificates || []).length > 0 && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {(data.certificates || []).map((cert) => (
                <div
                  key={cert.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background/40 p-3"
                >
                  <div>
                    <p className="text-xs font-semibold text-foreground">{cert.title}</p>
                    <p className="text-[11px] text-muted">
                      {cert.issuer} · ID: {cert.credentialId} · {cert.issuedAt}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRemoveCertificate(cert.id)}
                    className="text-xs text-muted hover:text-foreground"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Edit Portfolio Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl border border-border bg-surface p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-base font-bold text-foreground">Edit Skill Passport portfolio</h3>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="text-sm text-muted hover:text-foreground"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSavePortfolio} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Headline</label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-accent"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Summary bio</label>
                <textarea
                  rows={2}
                  value={summaryBio}
                  onChange={(e) => setSummaryBio(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background p-3 text-sm text-foreground outline-none focus:border-accent"
                />
              </div>

              <div className="border-t border-border pt-3 space-y-3">
                <p className="text-xs font-semibold text-foreground">Add project</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder="Project title"
                    value={newProjTitle}
                    onChange={(e) => setNewProjTitle(e.target.value)}
                    className="h-9 rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-accent"
                  />
                  <input
                    type="text"
                    placeholder="Tech stack (comma separated)"
                    value={newProjStack}
                    onChange={(e) => setNewProjStack(e.target.value)}
                    className="h-9 rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-accent"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Short description"
                  value={newProjDesc}
                  onChange={(e) => setNewProjDesc(e.target.value)}
                  className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-accent"
                />
                <div className="flex gap-2">
                  <input
                    type="url"
                    placeholder="Repository URL (optional)"
                    value={newProjUrl}
                    onChange={(e) => setNewProjUrl(e.target.value)}
                    className="h-9 flex-1 rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-accent"
                  />
                  <button
                    type="button"
                    onClick={handleAddProject}
                    className="rounded-xl border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                  >
                    + Add
                  </button>
                </div>

                {projects.length > 0 && (
                  <div className="space-y-1.5 pt-2">
                    {projects.map((p, idx) => (
                      <div key={idx} className="flex items-center justify-between rounded-lg border border-border bg-background/40 px-3 py-1.5 text-xs">
                        <span className="font-medium text-foreground">{p.title}</span>
                        <button
                          type="button"
                          onClick={() => setProjects((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-muted hover:text-foreground"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPortfolio}
                  className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
                >
                  {savingPortfolio ? "Saving…" : "Save portfolio"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
