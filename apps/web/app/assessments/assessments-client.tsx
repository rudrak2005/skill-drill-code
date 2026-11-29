"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface BankQuestionItem {
  id: string;
  questionType: "DSA" | "SQL";
  slug: string;
  title: string;
  difficulty: string;
  topics: string[];
  defaultPoints: number;
  defaultEstimatedMinutes: number;
}

interface BuilderQuestion {
  questionType: "DSA" | "SQL";
  problemId?: string | null;
  sqlChallengeId?: string | null;
  title: string;
  slug: string;
  difficulty: string;
  topics: string[];
  points: number;
  estimatedMinutes: number;
}

interface DistributionSummary {
  totalQuestions: number;
  totalPoints: number;
  estimatedTotalMinutes: number;
  byDifficulty: Array<{ difficulty: string; count: number; percent: number }>;
  byTopic: Array<{ topic: string; count: number; percent: number }>;
  byType: Array<{ questionType: string; count: number; percent: number }>;
}

interface AssessmentSummary {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  durationMinutes: number;
  status: string;
  totalPoints: number;
  questionCount: number;
  updatedAt: string;
}

function displayLabel(val: string): string {
  return val.charAt(0) + val.slice(1).toLowerCase();
}

export function AssessmentsClient() {
  const [bank, setBank] = useState<BankQuestionItem[]>([]);
  const [assessments, setAssessments] = useState<AssessmentSummary[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Builder form state
  const [title, setTitle] = useState("Full Stack Screening Assessment");
  const [description, setDescription] = useState(
    "Balanced coding and SQL assessment evaluating core data structures and query accuracy."
  );
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [status, setStatus] = useState<"DRAFT" | "READY">("DRAFT");
  const [selectedQuestions, setSelectedQuestions] = useState<BuilderQuestion[]>([]);

  // Bank filter state
  const [bankSearch, setBankSearch] = useState("");
  const [bankType, setBankType] = useState<"ALL" | "DSA" | "SQL">("ALL");

  // UI state
  const [viewMode, setViewMode] = useState<"builder" | "controls" | "results" | "preview">("builder");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [autoSelecting, setAutoSelecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Day 53 Results & Analytics state
  const [resultsData, setResultsData] = useState<{
    analytics: {
      totalAttempts: number;
      submittedCount: number;
      averageScore: number;
      highestScore: number;
      lowestScore: number;
      passRatePercent: number;
      averageTabSwitches: number;
    };
    candidateReports: Array<{
      attemptId: string;
      candidateEmail: string;
      candidateUsername: string;
      attemptNumber: number;
      status: string;
      gradingStatus: string;
      autoScore: number;
      manualScore: number;
      totalScore: number;
      maxPossibleScore: number;
      percentage: number;
      tabSwitchCount: number;
      reviewerNote: string | null;
      submittedAt: string | null;
    }>;
  } | null>(null);
  const [loadingResults, setLoadingResults] = useState(false);
  const [gradingAttemptId, setGradingAttemptId] = useState<string | null>(null);
  const [manualScoreInput, setManualScoreInput] = useState<number>(0);
  const [reviewerNoteInput, setReviewerNoteInput] = useState<string>("");

  // Day 52 Controls & Invitations state
  const [visibility, setVisibility] = useState<"PRIVATE" | "INVITE_ONLY" | "PUBLIC">("PRIVATE");
  const [maxAttempts, setMaxAttempts] = useState<number>(1);
  const [startsAt, setStartsAt] = useState<string>("");
  const [endsAt, setEndsAt] = useState<string>("");
  const [allowedLanguages, setAllowedLanguages] = useState<string[]>([
    "python",
    "javascript",
    "cpp",
    "java",
    "sql",
  ]);
  const [disableCopyPaste, setDisableCopyPaste] = useState(false);
  const [customInputEnabled, setCustomInputEnabled] = useState(true);
  const [tabSwitchLimit, setTabSwitchLimit] = useState(3);
  const [strictTimeLimitMs, setStrictTimeLimitMs] = useState(2000);
  const [savingControls, setSavingControls] = useState(false);

  const [invitations, setInvitations] = useState<
    Array<{ id: string; email: string; inviteToken: string; status: string }>
  >([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [sendingInvite, setSendingInvite] = useState(false);
  const [accessCheckResult, setAccessCheckResult] = useState<{
    allowed: boolean;
    reasonCode: string;
    message: string;
  } | null>(null);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bankRes, listRes] = await Promise.all([
        fetch(`${API_BASE_URL}/assessments/question-bank`, {
          credentials: "include",
          cache: "no-store",
        }),
        fetch(`${API_BASE_URL}/assessments`, {
          credentials: "include",
          cache: "no-store",
        }),
      ]);

      if (bankRes.status === 401 || listRes.status === 401) {
        throw new Error("Please log in to use the Assessment Builder.");
      }
      if (!bankRes.ok || !listRes.ok) {
        throw new Error("Failed to load Assessment Builder data.");
      }

      const bankRaw = await bankRes.json();
      const listRaw = await listRes.json();

      setBank((bankRaw?.data ?? bankRaw)?.questions ?? []);
      setAssessments((listRaw?.data ?? listRaw)?.assessments ?? []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load Assessment Builder.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  const loadAssessmentIntoBuilder = async (id: string) => {
    setSaveMessage(null);
    try {
      const res = await fetch(`${API_BASE_URL}/assessments/${encodeURIComponent(id)}`, {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed to load assessment.");
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      const a = payload?.assessment;
      if (!a) return;

      setEditingId(a.id);
      setTitle(a.title);
      setDescription(a.description || "");
      setDurationMinutes(a.durationMinutes);
      setStatus(a.status === "READY" ? "READY" : "DRAFT");
      setSelectedQuestions(
        (a.questions || []).map((q: any) => ({
          questionType: q.questionType,
          problemId: q.problemId,
          sqlChallengeId: q.sqlChallengeId,
          title: q.title,
          slug: q.slug,
          difficulty: q.difficulty,
          topics: q.topics || [],
          points: q.points,
          estimatedMinutes: q.estimatedMinutes,
        }))
      );
      if (a.controls) {
        setVisibility(a.controls.visibility || "PRIVATE");
        setMaxAttempts(a.controls.maxAttempts ?? 1);
        setStartsAt(a.controls.startsAt ? String(a.controls.startsAt).slice(0, 16) : "");
        setEndsAt(a.controls.endsAt ? String(a.controls.endsAt).slice(0, 16) : "");
        setAllowedLanguages(
          a.controls.allowedLanguages || ["python", "javascript", "cpp", "java", "sql"]
        );
        const er = a.controls.executionRestrictions || {};
        setDisableCopyPaste(Boolean(er.disableCopyPaste));
        setCustomInputEnabled(er.customInputEnabled !== false);
        setTabSwitchLimit(er.tabSwitchLimit ?? 3);
        setStrictTimeLimitMs(er.strictTimeLimitMs ?? 2000);
      }
      setAccessCheckResult(null);
      void loadInvitations(a.id);
      setViewMode("builder");
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Unable to load assessment.");
    }
  };

  const loadInvitations = async (assessmentId: string) => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/assessments/${encodeURIComponent(assessmentId)}/invitations`,
        { credentials: "include", cache: "no-store" }
      );
      if (res.ok) {
        const raw = await res.json();
        setInvitations((raw?.data ?? raw)?.invitations ?? []);
      }
    } catch {
      // ignore
    }
  };

  const handleSaveControls = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId || savingControls) return;
    setSavingControls(true);
    setSaveMessage(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/assessments/${encodeURIComponent(editingId)}/controls`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            visibility,
            maxAttempts,
            startsAt: startsAt ? new Date(startsAt).toISOString() : null,
            endsAt: endsAt ? new Date(endsAt).toISOString() : null,
            allowedLanguages,
            executionRestrictions: {
              disableCopyPaste,
              customInputEnabled,
              tabSwitchLimit,
              strictTimeLimitMs,
            },
          }),
        }
      );
      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.message || `Failed to save controls (${res.status})`);
      }
      setSaveMessage("Assessment controls updated successfully.");
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to save controls.");
    } finally {
      setSavingControls(false);
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId || !inviteEmail.trim() || sendingInvite) return;
    setSendingInvite(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/assessments/${encodeURIComponent(editingId)}/invitations`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: inviteEmail.trim() }),
        }
      );
      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.message || "Failed to create invitation.");
      }
      setInviteEmail("");
      void loadInvitations(editingId);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to invite candidate.");
    } finally {
      setSendingInvite(false);
    }
  };

  const handleRevokeInvite = async (invitationId: string) => {
    if (!editingId) return;
    const res = await fetch(
      `${API_BASE_URL}/assessments/${encodeURIComponent(editingId)}/invitations/${encodeURIComponent(invitationId)}/revoke`,
      { method: "POST", credentials: "include" }
    );
    if (res.ok) {
      void loadInvitations(editingId);
    }
  };

  const handleTestAccess = async () => {
    if (!editingId) return;
    const res = await fetch(
      `${API_BASE_URL}/assessments/${encodeURIComponent(editingId)}/access`,
      { credentials: "include", cache: "no-store" }
    );
    if (res.ok) {
      const raw = await res.json();
      setAccessCheckResult(raw?.data ?? raw);
    }
  };

  const toggleLanguage = (lang: string) => {
    setAllowedLanguages((prev) =>
      prev.includes(lang)
        ? prev.length > 1
          ? prev.filter((l) => l !== lang)
          : prev
        : [...prev, lang]
    );
  };

  const loadResults = async (assessmentId: string) => {
    setLoadingResults(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/assessments/${encodeURIComponent(assessmentId)}/results`,
        { credentials: "include", cache: "no-store" }
      );
      if (res.ok) {
        const raw = await res.json();
        setResultsData(raw?.data ?? raw);
      }
    } finally {
      setLoadingResults(false);
    }
  };

  const handleSaveManualGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId || !gradingAttemptId) return;
    const res = await fetch(
      `${API_BASE_URL}/assessments/${encodeURIComponent(editingId)}/attempts/${encodeURIComponent(gradingAttemptId)}/grade`,
      {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          manualScore: manualScoreInput,
          reviewerNote: reviewerNoteInput,
        }),
      }
    );
    if (res.ok) {
      setGradingAttemptId(null);
      void loadResults(editingId);
    }
  };

  const handleExportResults = async (format: "csv" | "json") => {
    if (!editingId) return;
    const res = await fetch(
      `${API_BASE_URL}/assessments/${encodeURIComponent(editingId)}/results/export?format=${format}`,
      { credentials: "include", cache: "no-store" }
    );
    if (!res.ok) return;
    const raw = await res.json();
    const payload = raw?.data ?? raw;
    if (!payload?.content) return;

    const blob = new Blob([payload.content], {
      type: format === "csv" ? "text/csv;charset=utf-8;" : "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = payload.filename || `assessment-results.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSimulateSampleSubmission = async () => {
    if (!editingId) return;
    const detailRes = await fetch(
      `${API_BASE_URL}/assessments/${encodeURIComponent(editingId)}`,
      { credentials: "include", cache: "no-store" }
    );
    if (!detailRes.ok) return;
    const detailRaw = await detailRes.json();
    const questions = ((detailRaw?.data ?? detailRaw)?.assessment?.questions ?? []) as Array<{
      id: string;
    }>;

    const startRes = await fetch(
      `${API_BASE_URL}/assessments/${encodeURIComponent(editingId)}/start`,
      { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) }
    );
    if (!startRes.ok) {
      const err = await startRes.json().catch(() => null);
      alert(err?.message || "Cannot start attempt under current controls.");
      return;
    }
    const startRaw = await startRes.json();
    const attemptId = (startRaw?.data ?? startRaw)?.attempt?.id;
    if (!attemptId) return;

    await fetch(
      `${API_BASE_URL}/assessments/${encodeURIComponent(editingId)}/attempts/${encodeURIComponent(attemptId)}/submit`,
      {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tabSwitchCount: 1,
          answers: questions.map((q, idx) => ({
            questionId: q.id,
            passedCases: idx === 0 ? 5 : 3,
            totalCases: 5,
            language: "python",
          })),
        }),
      }
    );
    void loadResults(editingId);
  };

  const startNewAssessment = () => {
    setEditingId(null);
    setTitle("New Technical Assessment");
    setDescription("");
    setDurationMinutes(60);
    setStatus("DRAFT");
    setSelectedQuestions([]);
    setSaveMessage(null);
    setViewMode("builder");
  };

  const addQuestionFromBank = (item: BankQuestionItem) => {
    const alreadyAdded = selectedQuestions.some((q) =>
      item.questionType === "DSA"
        ? q.problemId === item.id
        : q.sqlChallengeId === item.id
    );
    if (alreadyAdded) return;

    setSelectedQuestions((prev) => [
      ...prev,
      {
        questionType: item.questionType,
        problemId: item.questionType === "DSA" ? item.id : null,
        sqlChallengeId: item.questionType === "SQL" ? item.id : null,
        title: item.title,
        slug: item.slug,
        difficulty: item.difficulty,
        topics: item.topics,
        points: item.defaultPoints,
        estimatedMinutes: item.defaultEstimatedMinutes,
      },
    ]);
  };

  const removeQuestionAt = (index: number) => {
    setSelectedQuestions((prev) => prev.filter((_, idx) => idx !== index));
  };

  const moveQuestion = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= selectedQuestions.length) return;
    setSelectedQuestions((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const updateQuestionPoints = (index: number, points: number) => {
    setSelectedQuestions((prev) =>
      prev.map((q, idx) => (idx === index ? { ...q, points: Math.max(10, points || 0) } : q))
    );
  };

  const handleAutoSelect = async () => {
    setAutoSelecting(true);
    setSaveMessage(null);
    try {
      const res = await fetch(`${API_BASE_URL}/assessments/auto-select`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          count: 3,
          difficultyMix: { ROOKIE: 1, CORE: 1, ELITE: 1 },
          includeSql: true,
        }),
      });
      if (!res.ok) throw new Error("Auto-select failed.");
      const raw = await res.json();
      const selected = ((raw?.data ?? raw)?.selected ?? []) as BankQuestionItem[];

      setSelectedQuestions(
        selected.map((item) => ({
          questionType: item.questionType,
          problemId: item.questionType === "DSA" ? item.id : null,
          sqlChallengeId: item.questionType === "SQL" ? item.id : null,
          title: item.title,
          slug: item.slug,
          difficulty: item.difficulty,
          topics: item.topics,
          points: item.defaultPoints,
          estimatedMinutes: item.defaultEstimatedMinutes,
        }))
      );
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Auto-select failed.");
    } finally {
      setAutoSelecting(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    setSaveMessage(null);

    const payload = {
      title: title.trim(),
      description: description.trim(),
      durationMinutes,
      status,
      questions: selectedQuestions.map((q) => ({
        questionType: q.questionType,
        problemId: q.problemId ?? undefined,
        sqlChallengeId: q.sqlChallengeId ?? undefined,
        points: q.points,
        estimatedMinutes: q.estimatedMinutes,
      })),
    };

    try {
      const url = editingId
        ? `${API_BASE_URL}/assessments/${encodeURIComponent(editingId)}`
        : `${API_BASE_URL}/assessments`;
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error(`Failed to save assessment (${res.status})`);
      }

      const raw = await res.json();
      const saved = (raw?.data ?? raw)?.assessment;
      if (saved?.id) {
        setEditingId(saved.id);
      }
      setSaveMessage(
        editingId ? "Assessment updated successfully." : "Assessment created successfully."
      );
      void loadInitialData();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to save assessment.");
    } finally {
      setSaving(false);
    }
  };

  const distribution: DistributionSummary = useMemo(() => {
    const totalQuestions = selectedQuestions.length;
    const totalPoints = selectedQuestions.reduce((sum, q) => sum + (q.points || 0), 0);
    const estimatedTotalMinutes = selectedQuestions.reduce(
      (sum, q) => sum + (q.estimatedMinutes || 0),
      0
    );

    const diffMap = new Map<string, number>();
    const topicMap = new Map<string, number>();
    const typeMap = new Map<string, number>();

    for (const q of selectedQuestions) {
      diffMap.set(q.difficulty, (diffMap.get(q.difficulty) || 0) + 1);
      typeMap.set(q.questionType, (typeMap.get(q.questionType) || 0) + 1);
      const qTopics = q.topics.length > 0 ? q.topics : ["general"];
      for (const t of qTopics) {
        topicMap.set(t, (topicMap.get(t) || 0) + 1);
      }
    }

    const pct = (c: number) => (totalQuestions > 0 ? Math.round((c / totalQuestions) * 100) : 0);

    return {
      totalQuestions,
      totalPoints,
      estimatedTotalMinutes,
      byDifficulty: Array.from(diffMap.entries()).map(([difficulty, count]) => ({
        difficulty,
        count,
        percent: pct(count),
      })),
      byTopic: Array.from(topicMap.entries())
        .map(([topic, count]) => ({ topic, count, percent: pct(count) }))
        .sort((a, b) => b.count - a.count),
      byType: Array.from(typeMap.entries()).map(([questionType, count]) => ({
        questionType,
        count,
        percent: pct(count),
      })),
    };
  }, [selectedQuestions]);

  const filteredBank = useMemo(() => {
    const query = bankSearch.trim().toLowerCase();
    return bank.filter((item) => {
      if (bankType !== "ALL" && item.questionType !== bankType) return false;
      if (!query) return true;
      return (
        item.title.toLowerCase().includes(query) ||
        item.difficulty.toLowerCase().includes(query) ||
        item.topics.some((t) => t.toLowerCase().includes(query))
      );
    });
  }, [bank, bankSearch, bankType]);

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl space-y-6">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-surface-muted" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl border border-border bg-surface lg:col-span-4" />
          <div className="h-96 animate-pulse rounded-2xl border border-border bg-surface lg:col-span-8" />
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto max-w-6xl space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Assessment Builder
        </h1>
        <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/5 p-6">
          <p className="font-semibold text-foreground">Unable to load Assessment Builder</p>
          <p className="mt-2 text-sm text-muted">{error}</p>
          {error.toLowerCase().includes("log in") ? (
            <Link
              href="/login"
              className="mt-4 inline-flex rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white"
            >
              Log in
            </Link>
          ) : (
            <button
              onClick={() => void loadInitialData()}
              className="mt-4 inline-flex rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold hover:bg-surface-muted"
            >
              Try again
            </button>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Assessment Builder
          </h1>
          <p className="mt-1 text-sm text-muted">
            Select DSA and SQL questions, balance topic & difficulty distribution, set duration, and preview.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode("builder")}
            className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
              viewMode === "builder"
                ? "border-accent bg-accent-soft text-accent"
                : "border-border bg-surface text-foreground hover:bg-surface-muted"
            }`}
          >
            Builder
          </button>
          <button
            type="button"
            disabled={!editingId}
            onClick={() => setViewMode("controls")}
            title={!editingId ? "Save the assessment first to configure controls" : ""}
            className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition disabled:opacity-40 ${
              viewMode === "controls"
                ? "border-accent bg-accent-soft text-accent"
                : "border-border bg-surface text-foreground hover:bg-surface-muted"
            }`}
          >
            Controls & invites
          </button>
          <button
            type="button"
            disabled={!editingId}
            onClick={() => {
              setViewMode("results");
              if (editingId) void loadResults(editingId);
            }}
            title={!editingId ? "Save the assessment first to view results" : ""}
            className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition disabled:opacity-40 ${
              viewMode === "results"
                ? "border-accent bg-accent-soft text-accent"
                : "border-border bg-surface text-foreground hover:bg-surface-muted"
            }`}
          >
            Results & analytics
          </button>
          <button
            type="button"
            onClick={() => setViewMode("preview")}
            className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
              viewMode === "preview"
                ? "border-accent bg-accent-soft text-accent"
                : "border-border bg-surface text-foreground hover:bg-surface-muted"
            }`}
          >
            Preview
          </button>
          <button
            type="button"
            onClick={startNewAssessment}
            className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
          >
            + New assessment
          </button>
        </div>
      </header>

      {saveMessage && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-300">
          ✓ {saveMessage}
        </div>
      )}

      {viewMode === "results" && editingId ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Assessment results & analytics</h2>
              <p className="text-xs text-muted">Auto-graded scores, manual rubric adjustments, and CSV/JSON export.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSimulateSampleSubmission()}
                className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
              >
                Simulate candidate submission
              </button>
              <button
                type="button"
                onClick={() => void handleExportResults("csv")}
                className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
              >
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => void handleExportResults("json")}
                className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
              >
                Export JSON
              </button>
            </div>
          </div>

          {loadingResults || !resultsData ? (
            <div className="h-48 animate-pulse rounded-2xl border border-border bg-surface" />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
                  <p className="text-xs font-medium text-muted">Submitted attempts</p>
                  <p className="mt-2 text-3xl font-bold tabular-nums text-foreground">
                    {resultsData.analytics.submittedCount}
                  </p>
                  <p className="mt-1 text-xs text-muted">of {resultsData.analytics.totalAttempts} started</p>
                </article>
                <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
                  <p className="text-xs font-medium text-muted">Average score</p>
                  <p className="mt-2 text-3xl font-bold tabular-nums text-foreground">
                    {resultsData.analytics.averageScore}
                  </p>
                  <p className="mt-1 text-xs text-muted">High: {resultsData.analytics.highestScore}</p>
                </article>
                <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
                  <p className="text-xs font-medium text-muted">Pass rate (&ge;60%)</p>
                  <p className="mt-2 text-3xl font-bold tabular-nums text-foreground">
                    {resultsData.analytics.passRatePercent}%
                  </p>
                  <p className="mt-1 text-xs text-muted">Low: {resultsData.analytics.lowestScore}</p>
                </article>
                <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
                  <p className="text-xs font-medium text-muted">Avg tab switches</p>
                  <p className="mt-2 text-3xl font-bold tabular-nums text-foreground">
                    {resultsData.analytics.averageTabSwitches}
                  </p>
                  <p className="mt-1 text-xs text-muted">Proctoring telemetry</p>
                </article>
              </div>

              <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm space-y-4">
                <h3 className="text-base font-semibold text-foreground">Candidate reports</h3>
                {resultsData.candidateReports.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted">
                    No candidate attempts yet. Click &quot;Simulate candidate submission&quot; to test grading & export.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-border text-muted">
                        <tr>
                          <th className="py-2 pr-4 font-semibold">Candidate</th>
                          <th className="py-2 pr-4 font-semibold">Attempt</th>
                          <th className="py-2 pr-4 font-semibold">Grading</th>
                          <th className="py-2 pr-4 font-semibold">Auto</th>
                          <th className="py-2 pr-4 font-semibold">Manual</th>
                          <th className="py-2 pr-4 font-semibold">Total</th>
                          <th className="py-2 pr-4 font-semibold">Tabs</th>
                          <th className="py-2 font-semibold">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {resultsData.candidateReports.map((rep) => (
                          <tr key={rep.attemptId}>
                            <td className="py-3 pr-4 font-medium text-foreground">{rep.candidateEmail}</td>
                            <td className="py-3 pr-4 text-muted">#{rep.attemptNumber}</td>
                            <td className="py-3 pr-4">
                              <span className="rounded-full border border-border bg-surface-muted px-2 py-0.5 text-[11px] text-muted">
                                {rep.gradingStatus}
                              </span>
                            </td>
                            <td className="py-3 pr-4 tabular-nums text-foreground">{rep.autoScore}</td>
                            <td className="py-3 pr-4 tabular-nums text-foreground">{rep.manualScore}</td>
                            <td className="py-3 pr-4 font-semibold tabular-nums text-foreground">
                              {rep.totalScore} / {rep.maxPossibleScore} ({rep.percentage}%)
                            </td>
                            <td className="py-3 pr-4 tabular-nums text-muted">{rep.tabSwitchCount}</td>
                            <td className="py-3">
                              <button
                                type="button"
                                onClick={() => {
                                  setGradingAttemptId(rep.attemptId);
                                  setManualScoreInput(rep.manualScore);
                                  setReviewerNoteInput(rep.reviewerNote || "");
                                }}
                                className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface-muted"
                              >
                                Manual grade
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {gradingAttemptId && (
                  <form onSubmit={handleSaveManualGrade} className="mt-4 rounded-xl border border-border bg-background/50 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-foreground">Manual rubric adjustment</h4>
                      <button
                        type="button"
                        onClick={() => setGradingAttemptId(null)}
                        className="text-xs text-muted hover:text-foreground"
                      >
                        Cancel
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="block text-xs text-muted mb-1">Manual score adjustment (+/-)</label>
                        <input
                          type="number"
                          value={manualScoreInput}
                          onChange={(e) => setManualScoreInput(Number(e.target.value) || 0)}
                          className="h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs text-foreground outline-none focus:border-accent"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs text-muted mb-1">Reviewer note</label>
                        <input
                          type="text"
                          value={reviewerNoteInput}
                          onChange={(e) => setReviewerNoteInput(e.target.value)}
                          placeholder="e.g. Clean code structure (+15 bonus)"
                          className="h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs text-foreground outline-none focus:border-accent"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="rounded-xl bg-accent px-4 py-1.5 text-xs font-semibold text-white hover:brightness-110"
                      >
                        Save grade
                      </button>
                    </div>
                  </form>
                )}
              </section>
            </>
          )}
        </div>
      ) : viewMode === "controls" && editingId ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <form onSubmit={handleSaveControls} className="space-y-6 lg:col-span-7">
            <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm space-y-4">
              <div className="border-b border-border pb-3">
                <h2 className="text-base font-semibold text-foreground">Access & scheduling controls</h2>
                <p className="text-xs text-muted">Configure visibility, attempt limits, and start/end windows.</p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Visibility</label>
                  <select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as any)}
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-accent"
                  >
                    <option value="PRIVATE">Private (Author only)</option>
                    <option value="INVITE_ONLY">Invite Only (Email / Token)</option>
                    <option value="PUBLIC">Public (Any logged-in user)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Max attempts</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={maxAttempts}
                    onChange={(e) => setMaxAttempts(Math.max(1, Number(e.target.value) || 1))}
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Start window (optional)</label>
                  <input
                    type="datetime-local"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">End window (optional)</label>
                  <input
                    type="datetime-local"
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-accent"
                  />
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm space-y-4">
              <div className="border-b border-border pb-3">
                <h2 className="text-base font-semibold text-foreground">Language & execution restrictions</h2>
                <p className="text-xs text-muted">Enforce allowed runtimes and proctoring/execution limits.</p>
              </div>

              <div>
                <p className="text-xs font-semibold text-muted mb-2">Allowed languages</p>
                <div className="flex flex-wrap gap-2">
                  {["python", "javascript", "cpp", "java", "sql"].map((lang) => {
                    const active = allowedLanguages.includes(lang);
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => toggleLanguage(lang)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                          active
                            ? "border-accent bg-accent text-white"
                            : "border-border bg-background text-muted hover:bg-surface-muted"
                        }`}
                      >
                        {lang.toUpperCase()}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
                <label className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={disableCopyPaste}
                    onChange={(e) => setDisableCopyPaste(e.target.checked)}
                    className="size-4 rounded border-border text-accent focus:ring-accent"
                  />
                  <span>Disable copy / paste in editor</span>
                </label>

                <label className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={customInputEnabled}
                    onChange={(e) => setCustomInputEnabled(e.target.checked)}
                    className="size-4 rounded border-border text-accent focus:ring-accent"
                  />
                  <span>Allow custom test input</span>
                </label>

                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Tab-switch warning limit</label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={tabSwitchLimit}
                    onChange={(e) => setTabSwitchLimit(Number(e.target.value) || 0)}
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Execution time limit (ms)</label>
                  <input
                    type="number"
                    min={500}
                    max={10000}
                    step={250}
                    value={strictTimeLimitMs}
                    onChange={(e) => setStrictTimeLimitMs(Number(e.target.value) || 2000)}
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-border">
                <button
                  type="submit"
                  disabled={savingControls}
                  className="rounded-xl bg-accent px-5 py-2 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
                >
                  {savingControls ? "Saving…" : "Save controls"}
                </button>
              </div>
            </section>
          </form>

          {/* Right Column: Invitations & Access Verification */}
          <div className="space-y-6 lg:col-span-5">
            <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm space-y-4">
              <div>
                <h2 className="text-base font-semibold text-foreground">Candidate invitations</h2>
                <p className="text-xs text-muted">Issue or revoke invite tokens for INVITE_ONLY assessments.</p>
              </div>

              <form onSubmit={handleSendInvite} className="flex gap-2">
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="candidate@company.com"
                  className="h-10 flex-1 rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-accent"
                />
                <button
                  type="submit"
                  disabled={sendingInvite}
                  className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
                >
                  {sendingInvite ? "Sending…" : "Invite"}
                </button>
              </form>

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {invitations.length === 0 ? (
                  <p className="text-xs text-muted">No invitations issued yet.</p>
                ) : (
                  invitations.map((inv) => (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background/40 p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-foreground truncate">{inv.email}</p>
                        <p className="mt-0.5 text-[11px] text-muted truncate">
                          {inv.status} · Token: {inv.inviteToken.slice(0, 10)}…
                        </p>
                      </div>
                      {inv.status !== "REVOKED" && (
                        <button
                          type="button"
                          onClick={() => void handleRevokeInvite(inv.id)}
                          className="rounded-lg border border-border px-2.5 py-1 text-xs text-muted hover:bg-surface-muted"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">Verify access window</h2>
                <button
                  type="button"
                  onClick={() => void handleTestAccess()}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                >
                  Check eligibility
                </button>
              </div>
              {accessCheckResult && (
                <div className="rounded-xl border border-border bg-background/50 p-3 text-xs">
                  <p className="font-semibold text-foreground">
                    {accessCheckResult.allowed ? "✓ Allowed" : "Blocked"} ({accessCheckResult.reasonCode})
                  </p>
                  <p className="mt-1 text-muted">{accessCheckResult.message}</p>
                </div>
              )}
            </section>
          </div>
        </div>
      ) : viewMode === "preview" ? (
        /* Candidate Preview View */
        <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm space-y-6">
          <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <span className="inline-flex rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-muted">
                Candidate preview
              </span>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                {title || "Untitled Assessment"}
              </h2>
              {description && <p className="mt-1 text-sm text-muted">{description}</p>}
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="rounded-xl border border-border bg-background/60 px-4 py-2.5">
                <p className="text-xs text-muted">Duration</p>
                <p className="text-base font-bold tabular-nums text-foreground">{durationMinutes} min</p>
              </div>
              <div className="rounded-xl border border-border bg-background/60 px-4 py-2.5">
                <p className="text-xs text-muted">Total points</p>
                <p className="text-base font-bold tabular-nums text-foreground">{distribution.totalPoints}</p>
              </div>
              <div className="rounded-xl border border-border bg-background/60 px-4 py-2.5">
                <p className="text-xs text-muted">Questions</p>
                <p className="text-base font-bold tabular-nums text-foreground">{distribution.totalQuestions}</p>
              </div>
            </div>
          </div>

          {selectedQuestions.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">
              No questions added yet. Switch back to the builder to add questions.
            </p>
          ) : (
            <div className="space-y-3">
              {selectedQuestions.map((q, idx) => (
                <div
                  key={`${q.questionType}-${q.slug}`}
                  className="flex flex-col gap-2 rounded-xl border border-border bg-background/40 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-muted">Q{idx + 1}</span>
                      <span className="text-sm font-semibold text-foreground">{q.title}</span>
                      <span className="rounded-full border border-border bg-surface-muted px-2 py-0.5 text-xs text-muted">
                        {q.questionType}
                      </span>
                      <span className="rounded-full border border-border bg-surface-muted px-2 py-0.5 text-xs text-muted">
                        {displayLabel(q.difficulty)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-muted">
                    <span>~{q.estimatedMinutes} min</span>
                    <span className="font-semibold text-foreground">{q.points} pts</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        /* Builder Workspace */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Left Column: Saved Assessments + Question Bank */}
          <div className="space-y-6 lg:col-span-5">
            {/* Saved Assessments */}
            <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">Your assessments</h2>
                <span className="text-xs text-muted">{assessments.length} saved</span>
              </div>

              {assessments.length === 0 ? (
                <p className="text-xs text-muted">No assessments saved yet. Create your first one on the right.</p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {assessments.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => void loadAssessmentIntoBuilder(a.id)}
                      className={`w-full text-left rounded-xl border p-3 transition ${
                        editingId === a.id
                          ? "border-accent bg-accent-soft/40"
                          : "border-border bg-background/40 hover:bg-surface-muted/60"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground truncate">{a.title}</span>
                        <span className="rounded-full border border-border bg-surface-muted px-2 py-0.5 text-[11px] text-muted">
                          {a.status}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-muted">
                        {a.questionCount} questions · {a.durationMinutes} min · {a.totalPoints} pts
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Question Bank */}
            <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-foreground">Question bank</h2>
                  <p className="text-xs text-muted">{filteredBank.length} available</p>
                </div>
                <button
                  type="button"
                  disabled={autoSelecting}
                  onClick={() => void handleAutoSelect()}
                  className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground transition hover:bg-surface-muted disabled:opacity-50"
                >
                  {autoSelecting ? "Selecting…" : "Auto-balance 3"}
                </button>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="search"
                  value={bankSearch}
                  onChange={(e) => setBankSearch(e.target.value)}
                  placeholder="Search title, topic, difficulty..."
                  className="h-9 flex-1 rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-accent"
                />
                <select
                  value={bankType}
                  onChange={(e) => setBankType(e.target.value as any)}
                  className="h-9 rounded-xl border border-border bg-background px-2.5 text-xs text-foreground outline-none focus:border-accent"
                >
                  <option value="ALL">All types</option>
                  <option value="DSA">DSA only</option>
                  <option value="SQL">SQL only</option>
                </select>
              </div>

              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {filteredBank.map((item) => {
                  const isAdded = selectedQuestions.some((q) =>
                    item.questionType === "DSA"
                      ? q.problemId === item.id
                      : q.sqlChallengeId === item.id
                  );

                  return (
                    <div
                      key={`${item.questionType}-${item.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/40 p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-md border border-border bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-muted">
                            {item.questionType}
                          </span>
                          <span className="text-xs font-semibold text-foreground truncate">
                            {item.title}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-muted truncate">
                          {displayLabel(item.difficulty)} · {item.topics.join(", ") || "general"}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={isAdded}
                        onClick={() => addQuestionFromBank(item)}
                        className="shrink-0 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground transition hover:bg-surface-muted disabled:opacity-40"
                      >
                        {isAdded ? "Added" : "+ Add"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right Column: Configuration, Selected Questions, Distribution */}
          <form onSubmit={handleSave} className="space-y-6 lg:col-span-7">
            {/* Metadata & Duration */}
            <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h2 className="text-base font-semibold text-foreground">
                  {editingId ? "Edit assessment" : "Assessment configuration"}
                </h2>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as "DRAFT" | "READY")}
                  className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground outline-none focus:border-accent"
                >
                  <option value="DRAFT">Draft</option>
                  <option value="READY">Ready</option>
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-muted mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">
                    Duration (minutes)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={300}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value) || 60)}
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background p-3 text-sm text-foreground outline-none focus:border-accent"
                />
              </div>
            </section>

            {/* Distribution Analytics */}
            <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-foreground">
                  Distribution & time budget
                </h2>
                <span className="text-xs text-muted">
                  Est. {distribution.estimatedTotalMinutes}m / {durationMinutes}m configured ·{" "}
                  <strong className="text-foreground">{distribution.totalPoints} pts</strong>
                </span>
              </div>

              {distribution.totalQuestions === 0 ? (
                <p className="text-xs text-muted">Add questions from the bank to inspect topic and difficulty balance.</p>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted">Difficulty mix</p>
                    {distribution.byDifficulty.map((d) => (
                      <div key={d.difficulty} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-foreground">{displayLabel(d.difficulty)}</span>
                          <span className="text-muted tabular-nums">
                            {d.count} ({d.percent}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className="h-full rounded-full bg-accent"
                            style={{ width: `${d.percent}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted">Topics covered</p>
                    <div className="flex flex-wrap gap-1.5">
                      {distribution.byTopic.map((t) => (
                        <span
                          key={t.topic}
                          className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-xs text-muted"
                        >
                          {t.topic} ({t.count})
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* Selected Questions Order */}
            <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-foreground">
                  Selected questions ({selectedQuestions.length})
                </h2>
              </div>

              {selectedQuestions.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted">
                  Select questions from the Question Bank or click &quot;Auto-balance 3&quot;.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {selectedQuestions.map((q, idx) => (
                    <div
                      key={`${q.questionType}-${q.slug}`}
                      className="flex flex-col gap-3 rounded-xl border border-border bg-background/40 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-muted">#{idx + 1}</span>
                          <span className="text-sm font-semibold text-foreground truncate">
                            {q.title}
                          </span>
                          <span className="rounded-full border border-border bg-surface-muted px-2 py-0.5 text-[11px] text-muted">
                            {q.questionType}
                          </span>
                          <span className="rounded-full border border-border bg-surface-muted px-2 py-0.5 text-[11px] text-muted">
                            {displayLabel(q.difficulty)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-1 text-xs text-muted">
                          <span>Pts:</span>
                          <input
                            type="number"
                            min={10}
                            step={10}
                            value={q.points}
                            onChange={(e) => updateQuestionPoints(idx, Number(e.target.value))}
                            className="h-8 w-16 rounded-lg border border-border bg-surface px-2 text-xs text-foreground outline-none focus:border-accent"
                          />
                        </label>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveQuestion(idx, -1)}
                          className="rounded-lg border border-border px-2 py-1 text-xs text-muted hover:bg-surface-muted disabled:opacity-30"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx === selectedQuestions.length - 1}
                          onClick={() => moveQuestion(idx, 1)}
                          className="rounded-lg border border-border px-2 py-1 text-xs text-muted hover:bg-surface-muted disabled:opacity-30"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => removeQuestionAt(idx)}
                          className="rounded-lg border border-border px-2.5 py-1 text-xs text-muted hover:bg-surface-muted"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end pt-2 border-t border-border">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
                >
                  {saving ? "Saving…" : editingId ? "Update assessment" : "Save assessment"}
                </button>
              </div>
            </section>
          </form>
        </div>
      )}
    </main>
  );
}
