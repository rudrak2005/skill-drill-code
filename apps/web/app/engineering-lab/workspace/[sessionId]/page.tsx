"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getEngineeringSession,
  listEngineeringChallenges,
  requestEngineeringAi,
  runEngineeringTests,
  saveEngineeringSession,
  submitEngineeringSession,
  type EngineeringChallengeSummary,
  type EngineeringProjectFile,
  type EngineeringSessionDetail,
} from "../../../../lib/engineering-api";
import {
  ANTIGRAVITY_DARK_THEME_NAME,
  ANTIGRAVITY_LIGHT_THEME_NAME,
  defineAntigravityMonacoTheme,
  type MonacoInstance,
} from "../../../../lib/monaco-theme";
import { useIsDarkTheme } from "../../../../lib/use-is-dark-theme";
import {
  FormatDocumentButton,
  type MonacoEditorActionHost,
} from "../../../../components/ui/format-document-button";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), { ssr: false });

export default function EngineeringWorkspacePage() {
  const params = useParams<{ sessionId: string }>();
  const router = useRouter();
  const isDarkTheme = useIsDarkTheme();
  const monacoRef = useRef<MonacoInstance | null>(null);
  const editorInstanceRef = useRef<MonacoEditorActionHost | null>(null);
  const [session, setSession] = useState<EngineeringSessionDetail | null>(null);
  const [catalog, setCatalog] = useState<EngineeringChallengeSummary[]>([]);
  const [totalChallenges, setTotalChallenges] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showProblemDetails, setShowProblemDetails] = useState(false);
  const [rightTab, setRightTab] = useState<"task" | "ai">("task");
  const [copyStatus, setCopyStatus] = useState("");
  const [isEditorFullscreen, setIsEditorFullscreen] = useState(false);
  const [files, setFiles] = useState<EngineeringProjectFile[]>([]);
  const [activePath, setActivePath] = useState<string>("");
  const [fileFilter, setFileFilter] = useState("");
  const [showDiff, setShowDiff] = useState(false);
  const [explanation, setExplanation] = useState("");
  const [saveState, setSaveState] = useState<"saved" | "saving" | "dirty">("saved");
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [terminalLogs, setTerminalLogs] = useState<string>("");
  const [testResults, setTestResults] = useState<
    Array<{ id: string; name: string; passed: boolean; message?: string }>
  >([]);
  const [aiMode, setAiMode] = useState<
    "EXPLAIN" | "DEBUG" | "HINT" | "REVIEW" | "OPTIMIZE" | "AGENT"
  >("EXPLAIN");
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [monacoFailed, setMonacoFailed] = useState(false);
  const [monacoMounted, setMonacoMounted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    monacoRef.current?.editor.setTheme(
      isDarkTheme ? ANTIGRAVITY_DARK_THEME_NAME : "light",
    );
  }, [isDarkTheme]);

  useEffect(() => {
    listEngineeringChallenges({ page: 1, limit: 50 })
      .then((res) => {
        setCatalog(res.items);
        setTotalChallenges(res.total);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (monacoMounted) return;
    const timer = setTimeout(() => {
      if (!monacoMounted) setMonacoFailed(true);
    }, 6000);
    return () => clearTimeout(timer);
  }, [monacoMounted]);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!params?.sessionId) return;
    let cancelled = false;
    getEngineeringSession(params.sessionId)
      .then((res) => {
        if (cancelled) return;
        setSession(res);
        const loadedFiles = Array.isArray(res.filesJson) ? res.filesJson : [];
        setFiles(loadedFiles);
        setActivePath(res.activeFilePath || loadedFiles[0]?.path || "");
        setExplanation(res.technicalExplanation ?? "");
        const lastExec = res.executions?.[0];
        if (lastExec) {
          setTestResults(lastExec.testResultsJson ?? []);
          setTerminalLogs(lastExec.stderrLog || lastExec.stdoutLog || "");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load workspace session.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [params?.sessionId]);

  const persistWorkspace = useCallback(
    async (
      nextFiles: EngineeringProjectFile[],
      nextActivePath: string,
      nextExplanation: string,
      snapshotLabel?: string,
    ) => {
      if (!session) return;
      setSaveState("saving");
      try {
        const updated = await saveEngineeringSession(session.id, {
          files: nextFiles,
          activeFilePath: nextActivePath,
          technicalExplanation: nextExplanation,
          snapshotLabel,
        });
        setSession((prev) =>
          prev
            ? {
                ...prev,
                gitDiffText: updated.gitDiffText,
                lastSavedAt: updated.lastSavedAt,
              }
            : prev,
        );
        setSaveState("saved");
      } catch (err) {
        setSaveState("dirty");
        setError(err instanceof Error ? err.message : "Autosave failed.");
      }
    },
    [session],
  );

  const scheduleAutosave = useCallback(
    (nextFiles: EngineeringProjectFile[], nextPath: string, nextExplanation: string) => {
      setSaveState("dirty");
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = setTimeout(() => {
        void persistWorkspace(nextFiles, nextPath, nextExplanation);
      }, 1500);
    },
    [persistWorkspace],
  );

  const activeFile = useMemo(
    () => files.find((f) => f.path === activePath) ?? files[0] ?? null,
    [files, activePath],
  );

  const filteredFiles = useMemo(() => {
    const q = fileFilter.trim().toLowerCase();
    return q ? files.filter((f) => f.path.toLowerCase().includes(q)) : files;
  }, [files, fileFilter]);

  const { prevSlug, nextSlug, challengeIndex } = useMemo(() => {
    const slug = session?.challenge.slug;
    if (!slug) return { prevSlug: null, nextSlug: null, challengeIndex: -1 };
    const idx = catalog.findIndex((c) => c.slug === slug);
    return {
      prevSlug: idx > 0 ? catalog[idx - 1]?.slug ?? null : null,
      nextSlug: idx >= 0 && idx < catalog.length - 1 ? catalog[idx + 1]?.slug ?? null : null,
      challengeIndex: idx,
    };
  }, [catalog, session?.challenge.slug]);

  function handleCodeChange(value: string | undefined) {
    if (!activeFile || activeFile.readOnly) return;
    const nextContent = value ?? "";
    const nextFiles = files.map((f) =>
      f.path === activeFile.path ? { ...f, content: nextContent } : f,
    );
    setFiles(nextFiles);
    scheduleAutosave(nextFiles, activeFile.path, explanation);
  }

  async function handleRunTests() {
    if (!session) return;
    setRunning(true);
    setError(null);
    try {
      await persistWorkspace(files, activePath, explanation);
      const res = await runEngineeringTests(session.id);
      setTestResults(res.execution.testResultsJson ?? []);
      setTerminalLogs(
        [res.execution.stdoutLog, res.execution.stderrLog].filter(Boolean).join("\n") ||
          `Execution status: ${res.execution.status}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Test execution failed.");
    } finally {
      setRunning(false);
    }
  }

  async function handleSubmit() {
    if (!session) return;
    setSubmitting(true);
    setError(null);
    try {
      await persistWorkspace(files, activePath, explanation, "Final Submission");
      const res = await submitEngineeringSession(session.id, explanation);
      setSession((prev) =>
        prev
          ? {
              ...prev,
              status: res.session.status,
              evaluation: res.evaluation,
            }
          : prev,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAskAi() {
    if (!session || !aiPrompt.trim()) return;
    setAiBusy(true);
    setError(null);
    try {
      const res = await requestEngineeringAi({
        sessionId: session.id,
        mode: aiMode,
        prompt: aiPrompt,
        activeFilePath: activeFile?.path,
      });
      setAiResponse(res.response);
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI request failed.");
    } finally {
      setAiBusy(false);
    }
  }

  if (!session) {
    return (
      <div className="p-6 text-sm text-muted">
        {error ? <span className="text-danger">{error}</span> : "Loading Engineering Workspace..."}
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-background">
      {/* Top Navigation Bar matching DSA & Simulation Arena */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-4 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/engineering-lab"
            className="rounded-full border border-border bg-surface-muted px-3.5 py-1.5 font-semibold text-foreground transition hover:border-accent"
          >
            ← All Challenges
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="rounded-full border border-accent/40 bg-accent-soft px-3.5 py-1.5 font-semibold text-accent transition hover:bg-accent hover:text-white"
          >
            ≡ Engineering Lab ({totalChallenges || catalog.length})
          </button>
          <button
            type="button"
            disabled={!prevSlug}
            onClick={() => prevSlug && router.push(`/engineering-lab/challenges/${prevSlug}`)}
            className="rounded-full border border-border bg-surface-muted px-3 py-1.5 font-semibold text-foreground transition hover:border-accent disabled:opacity-40"
          >
            ‹ Prev
          </button>
          <button
            type="button"
            disabled={!nextSlug}
            onClick={() => nextSlug && router.push(`/engineering-lab/challenges/${nextSlug}`)}
            className="rounded-full border border-border bg-surface-muted px-3 py-1.5 font-semibold text-foreground transition hover:border-accent disabled:opacity-40"
          >
            Next ›
          </button>
        </div>
        <span className="text-xs font-medium text-muted">
          {session.evaluation
            ? `Score: ${session.evaluation.totalScore}/100`
            : challengeIndex >= 0
              ? `Challenge ${challengeIndex + 1} of ${totalChallenges || catalog.length}`
              : session.status}
        </span>
      </div>

      {/* Challenge Switcher Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-full max-w-sm flex-col border-r border-border bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="text-sm font-bold text-foreground">
                Engineering Lab ({totalChallenges || catalog.length})
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-foreground"
              >
                Close
              </button>
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
              {catalog.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    router.push(`/engineering-lab/challenges/${item.slug}`);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                    item.slug === session.challenge.slug
                      ? "border-accent bg-accent-soft font-semibold text-accent"
                      : "border-border bg-background text-foreground hover:border-accent"
                  }`}
                >
                  <span className="truncate font-medium">{item.title}</span>
                  <span className="ml-2 shrink-0 text-[10px] text-muted">
                    {item.difficulty}
                  </span>
                </button>
              ))}
            </div>
          </aside>
        </div>
      )}

      {/* Top Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-solid px-4 py-2.5">
        <div className="flex items-center gap-3">
          <Link
            href={`/engineering-lab/challenges/${session.challenge.slug}`}
            className="text-xs font-semibold text-accent hover:underline"
          >
            ← Challenge Details
          </Link>
          <span className="text-sm font-bold text-foreground">{session.challenge.title}</span>
          <span className="rounded-md border border-border px-2 py-0.5 text-[10px] font-semibold text-muted">
            {saveState === "saving"
              ? "Saving..."
              : saveState === "dirty"
                ? "Unsaved changes"
                : "Saved"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowProblemDetails(true)}
            className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-accent"
          >
            Problem Details
          </button>
          <button
            type="button"
            onClick={() => setShowDiff((v) => !v)}
            className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-accent"
          >
            {showDiff ? "Code Editor" : "Git Diff"}
          </button>
          <button
            type="button"
            onClick={() =>
              void persistWorkspace(files, activePath, explanation, `Snapshot ${new Date().toLocaleTimeString()}`)
            }
            className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-accent"
          >
            Save Snapshot
          </button>
          <button
            type="button"
            onClick={() => setIsEditorFullscreen((v) => !v)}
            className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-accent"
          >
            {isEditorFullscreen ? "Exit Full Page" : "Full Page"}
          </button>
          <button
            type="button"
            disabled={running}
            onClick={handleRunTests}
            className="rounded-lg border border-accent bg-accent-soft px-3.5 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent hover:text-white disabled:opacity-50"
          >
            {running ? "Running..." : "Run Public Tests"}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-accent-foreground transition hover:brightness-110 disabled:opacity-50"
          >
            {submitting ? "Submitting..." : "Submit Patch"}
          </button>
        </div>
      </header>

      {/* Problem Details Slide-Over Drawer */}
      {showProblemDetails && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setShowProblemDetails(false)}
          />
          <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-border bg-surface-solid shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                  <span className="rounded-md bg-accent-soft px-2 py-0.5 text-accent">
                    {session.challenge.category}
                  </span>
                  <span className="rounded-md border border-border px-2 py-0.5 text-foreground">
                    {session.challenge.difficulty}
                  </span>
                  <span className="text-muted">
                    {session.challenge.language.toUpperCase()} · ~{session.challenge.estimatedMinutes} min
                  </span>
                </div>
                <h2 className="mt-1.5 text-base font-bold text-foreground">
                  {session.challenge.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowProblemDetails(false)}
                className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-semibold text-foreground hover:border-accent"
              >
                Close
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs leading-relaxed">
              <div>
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted">
                  Overview
                </h3>
                <p className="mt-1.5 whitespace-pre-wrap text-foreground">
                  {session.challenge.description}
                </p>
              </div>

              {session.challenge.setupInstructions && (
                <div className="rounded-xl border border-border bg-background p-3.5">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted">
                    Setup Instructions
                  </h3>
                  <pre className="mt-1.5 whitespace-pre-wrap font-sans text-foreground">
                    {session.challenge.setupInstructions}
                  </pre>
                </div>
              )}

              <div className="rounded-xl border border-border bg-background p-3.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted">
                  Task Requirements
                </h3>
                <pre className="mt-1.5 whitespace-pre-wrap font-sans text-foreground">
                  {session.challenge.taskInstructions}
                </pre>
              </div>

              {session.challenge.evaluationCriteriaJson?.length > 0 && (
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted">
                    Evaluation Criteria
                  </h3>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-foreground">
                    {session.challenge.evaluationCriteriaJson.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {session.challenge.versions?.[0]?.publicTestsJson?.length > 0 && (
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted">
                    Public Tests ({session.challenge.versions[0].publicTestsJson.length})
                  </h3>
                  <div className="mt-2 space-y-2">
                    {session.challenge.versions[0].publicTestsJson.map((test) => (
                      <div
                        key={test.id}
                        className="rounded-lg border border-border bg-background p-2.5"
                      >
                        <div className="font-semibold text-foreground">{test.name}</div>
                        <p className="mt-0.5 text-muted">{test.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {session.challenge.skillsTested?.length > 0 && (
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted">
                    Skills Tested
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {session.challenge.skillsTested.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-[11px] text-foreground"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {error && (
        <div className="border-b border-danger/30 bg-danger/10 px-4 py-2 text-xs text-danger">
          {error}
        </div>
      )}

      {/* Main 3-Column IDE Grid */}
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-12">
        {/* LEFT: File Explorer */}
        <aside className="border-b border-border bg-surface-solid p-3 lg:col-span-2 lg:border-r lg:border-b-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Explorer
          </div>
          <input
            type="search"
            value={fileFilter}
            onChange={(e) => setFileFilter(e.target.value)}
            placeholder="Filter files..."
            className="mt-2 w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs text-foreground"
          />
          <ul className="mt-3 space-y-1">
            {filteredFiles.map((file) => (
              <li key={file.path}>
                <button
                  type="button"
                  onClick={() => {
                    setActivePath(file.path);
                    setShowDiff(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs ${
                    activeFile?.path === file.path
                      ? "bg-accent-soft font-semibold text-accent"
                      : "text-foreground hover:bg-surface-muted"
                  }`}
                >
                  <span className="truncate">{file.path}</span>
                  {file.readOnly && (
                    <span className="ml-1 text-[9px] uppercase text-muted">RO</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </aside>

        {/* CENTER: Monaco Editor + Bottom Panel */}
        <main
          className={
            isEditorFullscreen
              ? "fixed inset-0 z-50 flex flex-col bg-background"
              : "flex flex-col lg:col-span-7"
          }
        >
          <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-muted px-3 py-1.5">
            <div className="flex items-center gap-1 overflow-x-auto">
              {files.map((f) => (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => {
                    setActivePath(f.path);
                    setShowDiff(false);
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs transition ${
                    activeFile?.path === f.path
                      ? "bg-surface-solid font-semibold text-foreground shadow-sm"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {f.path}
                </button>
              ))}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {activeFile?.readOnly && (
                <span className="rounded-md border border-border bg-surface-solid px-2 py-0.5 text-[10px] font-semibold uppercase text-muted">
                  Read-Only
                </span>
              )}
              {activeFile && !showDiff && (
                <FormatDocumentButton
                  value={activeFile.content}
                  language={activeFile.language === "python" ? "python" : "javascript"}
                  onFormat={(formatted) => handleCodeChange(formatted)}
                  editorRef={editorInstanceRef}
                  disabled={Boolean(activeFile.readOnly)}
                  size="sm"
                />
              )}
              {activeFile && (
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(activeFile.content).then(() => {
                      setCopyStatus("Copied");
                      setTimeout(() => setCopyStatus(""), 1500);
                    });
                  }}
                  className="rounded-md border border-border bg-surface-solid px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-accent"
                >
                  {copyStatus || "Copy File"}
                </button>
              )}
              {isEditorFullscreen && (
                <>
                  <button
                    type="button"
                    disabled={running}
                    onClick={handleRunTests}
                    className="rounded-lg border border-accent bg-accent-soft px-3 py-1 text-xs font-semibold text-accent disabled:opacity-50"
                  >
                    {running ? "Running..." : "Run Public Tests"}
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmit}
                    className="rounded-lg bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground disabled:opacity-50"
                  >
                    {submitting ? "Submitting..." : "Submit Patch"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditorFullscreen(false)}
                    className="rounded-lg border border-border bg-surface-solid px-3 py-1 text-xs font-semibold text-foreground"
                  >
                    Exit Full Page
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="min-h-[460px] flex-1 border-b border-border bg-surface">
            {showDiff ? (
              <pre className="h-full max-h-[520px] overflow-auto bg-background p-4 font-mono text-xs text-foreground">
                {session.gitDiffText || "No changes from baseline yet."}
              </pre>
            ) : activeFile ? (
              monacoFailed ? (
                <textarea
                  aria-label="Fallback code editor"
                  readOnly={Boolean(activeFile.readOnly)}
                  value={activeFile.content}
                  onChange={(e) => handleCodeChange(e.target.value)}
                  className="h-[500px] w-full resize-none bg-surface p-4 font-mono text-[13px] leading-6 text-foreground focus:outline-none"
                />
              ) : (
                <MonacoEditor
                  height={isEditorFullscreen ? "calc(100vh - 220px)" : "500px"}
                  language={activeFile.language === "python" ? "python" : "javascript"}
                  value={activeFile.content}
                  onChange={handleCodeChange}
                  beforeMount={(monaco) => {
                    defineAntigravityMonacoTheme(monaco);
                  }}
                  onMount={(editor, monaco) => {
                    editorInstanceRef.current = editor;
                    monacoRef.current = monaco;
                    monaco.editor.setTheme(
                      isDarkTheme ? ANTIGRAVITY_DARK_THEME_NAME : "light",
                    );
                    setMonacoMounted(true);
                  }}
                  theme={isDarkTheme ? ANTIGRAVITY_DARK_THEME_NAME : ANTIGRAVITY_LIGHT_THEME_NAME}
                  options={{
                    readOnly: Boolean(activeFile.readOnly),
                    minimap: { enabled: false },
                    fontSize: 14,
                    lineHeight: 22,
                    wordWrap: "on",
                    automaticLayout: true,
                    padding: { top: 12, bottom: 12 },
                  }}
                />
              )
            ) : (
              <div className="p-6 text-xs text-muted">Select a file to edit.</div>
            )}
          </div>

          {/* BOTTOM: Terminal & Test Output */}
          <section className="max-h-72 overflow-y-auto bg-surface-solid p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
                Test Output & Evaluation
              </h2>
              {session.evaluation && (
                <span className="rounded-md bg-accent-soft px-2.5 py-0.5 text-xs font-bold text-accent">
                  Score: {session.evaluation.totalScore} / 100
                </span>
              )}
            </div>

            {session.evaluation && (
              <div className="mt-3 rounded-xl border border-border bg-background p-3 text-xs">
                <p className="font-semibold text-foreground">
                  {session.evaluation.feedbackSummary}
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {Object.entries(session.evaluation.rubricBreakdownJson ?? {}).map(
                    ([k, item]) => (
                      <div key={k} className="rounded-lg border border-border p-2">
                        <div className="flex justify-between font-semibold">
                          <span>{k}</span>
                          <span>
                            {item.score}/{item.max}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted">{item.note}</p>
                      </div>
                    ),
                  )}
                </div>
              </div>
            )}

            {testResults.length > 0 && (
              <div className="mt-3 space-y-1.5">
                {testResults.map((t) => (
                  <div
                    key={t.id}
                    className={`rounded-lg border px-3 py-1.5 text-xs ${
                      t.passed
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "border-danger/30 bg-danger/10 text-danger"
                    }`}
                  >
                    <span className="font-semibold">{t.passed ? "PASS" : "FAIL"}</span> — {t.name}
                    {t.message ? `: ${t.message}` : ""}
                  </div>
                ))}
              </div>
            )}

            {terminalLogs && (
              <pre className="mt-3 whitespace-pre-wrap rounded-lg border border-border bg-background p-3 font-mono text-[11px] text-muted">
                {terminalLogs}
              </pre>
            )}
          </section>
        </main>

        {/* RIGHT: Tabbed Task & Notes / AI Assistant */}
        <aside className="flex flex-col border-t border-border bg-surface-solid lg:col-span-3 lg:border-t-0 lg:border-l">
          <div className="flex border-b border-border bg-surface-muted/60 px-2 pt-2">
            <button
              type="button"
              onClick={() => setRightTab("task")}
              className={`rounded-t-lg px-3 py-2 text-xs font-semibold transition ${
                rightTab === "task"
                  ? "border-b-2 border-accent bg-surface-solid text-foreground"
                  : "text-muted hover:text-foreground"
              }`}
            >
              Task & Notes
            </button>
            <button
              type="button"
              onClick={() => setRightTab("ai")}
              className={`rounded-t-lg px-3 py-2 text-xs font-semibold transition ${
                rightTab === "ai"
                  ? "border-b-2 border-accent bg-surface-solid text-foreground"
                  : "text-muted hover:text-foreground"
              }`}
            >
              AI Mentor
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {rightTab === "task" ? (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
                    Task Requirements
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowProblemDetails(true)}
                    className="text-[11px] font-semibold text-accent hover:underline"
                  >
                    Full Details →
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-foreground">
                  {session.challenge.taskInstructions}
                </pre>

                <div className="border-t border-border pt-3">
                  <label className="block text-xs font-bold uppercase tracking-wider text-muted">
                    Technical Explanation (10 pts)
                  </label>
                  <textarea
                    rows={4}
                    value={explanation}
                    onChange={(e) => {
                      setExplanation(e.target.value);
                      scheduleAutosave(files, activePath, e.target.value);
                    }}
                    placeholder="Explain root cause, edge cases, and trade-offs..."
                    className="mt-1.5 w-full rounded-lg border border-border bg-background p-2.5 text-xs text-foreground"
                  />
                </div>
              </>
            ) : (
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
                    AI Assistant
                  </h2>
                  <span className="text-[10px] font-semibold text-accent">
                    Policy: {session.challenge.aiPolicy}
                  </span>
                </div>

                {session.challenge.aiPolicy === "DISABLED" ? (
                  <p className="mt-2 text-xs text-muted">
                    AI assistance is disabled for this challenge.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    <select
                      aria-label="AI mode"
                      value={aiMode}
                      onChange={(e) => setAiMode(e.target.value as typeof aiMode)}
                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                    >
                      <option value="EXPLAIN">Explain Code</option>
                      <option value="DEBUG">Debug Assistant</option>
                      <option value="HINT">Progressive Hint</option>
                      <option value="REVIEW">Code Review</option>
                      <option value="OPTIMIZE">Optimization Assistant</option>
                      {session.challenge.aiPolicy === "AGENT_ALLOWED" && (
                        <option value="AGENT">AI Agent</option>
                      )}
                    </select>
                    <textarea
                      rows={4}
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      placeholder="Ask about the current file, error, or design..."
                      className="w-full rounded-lg border border-border bg-background p-2.5 text-xs text-foreground"
                    />
                    <button
                      type="button"
                      disabled={aiBusy || !aiPrompt.trim()}
                      onClick={handleAskAi}
                      className="w-full rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-accent-foreground disabled:opacity-50"
                    >
                      {aiBusy ? "Thinking..." : `Run ${aiMode}`}
                    </button>
                    {aiResponse && (
                      <div className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-background p-3 text-xs text-foreground">
                        {aiResponse}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
