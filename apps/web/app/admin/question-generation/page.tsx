"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { MarkdownRenderer } from "../../../components/markdown-renderer";
import {
  generateSingleCandidate,
  getGenerationDashboardStatus,
  listGenerationCandidates,
  publishGenerationCandidate,
  reviewGenerationCandidate,
  runGenerationBatch,
  updateGenerationSchedule,
  updateProviderConfig,
  type GeneratedQuestionCandidate,
  type GenerationDashboardStatus,
} from "../../../lib/question-generation-api";

const SUBJECTS = [
  "DSA",
  "SQL",
  "OOPS",
  "DBMS",
  "SYSTEM_DESIGN",
  "OS",
  "CN",
  "CYBERSECURITY",
  "SOFTWARE_ENGINEERING",
  "AI_ML",
  "PROGRAMMING_FUNDAMENTALS",
  "ENGINEERING_LAB",
];

export default function AdminQuestionGenerationPage() {
  const [dashboard, setDashboard] = useState<GenerationDashboardStatus | null>(null);
  const [candidates, setCandidates] = useState<GeneratedQuestionCandidate[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [genSubject, setGenSubject] = useState("DSA");
  const [preview, setPreview] = useState<GeneratedQuestionCandidate | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [dash, cand] = await Promise.all([
        getGenerationDashboardStatus(),
        listGenerationCandidates({
          status: statusFilter || undefined,
          subject: subjectFilter || undefined,
          limit: 30,
        }),
      ]);
      setDashboard(dash);
      setCandidates(cand.items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Admin permissions required to access the AI Generation Control Center.",
      );
    }
  }, [statusFilter, subjectFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleRunBatch() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await runGenerationBatch();
      setMessage("Scheduled batch executed successfully.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Batch run failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateSingle() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const created = await generateSingleCandidate(genSubject);
      setMessage(`Generated "${created.title}" (${created.status}).`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleTogglePause() {
    if (!dashboard) return;
    setBusy(true);
    try {
      await updateGenerationSchedule({ paused: !dashboard.schedule.paused });
      await loadAll();
    } finally {
      setBusy(false);
    }
  }

  async function handleReview(id: string, decision: "APPROVE" | "REJECT" | "ARCHIVE") {
    setBusy(true);
    setError(null);
    try {
      await reviewGenerationCandidate(id, decision);
      setMessage(`Candidate ${decision.toLowerCase()}d.`);
      await loadAll();
      if (preview?.id === id) setPreview(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Review action failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePublish(id: string, setAsDaily = false) {
    setBusy(true);
    setError(null);
    try {
      await publishGenerationCandidate(id, setAsDaily);
      setMessage(
        setAsDaily
          ? "Candidate approved & published to live section + Today's Daily Challenge."
          : "Candidate approved & published to live platform.",
      );
      await loadAll();
      if (preview?.id === id) setPreview(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publish failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface-solid p-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-accent">
            Autonomous Content Production
          </p>
          <h1 className="mt-1 text-2xl font-bold text-foreground">
            AI Generation Control Center
          </h1>
          <p className="mt-1 text-xs text-muted">
            Research-driven original variant generation, multi-provider AI gateway routing, and human review gate.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin"
            className="rounded-xl border border-border bg-surface-muted px-3.5 py-2 text-xs font-semibold text-foreground"
          >
            ← Admin Portal
          </Link>
          {dashboard && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleTogglePause()}
              className="rounded-xl border border-border bg-surface-muted px-3.5 py-2 text-xs font-semibold text-foreground"
            >
              {dashboard.schedule.paused ? "Resume Scheduler" : "Pause Scheduler"}
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleRunBatch()}
            className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground disabled:opacity-50"
          >
            {busy ? "Running..." : "Run Today's Batch"}
          </button>
        </div>
      </header>

      {error && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          {message}
        </div>
      )}

      {dashboard && (
        <>
          {/* KPI & Schedule Summary */}
          <div className="grid gap-4 md:grid-cols-4">
            <div className="rounded-2xl border border-border bg-surface-solid p-4">
              <div className="text-[11px] font-bold uppercase text-muted">Today&apos;s Schedule</div>
              <div className="mt-1 text-lg font-bold text-foreground">
                {dashboard.todayPlan.dayType} ({dashboard.todayPlan.dayOfWeekName})
              </div>
              <div className="mt-1 text-xs text-muted">
                {dashboard.todayPlan.batchDate} · {dashboard.todayPlan.timezone} · Target:{" "}
                {dashboard.todayPlan.totalTargetCount}
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-surface-solid p-4">
              <div className="text-[11px] font-bold uppercase text-muted">Pending Approval</div>
              <div className="mt-1 text-2xl font-bold text-accent">
                {dashboard.countsByStatus.PENDING_APPROVAL ?? 0}
              </div>
              <div className="mt-1 text-xs text-muted">
                Approved: {dashboard.countsByStatus.APPROVED ?? 0}
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-surface-solid p-4">
              <div className="text-[11px] font-bold uppercase text-muted">Published Original</div>
              <div className="mt-1 text-2xl font-bold text-emerald-500">
                {dashboard.countsByStatus.PUBLISHED ?? 0}
              </div>
              <div className="mt-1 text-xs text-muted">
                Duplicates blocked: {dashboard.countsByStatus.DUPLICATE ?? 0}
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-surface-solid p-4">
              <div className="text-[11px] font-bold uppercase text-muted">Manual Generate</div>
              <div className="mt-2 flex gap-2">
                <select
                  aria-label="Select subject to generate"
                  value={genSubject}
                  onChange={(e) => setGenSubject(e.target.value)}
                  className="flex-1 rounded-lg border border-border bg-background px-2 py-1.5 text-xs text-foreground"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleGenerateSingle()}
                  className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground disabled:opacity-50"
                >
                  Generate
                </button>
              </div>
            </div>
          </div>

          {/* Multi-Provider AI Gateway Panel */}
          <section className="rounded-2xl border border-border bg-surface-solid p-5">
            <h2 className="text-sm font-bold text-foreground">
              Multi-Provider AI Gateway & Priority Routing
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {dashboard.providers.map((p) => (
                <div
                  key={p.providerKey}
                  className="rounded-xl border border-border bg-background p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-foreground">{p.displayName}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        p.configured
                          ? "bg-emerald-500/15 text-emerald-500"
                          : "bg-surface-muted text-muted"
                      }`}
                    >
                      {p.configured ? "Key Set" : "No Key"}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-[11px] text-muted">
                    Model: {p.defaultModel ?? "Not set"}
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-[11px] text-muted">Priority: {p.priority}</span>
                    <button
                      type="button"
                      onClick={() =>
                        void updateProviderConfig(p.providerKey, { enabled: !p.enabled }).then(
                          loadAll,
                        )
                      }
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                        p.enabled
                          ? "border-accent bg-accent-soft text-accent"
                          : "border-border text-muted"
                      }`}
                    >
                      {p.enabled ? "Enabled" : "Disabled"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {dashboard.taskAssignments && (
            <section className="rounded-2xl border border-border bg-surface-solid p-5">
              <h2 className="text-sm font-bold text-foreground">
                Structured Variant Pipeline — Provider Task Assignment
              </h2>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {Object.entries(dashboard.taskAssignments).map(([task, chain]) => (
                  <div
                    key={task}
                    className="rounded-xl border border-border bg-background p-3 text-xs"
                  >
                    <div className="font-bold uppercase tracking-wide text-accent">
                      {task.replace(/_/g, " ")}
                    </div>
                    <div className="mt-1 text-[11px] text-muted">
                      {chain.join(" → ")}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* Candidate Review Queue */}
      <section className="rounded-2xl border border-border bg-surface-solid p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-foreground">
            Generated Candidates ({candidates.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
            >
              <option value="">All Statuses</option>
              <option value="PENDING_APPROVAL">Pending Approval</option>
              <option value="APPROVED">Approved</option>
              <option value="PUBLISHED">Published</option>
              <option value="VALIDATION_FAILED">Validation Failed</option>
              <option value="DUPLICATE">Duplicate</option>
              <option value="REJECTED">Rejected</option>
            </select>
            <select
              aria-label="Filter by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
            >
              <option value="">All Subjects</option>
              {SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 space-y-2.5">
          {candidates.length === 0 ? (
            <p className="text-xs text-muted">
              No candidates found. Click &ldquo;Run Today&apos;s Batch&rdquo; or generate a single candidate above.
            </p>
          ) : (
            candidates.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-3.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-accent-soft px-2 py-0.5 text-[10px] font-bold text-accent">
                      {c.primarySubject}
                    </span>
                    <span className="rounded-md border border-border px-2 py-0.5 text-[10px] font-semibold text-foreground">
                      {c.finalDifficulty}
                    </span>
                    <span className="rounded-md border border-border px-2 py-0.5 text-[10px] text-muted">
                      {c.status}
                    </span>
                    <span className="text-[10px] text-muted">
                      Originality: {(c.originalityScore * 100).toFixed(0)}%
                    </span>
                  </div>
                  <h3 className="mt-1 truncate text-sm font-semibold text-foreground">
                    {c.title}
                  </h3>
                  <p className="mt-0.5 line-clamp-1 text-muted">{c.statement}</p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreview(c)}
                    className="rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 font-semibold text-foreground"
                  >
                    Preview
                  </button>
                  {c.validationPassed && c.status !== "PUBLISHED" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handlePublish(c.id, false)}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                    >
                      Approve & Publish
                    </button>
                  )}
                  {c.status === "PENDING_APPROVAL" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleReview(c.id, "REJECT")}
                      className="rounded-lg border border-danger/40 px-2.5 py-1.5 font-semibold text-danger"
                    >
                      Reject
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Candidate Preview Modal */}
      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-border bg-surface-solid p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                  <span className="rounded-md bg-accent-soft px-2 py-0.5 text-accent">
                    SkillDrillCode Original Variant
                  </span>
                  <span className="rounded-md border border-border px-2 py-0.5 text-foreground">
                    {preview.primarySubject} · {preview.finalDifficulty}
                  </span>
                  <span className="text-muted">
                    Provider: {preview.providerUsed ?? "fallback"} ({preview.modelUsed ?? "template"})
                  </span>
                </div>
                <h2 className="mt-2 text-xl font-bold text-foreground">{preview.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="rounded-lg border border-border px-3 py-1 text-xs font-semibold text-foreground"
              >
                Close
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs leading-relaxed">
              <MarkdownRenderer
                content={preview.statement}
                className="space-y-2 text-xs leading-relaxed text-foreground"
              />

              <div className="rounded-xl border border-border bg-background p-3">
                <div>
                  <strong className="text-foreground">Difficulty Rationale: </strong>
                  <span className="text-muted">{preview.difficultyReason}</span>
                </div>
                <div className="mt-1">
                  <strong className="text-foreground">Originality: </strong>
                  <span className="text-muted">
                    {(preview.originalityScore * 100).toFixed(0)}% ({preview.similarityFlag})
                  </span>
                </div>
              </div>

              {preview.editorial && (
                <div className="rounded-xl border border-border bg-background p-3">
                  <strong className="text-foreground">Editorial:</strong>
                  <MarkdownRenderer
                    content={preview.editorial}
                    className="mt-1 space-y-2 text-xs leading-relaxed text-muted"
                  />
                </div>
              )}

              {preview.validationPassed && preview.status !== "PUBLISHED" && (
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleReview(preview.id, "REJECT")}
                    className="rounded-xl border border-danger/40 px-4 py-2 text-xs font-semibold text-danger"
                  >
                    Reject
                  </button>
                  {preview.primarySubject === "DSA" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handlePublish(preview.id, true)}
                      className="rounded-xl border border-accent bg-accent-soft px-4 py-2 text-xs font-semibold text-accent hover:bg-accent hover:text-white"
                    >
                      Approve & Publish as Today&apos;s Daily
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handlePublish(preview.id, false)}
                    className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Single-Click Approve & Publish
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
