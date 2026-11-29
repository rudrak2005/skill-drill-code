"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface JobItem {
  id: string;
  slug: string;
  title: string;
  company: string;
  roleType: "FULL_TIME" | "INTERNSHIP";
  location: string;
  workMode: "REMOTE" | "HYBRID" | "ONSITE";
  skillsJson: string[];
  salaryRange: string;
  applyUrl: string;
  expiresAt: string;
  isExpired: boolean;
  applicationStatus: string | null;
  applicationId: string | null;
}

interface ApplicationItem {
  id: string;
  jobId: string;
  status: string;
  notes: string | null;
  appliedAt: string | null;
  isJobExpired: boolean;
  job: JobItem;
}

export function JobsClient() {
  const [tab, setTab] = useState<"board" | "tracker">("board");
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [applications, setApplications] = useState<ApplicationItem[]>([]);
  const [q, setQ] = useState("");
  const [roleType, setRoleType] = useState("ALL");
  const [workMode, setWorkMode] = useState("ALL");
  const [location, setLocation] = useState("");
  const [skill, setSkill] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [skillMatchResult, setSkillMatchResult] = useState<{
    job: { id: string; title: string; company: string };
    passport: { overallScore: number; verificationCode: string } | null;
    match: {
      matchPercent: number;
      matchedSkills: string[];
      missingSkills: string[];
      recommendations: Array<{ skill: string; action: string; route: string }>;
    };
  } | null>(null);
  const initialLoadedRef = useRef(false);

  const loadData = useCallback(async () => {
    if (!initialLoadedRef.current) setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (roleType !== "ALL") params.set("roleType", roleType);
      if (workMode !== "ALL") params.set("workMode", workMode);
      if (location.trim()) params.set("location", location.trim());
      if (skill.trim()) params.set("skill", skill.trim());

      const [jobsRes, appsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/career/jobs?${params.toString()}`, {
          credentials: "include",
        }),
        fetch(`${API_BASE_URL}/career/applications`, {
          credentials: "include",
        }),
      ]);

      if (!jobsRes.ok) {
        throw new Error(`Sign in to browse jobs & track applications (${jobsRes.status})`);
      }
      const jobsRaw = await jobsRes.json();
      const jobsPayload = jobsRaw?.data ?? jobsRaw;
      setJobs(Array.isArray(jobsPayload?.jobs) ? jobsPayload.jobs : []);

      if (appsRes.ok) {
        const appsRaw = await appsRes.json();
        const appsPayload = appsRaw?.data ?? appsRaw;
        setApplications(
          Array.isArray(appsPayload?.applications) ? appsPayload.applications : [],
        );
      }

      setError(null);
      initialLoadedRef.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load jobs.");
    } finally {
      setLoading(false);
    }
  }, [q, roleType, workMode, location, skill]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveOrApply = async (
    jobId: string,
    status: "SAVED" | "APPLIED" | "INTERVIEWING" | "OFFER" | "REJECTED",
  ) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/career/applications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ jobId, status }),
      });
      if (res.ok) {
        setNotice(`Updated application status to ${status}.`);
        await loadData();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteApplication = async (id: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await fetch(`${API_BASE_URL}/career/applications/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      await loadData();
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshExpired = async () => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/career/jobs/refresh`, {
        method: "POST",
        credentials: "include",
      });
      if (res.ok) {
        const raw = await res.json();
        const payload = raw?.data ?? raw;
        setNotice(`Refreshed ${payload?.refreshedCount ?? 0} expired posting(s).`);
        await loadData();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAnalyzeSkillMatch = async (jobId: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE_URL}/career/skill-match/${jobId}`, {
        credentials: "include",
      });
      if (res.ok) {
        const raw = await res.json();
        const payload = raw?.data ?? raw;
        setSkillMatchResult(payload);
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
            Job Board & Applications
          </h1>
          <p className="mt-1 text-sm text-muted">
            Search full-time & internship roles by skills, location, and work
            mode, save jobs, and track application status.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleRefreshExpired()}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground transition hover:bg-surface-muted"
          >
            Refresh Expired Jobs
          </button>
          <Link
            href="/passport"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground transition hover:bg-surface-muted"
          >
            Skill Passport
          </Link>
        </div>
      </header>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab("board")}
          className={`rounded-lg border px-4 py-2 text-xs font-medium transition ${
            tab === "board"
              ? "border-accent bg-accent text-white"
              : "border-border bg-surface text-muted hover:text-foreground"
          }`}
        >
          Job Board ({jobs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("tracker")}
          className={`rounded-lg border px-4 py-2 text-xs font-medium transition ${
            tab === "tracker"
              ? "border-accent bg-accent text-white"
              : "border-border bg-surface text-muted hover:text-foreground"
          }`}
        >
          My Applications ({applications.length})
        </button>
      </div>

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

      {skillMatchResult && (
        <section className="rounded-xl border border-border bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Skill Gap → Job Match: {skillMatchResult.job.title} ({skillMatchResult.job.company})
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {skillMatchResult.passport
                  ? `Linked Skill Passport Score: ${skillMatchResult.passport.overallScore}/100 (${skillMatchResult.passport.verificationCode})`
                  : "Link your Skill Passport by generating it on /passport for an extra score boost."}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-lg border border-border bg-surface-muted px-3 py-1 text-sm font-semibold text-foreground tabular-nums">
                {skillMatchResult.match.matchPercent}% Match
              </span>
              <button
                type="button"
                onClick={() => setSkillMatchResult(null)}
                className="text-xs text-muted hover:text-foreground"
              >
                Close
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold text-foreground">
                Matched Skills ({skillMatchResult.match.matchedSkills.length})
              </h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {skillMatchResult.match.matchedSkills.length === 0 ? (
                  <span className="text-xs text-muted">None matched yet</span>
                ) : (
                  skillMatchResult.match.matchedSkills.map((s) => (
                    <span
                      key={s}
                      className="rounded border border-emerald-600 bg-surface-muted px-2 py-0.5 text-xs text-foreground"
                    >
                      {s}
                    </span>
                  ))
                )}
              </div>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-foreground">
                Missing Skills ({skillMatchResult.match.missingSkills.length})
              </h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {skillMatchResult.match.missingSkills.map((s) => (
                  <span
                    key={s}
                    className="rounded border border-border bg-surface-muted px-2 py-0.5 text-xs text-muted"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {skillMatchResult.match.recommendations.length > 0 && (
            <div className="mt-4 border-t border-border pt-3">
              <h3 className="text-xs font-semibold text-foreground">
                Preparation Recommendations
              </h3>
              <div className="mt-2 flex flex-col gap-1.5">
                {skillMatchResult.match.recommendations.map((r) => (
                  <Link
                    key={r.skill}
                    href={r.route}
                    className="text-xs text-accent underline"
                  >
                    {r.action} →
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {tab === "board" && (
        <>
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-5">
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search title or company..."
              className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground outline-none focus:border-accent"
            />
            <select
              value={roleType}
              onChange={(e) => setRoleType(e.target.value)}
              className="rounded-lg border border-border bg-surface-muted px-2.5 py-2 text-xs text-foreground"
            >
              <option value="ALL">All Role Types</option>
              <option value="FULL_TIME">Full-time</option>
              <option value="INTERNSHIP">Internship</option>
            </select>
            <select
              value={workMode}
              onChange={(e) => setWorkMode(e.target.value)}
              className="rounded-lg border border-border bg-surface-muted px-2.5 py-2 text-xs text-foreground"
            >
              <option value="ALL">All Work Modes</option>
              <option value="REMOTE">Remote</option>
              <option value="HYBRID">Hybrid</option>
              <option value="ONSITE">Onsite</option>
            </select>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location..."
              className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground outline-none focus:border-accent"
            />
            <input
              type="text"
              value={skill}
              onChange={(e) => setSkill(e.target.value)}
              placeholder="Skill (e.g. Redis)..."
              className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground outline-none focus:border-accent"
            />
          </div>

          {loading ? (
            <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
              Loading jobs...
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {jobs.map((job) => (
                <article
                  key={job.id}
                  className="flex flex-col justify-between rounded-xl border border-border bg-surface p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted">
                      <span className="font-medium text-foreground">
                        {job.company} · {job.workMode}
                      </span>
                      <span className="rounded border border-border bg-surface-muted px-2 py-0.5">
                        {job.isExpired
                          ? "Expired"
                          : job.roleType === "INTERNSHIP"
                          ? "Internship"
                          : "Full-time"}
                      </span>
                    </div>
                    <h2 className="mt-2 text-base font-semibold text-foreground">
                      {job.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-muted">
                      {job.location} · {job.salaryRange}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {job.skillsJson.map((s) => (
                        <span
                          key={s}
                          className="rounded border border-border bg-surface-muted px-2 py-0.5 text-xs text-muted"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                    <div className="flex items-center gap-3">
                      <a
                        href={job.applyUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-medium text-accent underline"
                      >
                        Apply Link
                      </a>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleAnalyzeSkillMatch(job.id)}
                        className="text-xs font-medium text-foreground underline"
                      >
                        Skill Match
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSaveOrApply(job.id, "SAVED")}
                        className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground"
                      >
                        {job.applicationStatus === "SAVED" ? "Saved" : "Save Job"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSaveOrApply(job.id, "APPLIED")}
                        className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                      >
                        {job.applicationStatus === "APPLIED"
                          ? "Applied"
                          : "Mark Applied"}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {tab === "tracker" && (
        <div className="flex flex-col gap-3">
          {applications.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">
              No saved or tracked jobs yet. Save or apply to any role in the Job
              Board tab.
            </div>
          ) : (
            applications.map((app) => (
              <div
                key={app.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-4"
              >
                <div>
                  <div className="text-sm font-semibold text-foreground">
                    {app.job.title} — {app.job.company}
                  </div>
                  <div className="mt-0.5 text-xs text-muted">
                    {app.job.location} · {app.job.workMode} ·{" "}
                    {app.isJobExpired ? "Expired posting" : "Active posting"}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={app.status}
                    onChange={(e) =>
                      void handleSaveOrApply(app.jobId, e.target.value as any)
                    }
                    className="rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 text-xs text-foreground"
                  >
                    <option value="SAVED">Saved</option>
                    <option value="APPLIED">Applied</option>
                    <option value="INTERVIEWING">Interviewing</option>
                    <option value="OFFER">Offer</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleDeleteApplication(app.id)}
                    className="rounded border border-border bg-surface-muted px-2.5 py-1.5 text-xs text-muted hover:text-foreground"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
