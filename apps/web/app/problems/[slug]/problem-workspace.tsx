"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

import {
  ANTIGRAVITY_DARK_THEME_NAME,
  ANTIGRAVITY_LIGHT_THEME_NAME,
  defineAntigravityMonacoTheme,
  type MonacoInstance,
} from "../../../lib/monaco-theme";
import { useIsDarkTheme } from "../../../lib/use-is-dark-theme";
import {
  FormatDocumentButton,
  type MonacoEditorActionHost,
} from "../../../components/ui/format-document-button";

const PanelLoadingFallback = () => (
  <div className="min-h-[240px] animate-pulse rounded-lg border border-border bg-surface-solid p-5">
    <div className="h-5 w-44 rounded bg-surface-muted" />
    <div className="mt-4 h-3 w-3/4 rounded bg-surface-muted" />
    <div className="mt-2 h-3 w-1/2 rounded bg-surface-muted" />
  </div>
);

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="h-[460px] w-full animate-pulse bg-editor-background" />
  ),
});

const MONACO_LANGUAGE_MAP: Record<string, string> = {
  CPP: "cpp",
  CPP20: "cpp",
  C: "c",
  PYTHON: "python",
  JAVASCRIPT: "javascript",
  JAVA: "java",
};
import type { TestCaseVerdictSummary } from "@algoarenaai/execution-protocol";
import {
  cancelExecution,
  formatExecutionPhaseLabel,
  startRunExecution,
  startSubmitExecution,
  streamExecutionUntilTerminal,
} from "../../../lib/execution-client";
import type { PublicProblem } from "../../../lib/problems-api";
import { CopyButton } from "../../../components/ui/copy-button";
import { Icon } from "../../../components/ui/icons";
import { Tooltip } from "../../../components/ui/tooltip";
import {
  clearDailyDraft,
  readDailyDraft,
  writeDailyDraft,
} from "../../../lib/daily-draft";

const AiHintsPanel = dynamic(
  () => import("./ai-hints-panel").then((m) => m.AiHintsPanel),
  { ssr: false, loading: PanelLoadingFallback },
);
const AiExplanationPanel = dynamic(
  () => import("./ai-explanation-panel").then((m) => m.AiExplanationPanel),
  { ssr: false, loading: PanelLoadingFallback },
);
const AiTranslationPanel = dynamic(
  () => import("./ai-translation-panel").then((m) => m.AiTranslationPanel),
  { ssr: false, loading: PanelLoadingFallback },
);
const AiCodeReviewPanel = dynamic(
  () => import("./ai-code-review-panel").then((m) => m.AiCodeReviewPanel),
  { ssr: false, loading: PanelLoadingFallback },
);
const AiOptimizationReviewPanel = dynamic(
  () => import("./ai-optimization-review-panel").then((m) => m.AiOptimizationReviewPanel),
  { ssr: false, loading: PanelLoadingFallback },
);
const ThinkBeforeCode = dynamic(
  () => import("./think-before-code").then((m) => m.ThinkBeforeCode),
  { ssr: false, loading: PanelLoadingFallback },
);
const ProblemVisualizerPanel = dynamic(
  () => import("./problem-visualizer-panel").then((m) => m.ProblemVisualizerPanel),
  { ssr: false, loading: PanelLoadingFallback },
);
const CodeWorkflowVisualizer = dynamic(
  () =>
    import("../../../components/visualization/code-workflow-visualizer").then(
      (m) => m.CodeWorkflowVisualizer,
    ),
  { ssr: false, loading: PanelLoadingFallback },
);

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

const STARTER_CODE = {
  CPP: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    // Write your solution here

    return 0;
}`,
  CPP20: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    // Write your C++20 solution here

    return 0;
}`,
  C: `#include <stdio.h>

int main(void) {
    // Write your C11 solution here
    return 0;
}`,
  PYTHON: `def solve():
    # Write your solution here
    pass


if __name__ == "__main__":
    solve()
`,
  JAVASCRIPT: `function solve(input) {
  // Write your solution here
  return "";
}

const fs = require("fs");
const input = fs.readFileSync(0, "utf8");
process.stdout.write(String(solve(input)));
`,
  JAVA: `import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(
            new InputStreamReader(System.in)
        );

        // Write your solution here
    }
}`,
} as const;

type LanguageKey = keyof typeof STARTER_CODE;
type Operation = "run" | "submit";

type RunResponse = {
  verdict?: string;
  status?: string;
  output?: string;
  stderr?: string;
  compileOutput?: string;
  message?: string;
  executionTimeMs?: number | null;
  memoryKb?: number | null;
};

type SubmitResponse = {
  submissionId?: string;
  verdict?: string;
  passedTestCases?: number;
  totalTestCases?: number;
  executionTimeMs?: number | null;
  memoryKb?: number | null;
  compileOutput?: string;
  runtimeError?: string;
};

type ExecutionResult = RunResponse & SubmitResponse;

type ExecutionJobResponse = {
  jobId: string;
  problemSlug: string;
  kind: "RUN" | "SUBMIT";
  status: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED" | string;
  attempts: number;
  maxAttempts: number;
  result: ExecutionResult | null;
  errorMessage: string | null;
  statusUrl?: string;
};

type OutputState = {
  mode: "idle" | "running" | "success" | "error";
  operation?: Operation;
  title?: string;
  detail?: string;
  verdict?: string;
  stdout?: string;
  stderr?: string;
  compileOutput?: string;
  executionTimeMs?: number | null;
  memoryKb?: number | null;
  passedTestCases?: number;
  totalTestCases?: number;
  compileTimeMs?: number | null;
  testCases?: TestCaseVerdictSummary[];
  submissionId?: string;
  jobId?: string;
  jobStatus?: string;
};

interface WorkspaceProps {
  problem: PublicProblem;
}

const LANGUAGE_LABELS: Record<LanguageKey, string> = {
  CPP: "C++17",
  CPP20: "C++20",
  C: "C11",
  PYTHON: "Python 3",
  JAVASCRIPT: "JavaScript",
  JAVA: "Java 17",
};

const POLL_INTERVAL_MS = 600;
const MAX_POLL_DURATION_MS = 120_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseApiPayload<T>(payload: unknown): T {
  if (!isRecord(payload)) {
    throw new Error("Backend returned an invalid response.");
  }

  const result = "data" in payload ? payload.data : payload;
  if (!isRecord(result)) {
    throw new Error("Backend response is missing the expected result.");
  }

  return result as T;
}

async function requestApi<T>(
  path: string,
  init: RequestInit,
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new Error(
      "Unable to connect to the backend. Check that the API is running on localhost:4000.",
    );
  }

  const payload: unknown = await response.json().catch(() => undefined);

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("Your login session has expired. Please sign in again and retry.");
    }

    const data = isRecord(payload) ? payload : undefined;
    const message = data?.message;

    if (Array.isArray(message)) {
      throw new Error(message.filter(Boolean).join("; "));
    }
    if (typeof message === "string" && message.trim()) {
      throw new Error(message);
    }
    throw new Error(`Request failed (${response.status}).`);
  }

  return parseApiPayload<T>(payload);
}

function postApi<T>(
  path: string,
  body: Record<string, unknown>,
  extraHeaders: Record<string, string> = {},
): Promise<T> {
  return requestApi<T>(path, {
    method: "POST",
    headers: { ...extraHeaders },
    body: JSON.stringify(body),
  });
}

function getApi<T>(path: string): Promise<T> {
  return requestApi<T>(path, { method: "GET" });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatVerdict(verdict?: string): string {
  if (!verdict) return "Unknown";
  return verdict
    .split("_")
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(" ");
}

function formatElapsedTime(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  if (minutes < 60) return remainder ? `${minutes}m ${remainder}s` : `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Unexpected error. Please try again.";
}

export function ProblemWorkspace({ problem }: WorkspaceProps) {
  const isDarkTheme = useIsDarkTheme();
  const monacoRef = useRef<MonacoInstance | null>(null);
  const editorInstanceRef = useRef<MonacoEditorActionHost | null>(null);
  const [language, setLanguage] = useState<LanguageKey>("CPP");
  const [code, setCode] = useState<string>(STARTER_CODE.CPP);
  const [activeToolTab, setActiveToolTab] = useState<
    "workspace" | "plan" | "hints" | "explain" | "translate" | "review" | "optimize" | "visualizer"
  >("workspace");
  const [aiMenuOpen, setAiMenuOpen] = useState(false);
  const [isEditorFullscreen, setIsEditorFullscreen] = useState(false);
  const [editorFontSize, setEditorFontSize] = useState(14);
  const [confirmReset, setConfirmReset] = useState(false);
  const [monacoMounted, setMonacoMounted] = useState(false);
  const [monacoFailed, setMonacoFailed] = useState(false);

  useEffect(() => {
    monacoRef.current?.editor.setTheme(
      isDarkTheme ? ANTIGRAVITY_DARK_THEME_NAME : ANTIGRAVITY_LIGHT_THEME_NAME,
    );
  }, [isDarkTheme]);

  // Restore saved same-day code draft per problem + language (auto-clears next day).
  useEffect(() => {
    const draftKey = `skilldrill_code_draft:${problem.slug}:${language}`;
    const saved = readDailyDraft(draftKey);
    if (saved && saved.trim().length > 0) {
      const frameId = window.requestAnimationFrame(() => setCode(saved));
      const aiLanguage =
    language === "CPP20" || language === "C" ? "CPP" : language;

  return () => window.cancelAnimationFrame(frameId);
    }
  }, [problem.slug, language]);

  useEffect(() => {
    const draftKey = `skilldrill_code_draft:${problem.slug}:${language}`;
    const timer = window.setTimeout(() => {
      if (code !== STARTER_CODE[language]) {
        writeDailyDraft(draftKey, code);
      }
    }, 400);
    const aiLanguage =
    language === "CPP20" || language === "C" ? "CPP" : language;

  return () => window.clearTimeout(timer);
  }, [problem.slug, language, code]);

  useEffect(() => {
    if (monacoMounted) return;
    const timer = setTimeout(() => {
      if (!monacoMounted) setMonacoFailed(true);
    }, 6000);
    const aiLanguage =
    language === "CPP20" || language === "C" ? "CPP" : language;

  return () => clearTimeout(timer);
  }, [monacoMounted]);
  const [customInput, setCustomInput] = useState(problem.examples[0]?.input ?? "");
  const [selectedExample, setSelectedExample] = useState(
    problem.examples.length > 0 ? "sample-0" : "custom",
  );
  const [output, setOutput] = useState<OutputState>({ mode: "idle" });
  const [busy, setBusy] = useState<Operation | null>(null);
  const [activeExecutionId, setActiveExecutionId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const executionAbortRef = useRef<AbortController | null>(null);
  const [hasRunOrSubmitted, setHasRunOrSubmitted] = useState(false);
  const [copyMessage, setCopyMessage] = useState("");
  const [solveSessionId, setSolveSessionId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setSolveSessionId(null);
    void postApi<{ sessionId: string }>(
      `/problems/${encodeURIComponent(problem.slug)}/solve-sessions`,
      {},
    )
      .then((session) => {
        if (active && session.sessionId) setSolveSessionId(session.sessionId);
      })
      .catch(() => {
        // Solve-time analytics are optional; a tracking failure must not block the coding workspace.
      });

    const aiLanguage =
    language === "CPP20" || language === "C" ? "CPP" : language;

  return () => {
      active = false;
    };
  }, [problem.slug]);

  function changeLanguage(nextLanguage: LanguageKey) {
    setLanguage(nextLanguage);
    setCode(STARTER_CODE[nextLanguage]);
    setOutput({ mode: "idle" });
    setHasRunOrSubmitted(false);
    setCopyMessage("");
  }

  function resetCode() {
    setCode(STARTER_CODE[language]);
    clearDailyDraft(`skilldrill_code_draft:${problem.slug}:${language}`);
    setOutput({ mode: "idle" });
    setHasRunOrSubmitted(false);
    setCopyMessage("");
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopyMessage("Code copied.");
    } catch {
      setCopyMessage("Clipboard unavailable. Select the code and copy it manually.");
    }
  }

  function validateCode(): boolean {
    if (!code.trim()) {
      setOutput({
        mode: "error",
        title: "Code is empty",
        detail: "Write your solution in the editor and try again.",
      });
      return false;
    }
    if (code.length > 50_000) {
      setOutput({
        mode: "error",
        title: "Code is too long",
        detail: "Maximum allowed source code size is 50,000 characters.",
      });
      return false;
    }
    if (customInput.length > 20_000) {
      setOutput({
        mode: "error",
        title: "Input is too long",
        detail: "Maximum allowed custom input size is 20,000 characters.",
      });
      return false;
    }
    return true;
  }

  async function createJobAndWait(operation: Operation): Promise<ExecutionJobResponse> {
    const kind = operation === "run" ? "RUN" : "SUBMIT";
    const idempotencyKey = crypto.randomUUID();
    const slugPath = encodeURIComponent(problem.slug);

    const contestSlug = typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("contest")
      : null;
    const jobsPath = operation === "submit" && contestSlug
      ? `/contests/${encodeURIComponent(contestSlug)}/problems/${slugPath}/jobs`
      : `/problems/${slugPath}/jobs`;
    let job = await postApi<ExecutionJobResponse>(
      jobsPath,
      {
        kind,
        language,
        sourceCode: code,
        stdin: operation === "run" ? customInput : "",
      },
      { "Idempotency-Key": idempotencyKey },
    );

    setOutput({
      mode: "running",
      operation,
      title: "Processing...",
      detail: "Please wait while your code runs.",
      jobId: job.jobId,
      jobStatus: job.status,
    });

    const deadline = Date.now() + MAX_POLL_DURATION_MS;
    while (job.status !== "COMPLETED" && job.status !== "FAILED") {
      if (Date.now() >= deadline) {
        throw new Error(
          "Code execution is taking longer than expected. Please try again.",
        );
      }

      await delay(POLL_INTERVAL_MS);
      job = await getApi<ExecutionJobResponse>(
        `/execution-jobs/${encodeURIComponent(job.jobId)}`,
      );

      if (job.status !== "COMPLETED" && job.status !== "FAILED") {
        setOutput({
          mode: "running",
          operation,
          title: "Processing...",
          detail: "Please wait while your code runs.",
          jobId: job.jobId,
          jobStatus: job.status,
        });
      }
    }

    return job;
  }

  useEffect(() => {
    const aiLanguage =
    language === "CPP20" || language === "C" ? "CPP" : language;

  return () => {
      executionAbortRef.current?.abort();
    };
  }, []);

  async function cancelActiveExecution() {
    if (!activeExecutionId || cancelling) return;
    setCancelling(true);
    try {
      await cancelExecution(activeExecutionId, "USER_REQUESTED");
      executionAbortRef.current?.abort();
      setOutput((prev) => ({
        ...prev,
        mode: "error",
        title: "Execution cancelled",
        detail: "Execution was cancelled before completion.",
        jobStatus: "Cancelled",
      }));
    } catch (error) {
      setOutput((prev) => ({
        ...prev,
        detail: errorText(error),
      }));
    } finally {
      setCancelling(false);
      setBusy(null);
      setActiveExecutionId(null);
    }
  }

  async function execute(operation: Operation) {
    if (busy || !validateCode()) return;

    executionAbortRef.current?.abort();
    const abortController = new AbortController();
    executionAbortRef.current = abortController;

    setBusy(operation);
    setCancelling(false);
    setHasRunOrSubmitted(true);
    setOutput({
      mode: "running",
      operation,
      title: "Queued...",
      detail: "Submitting execution request...",
      jobStatus: "Queued",
    });

    try {
      const idempotencyKey = crypto.randomUUID();
      const contestSlug =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("contest")
          : null;

      const accepted =
        operation === "run"
          ? await startRunExecution(
              {
                problemSlug: problem.slug,
                mode: "QUICK_RUN",
                language,
                sourceCode: code,
                stdin: customInput,
              },
              idempotencyKey,
            )
          : await startSubmitExecution(
              {
                problemSlug: problem.slug,
                mode: contestSlug ? "CONTEST_SUBMISSION" : "SUBMISSION",
                ...(contestSlug ? { contestSlug } : {}),
                language,
                sourceCode: code,
              },
              idempotencyKey,
            );

      setActiveExecutionId(accepted.executionId);
      setOutput({
        mode: "running",
        operation,
        title: formatExecutionPhaseLabel(accepted.phase),
        detail: "Waiting for isolated runner...",
        jobId: accepted.executionId,
        jobStatus: formatExecutionPhaseLabel(accepted.phase),
      });

      const finalStatus = await streamExecutionUntilTerminal(
        accepted.executionId,
        {
          signal: abortController.signal,
          onEvent: (ev) => {
            const label = formatExecutionPhaseLabel(ev.phase);
            setOutput((prev) => ({
              ...prev,
              mode: "running",
              title: label,
              detail: ev.message || label,
              jobId: ev.executionId,
              jobStatus: label,
            }));
          },
        },
      );

      if (finalStatus.status === "CANCELLED") {
        setOutput({
          mode: "error",
          operation,
          title: "Execution cancelled",
          detail: "Execution was cancelled.",
          jobId: finalStatus.executionId,
          jobStatus: "Cancelled",
        });
        return;
      }

      if (finalStatus.status === "FAILED") {
        setOutput({
          mode: "error",
          operation,
          title: "Execution failed",
          detail: finalStatus.errorMessage || "Runner could not complete execution.",
          jobId: finalStatus.executionId,
          jobStatus: "Failed",
        });
        return;
      }

      const result = finalStatus.result;
      if (!result) {
        setOutput({
          mode: "error",
          operation,
          title: "Result missing",
          detail: "Execution completed, but no result payload was returned.",
          jobId: finalStatus.executionId,
          jobStatus: "Completed",
        });
        return;
      }

      const successful = result.verdict === "ACCEPTED";
      setOutput({
        mode: successful ? "success" : "error",
        operation,
        title: formatVerdict(result.verdict),
        verdict: result.verdict,
        detail:
          operation === "run"
            ? successful
              ? "Execution completed."
              : formatVerdict(result.verdict)
            : "Submission evaluation complete.",
        stdout: result.stdout ?? "",
        stderr: result.stderr ?? "",
        compileOutput: result.compileOutput ?? "",
        passedTestCases: result.passedTests,
        totalTestCases: result.totalTests,
        executionTimeMs: result.executionTimeMs,
        compileTimeMs: result.compileTimeMs,
        memoryKb: result.memoryUsedKb,
        testCases: result.testCases,
        submissionId: result.submissionId,
        jobId: finalStatus.executionId,
        jobStatus: formatVerdict(result.verdict),
      });

      if (operation === "submit") {
        window.dispatchEvent(
          new CustomEvent("algoarenaai:submission-completed", {
            detail: {
              slug: problem.slug,
              submissionId: result.submissionId,
            },
          }),
        );
        if (successful && result.submissionId && solveSessionId) {
          try {
            const timing = await postApi<{ solveTimeSeconds: number }>(
              `/problems/${encodeURIComponent(problem.slug)}/solve-sessions/${encodeURIComponent(solveSessionId)}/complete`,
              { submissionId: result.submissionId },
            );
            setSolveSessionId(null);
            setOutput((current) => {
              if (
                current.operation !== "submit" ||
                current.submissionId !== result.submissionId
              ) {
                return current;
              }
              return {
                ...current,
                detail: `${current.detail ?? "Submission accepted."} Tracked solve time: ${formatElapsedTime(timing.solveTimeSeconds)}.`,
              };
            });
          } catch {
            // Optional analytics failure must not hide Accepted verdict.
          }
        }
      }
    } catch (error) {
      if (abortController.signal.aborted) {
        return;
      }
      setOutput({
        mode: "error",
        operation,
        title: operation === "run" ? "Run request failed" : "Submission failed",
        detail: errorText(error),
      });
    } finally {
      setBusy(null);
      setActiveExecutionId(null);
    }
  }

  const badgeText =
    output.mode === "idle"
      ? "Not run"
      : output.mode === "running"
        ? output.jobStatus || "In progress"
        : output.title ?? "Completed";

  const badgeClass =
    output.mode === "success"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
      : output.mode === "error"
        ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
        : output.mode === "running"
          ? "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300"
          : "border-border bg-surface-muted text-muted";

  const aiLanguage =
    language === "CPP20" || language === "C" ? "CPP" : language;

  return (
    <section aria-labelledby="workspace-heading" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
            Practice workspace
          </p>
          <h2 id="workspace-heading" className="mt-1 text-2xl font-semibold tracking-tight">
            Write your solution
          </h2>
        </div>
      </div>

      <nav
        aria-label="Workspace tools and AI assistants"
        className="relative flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-surface p-1.5"
      >
        {(
          [
            ["workspace", "Code & Run"],
            ["plan", "Plan Before Code"],
            ["visualizer", "Visualizer"],
          ] as const
        ).map(([tabId, label]) => (
          <button
            key={tabId}
            type="button"
            onClick={() => {
              setActiveToolTab(tabId);
              setAiMenuOpen(false);
            }}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeToolTab === tabId
                ? "bg-accent text-accent-foreground"
                : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}

        <div className="relative">
          {(() => {
            const aiTools = [
              ["hints", "AI Hints"],
              ["explain", "AI Explain"],
              ["translate", "AI Translate"],
              ["review", "AI Code Review"],
              ["optimize", "AI Optimize"],
            ] as const;
            const activeAi = aiTools.find(([id]) => id === activeToolTab);
            const aiLanguage =
    language === "CPP20" || language === "C" ? "CPP" : language;

  return (
              <>
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={aiMenuOpen}
                  onClick={() => setAiMenuOpen((prev) => !prev)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    activeAi
                      ? "bg-accent text-accent-foreground"
                      : "text-muted hover:bg-surface-muted hover:text-foreground"
                  }`}
                >
                  <span>{activeAi ? `AI Tools: ${activeAi[1]}` : "AI Tools"}</span>
                  <span aria-hidden="true" className="text-[10px]">
                    {aiMenuOpen ? "▲" : "▼"}
                  </span>
                </button>
                {aiMenuOpen && (
                  <div
                    role="menu"
                    aria-label="AI Tools"
                    className="absolute left-0 top-full z-30 mt-1.5 w-48 rounded-xl border border-border bg-surface p-1 shadow-lg"
                  >
                    {aiTools.map(([tabId, label]) => (
                      <button
                        key={tabId}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setActiveToolTab(tabId);
                          setAiMenuOpen(false);
                        }}
                        className={`flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                          activeToolTab === tabId
                            ? "bg-accent/10 font-semibold text-accent"
                            : "text-foreground hover:bg-surface-muted"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </>
            );
          })()}
        </div>
      </nav>

      {activeToolTab === "plan" && <ThinkBeforeCode problemSlug={problem.slug} />}
      {activeToolTab === "hints" && <AiHintsPanel problem={problem} language={aiLanguage} code={code} />}
      {activeToolTab === "explain" && <AiExplanationPanel problem={problem} language={aiLanguage} code={code} />}
      {activeToolTab === "translate" && <AiTranslationPanel problem={problem} />}
      {activeToolTab === "review" && <AiCodeReviewPanel problem={problem} language={aiLanguage} code={code} />}
      {activeToolTab === "optimize" && <AiOptimizationReviewPanel problem={problem} language={aiLanguage} code={code} />}
      {activeToolTab === "visualizer" && (
        <CodeWorkflowVisualizer
          initialCode={code}
          initialInput={customInput}
          onSyncFromEditor={() => ({ code, input: customInput })}
        />
      )}

      {activeToolTab === "workspace" && (
        <>
          <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,0.8fr)]">
        <section
          className={
            isEditorFullscreen
              ? "fixed inset-0 z-50 flex flex-col overflow-hidden bg-surface shadow-2xl"
              : "min-w-0 overflow-hidden rounded-2xl border border-border bg-surface shadow-sm"
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-muted/60 p-3">
            <div className="flex items-center gap-3">
              <label htmlFor="workspace-language" className="text-xs font-semibold text-muted">
                Language
              </label>
              <select
                id="workspace-language"
                value={language}
                disabled={busy !== null}
                onChange={(event) => changeLanguage(event.target.value as LanguageKey)}
                className="h-9 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {Object.entries(LANGUAGE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isEditorFullscreen && (
                <>
                  <button
                    type="button"
                    onClick={() => void execute("run")}
                    disabled={busy !== null}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-foreground transition hover:bg-accent-hover disabled:cursor-wait disabled:opacity-60"
                  >
                    <Icon name="play" size={14} />
                    {busy === "run" ? "Running..." : "Run code"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void execute("submit")}
                    disabled={busy !== null}
                    className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-60"
                  >
                    {busy === "submit" ? "Submitting..." : "Submit"}
                  </button>
                </>
              )}
              <div className="inline-flex items-center rounded-lg border border-border bg-surface-solid text-xs">
                <button
                  type="button"
                  aria-label="Decrease editor font size"
                  onClick={() => setEditorFontSize((s) => Math.max(12, s - 1))}
                  className="px-2 py-1.5 text-muted transition hover:bg-surface-muted hover:text-foreground"
                >
                  A-
                </button>
                <span className="border-x border-border px-2 py-1.5 font-mono text-[11px] text-muted">
                  {editorFontSize}px
                </span>
                <button
                  type="button"
                  aria-label="Increase editor font size"
                  onClick={() => setEditorFontSize((s) => Math.min(20, s + 1))}
                  className="px-2 py-1.5 text-muted transition hover:bg-surface-muted hover:text-foreground"
                >
                  A+
                </button>
              </div>
              <Tooltip label={isEditorFullscreen ? "Exit Full Page" : "Full Page"}>
                <button
                  type="button"
                  aria-label={isEditorFullscreen ? "Exit Full Page" : "Full Page"}
                  onClick={() => setIsEditorFullscreen((v) => !v)}
                  className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-surface-solid text-foreground transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <Icon name={isEditorFullscreen ? "minimize" : "maximize"} size={15} />
                </button>
              </Tooltip>
              <FormatDocumentButton
                value={code}
                language={MONACO_LANGUAGE_MAP[language] ?? "cpp"}
                onFormat={(formatted) => {
                  setCode(formatted);
                  setOutput({ mode: "idle" });
                }}
                editorRef={editorInstanceRef}
                disabled={busy !== null}
                size="md"
              />
              <CopyButton value={code} ariaLabel="Copy code" size="md" />
              {confirmReset ? (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-danger/30 bg-danger/10 px-2 py-1">
                  <button
                    type="button"
                    onClick={() => {
                      resetCode();
                      setConfirmReset(false);
                    }}
                    disabled={busy !== null}
                    className="text-xs font-semibold text-danger hover:underline"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="text-xs text-muted hover:text-foreground"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <Tooltip label="Reset code">
                  <button
                    type="button"
                    aria-label="Reset code"
                    onClick={() => {
                      if (code !== STARTER_CODE[language]) {
                        setConfirmReset(true);
                      } else {
                        resetCode();
                      }
                    }}
                    disabled={busy !== null}
                    className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-surface-solid text-muted transition hover:bg-surface-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <Icon name="refresh" size={15} />
                  </button>
                </Tooltip>
              )}
            </div>
          </div>

          <div className="flex items-center border-b border-border bg-surface px-4 py-2.5 text-xs text-muted">
            <span className="font-semibold text-foreground">main</span>
            <span className="ml-2 text-muted">{LANGUAGE_LABELS[language]}</span>
          </div>
          <label htmlFor="workspace-code" className="sr-only">
            Write your {LANGUAGE_LABELS[language]} solution
          </label>
          <div className={isEditorFullscreen ? "flex-1 bg-surface" : "min-h-[540px] bg-surface"}>
            {monacoFailed ? (
              <textarea
                id="workspace-code"
                value={code}
                onChange={(event) => {
                  setCode(event.target.value);
                  setCopyMessage("");
                  setOutput({ mode: "idle" });
                }}
                disabled={busy !== null}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                autoComplete="off"
                aria-describedby="workspace-editor-help"
                className={`block w-full resize-y bg-surface p-4 font-mono text-[14px] leading-6 text-foreground outline-none selection:bg-accent/25 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent disabled:opacity-80 ${
                  isEditorFullscreen ? "h-full min-h-[calc(100vh-140px)]" : "min-h-[540px]"
                }`}
              />
            ) : (
              <MonacoEditor
                height={
                  isEditorFullscreen
                    ? output.mode !== "idle"
                      ? "calc(100vh - 280px)"
                      : "calc(100vh - 140px)"
                    : "540px"
                }
                language={MONACO_LANGUAGE_MAP[language] ?? "cpp"}
                value={code}
                beforeMount={(monaco) => {
                  defineAntigravityMonacoTheme(monaco);
                }}
                theme={isDarkTheme ? ANTIGRAVITY_DARK_THEME_NAME : ANTIGRAVITY_LIGHT_THEME_NAME}
                onMount={(editor, monaco) => {
                  editorInstanceRef.current = editor;
                  monacoRef.current = monaco;
                  monaco.editor.setTheme(
                    isDarkTheme ? ANTIGRAVITY_DARK_THEME_NAME : "light",
                  );
                  setMonacoMounted(true);
                }}
                onChange={(value) => {
                  setCode(value ?? "");
                  setCopyMessage("");
                  setOutput({ mode: "idle" });
                }}
                options={{
                  readOnly: busy !== null,
                  minimap: { enabled: false },
                  fontSize: editorFontSize,
                  lineHeight: 22,
                  wordWrap: "on",
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  padding: { top: 12, bottom: 12 },
                }}
              />
            )}
          </div>
          {isEditorFullscreen && output.mode !== "idle" && (
            <div className="max-h-40 overflow-y-auto border-t border-border bg-surface-muted/60 px-4 py-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">
                  {output.operation === "submit" ? "Submission result" : "Output"}
                </span>
                <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badgeClass}`}>
                  {badgeText}
                </span>
              </div>
              {output.title && (
                <p className="mt-1.5 font-semibold text-foreground">{output.title}</p>
              )}
              {output.detail && (
                <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-xs text-muted">
                  {output.detail}
                </pre>
              )}
            </div>
          )}
          <p id="workspace-editor-help" className="border-t border-border bg-surface-muted/60 px-4 py-3 text-xs leading-5 text-muted">
            Your edited code remains in the editor while you work on this problem.
          </p>
          {copyMessage && <p role="status" className="px-4 py-2 text-xs text-muted">{copyMessage}</p>}
        </section>

        <div className="flex min-w-0 flex-col gap-4">
          <section className="overflow-hidden rounded-2xl border border-border bg-surface">
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
              <h3 className="text-sm font-semibold">Custom input</h3>
              <label htmlFor="workspace-example" className="sr-only">Choose a sample input</label>
              <select
                id="workspace-example"
                value={selectedExample}
                disabled={busy !== null}
                onChange={(event) => {
                  const value = event.target.value;
                  setSelectedExample(value);
                  if (value.startsWith("sample-")) {
                    const index = Number(value.slice("sample-".length));
                    const example = problem.examples[index];
                    if (example) setCustomInput(example.input);
                  }
                  setOutput({ mode: "idle" });
                }}
                className="max-w-[170px] rounded-lg border border-border bg-background px-2 py-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <option value="custom">Custom input</option>
                {problem.examples.map((example, index) => (
                  <option key={`sample-${index}`} value={`sample-${index}`}>Sample {index + 1}</option>
                ))}
              </select>
            </div>
            <label htmlFor="workspace-input" className="sr-only">Custom program input</label>
            <textarea
              id="workspace-input"
              value={customInput}
              disabled={busy !== null}
              onChange={(event) => {
                setCustomInput(event.target.value);
                setSelectedExample("custom");
                setOutput({ mode: "idle" });
              }}
              spellCheck={false}
              placeholder="Enter your program input here..."
              className="block min-h-[145px] w-full resize-y bg-background p-4 font-mono text-sm leading-6 outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent disabled:opacity-80"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-muted/40 px-4 py-3">
              <span className="text-xs text-muted">{customInput.length} characters</span>
              <button
                type="button"
                onClick={() => void execute("run")}
                disabled={busy !== null}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition hover:bg-accent-hover disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
              >
                <Icon name="play" size={15} />
                {busy === "run" ? "Running..." : "Run code"}
              </button>
            </div>
          </section>

          <section aria-labelledby="workspace-output-heading" className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface">
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
              <h3 id="workspace-output-heading" className="text-sm font-semibold">
                {output.operation === "submit" ? "Submission result" : "Output"}
              </h3>
              <div className="flex items-center gap-2">
                {busy !== null && activeExecutionId && (
                  <button
                    type="button"
                    onClick={() => void cancelActiveExecution()}
                    disabled={cancelling}
                    className="rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-700 transition hover:bg-red-500/20 disabled:opacity-50 dark:text-red-300"
                  >
                    {cancelling ? "Cancelling..." : "Cancel"}
                  </button>
                )}
                <span className={`max-w-[65%] truncate rounded-full border px-2.5 py-1 text-[11px] font-medium ${badgeClass}`}>
                  {badgeText}
                </span>
              </div>
            </div>
            <div aria-live="polite" aria-busy={output.mode === "running"} className="min-h-[170px] space-y-3 p-4">
              {output.mode === "idle" ? (
                <div className="flex min-h-[135px] flex-col items-center justify-center text-center">
                  <span className="grid size-10 place-items-center rounded-xl bg-surface-muted text-muted" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-5">
                      <path d="M8 5 3 12l5 7" />
                      <path d="m16 5 5 7-5 7" />
                      <path d="m14 4-4 16" />
                    </svg>
                  </span>
                  <p className="mt-3 text-sm font-medium">Output will appear here</p>
                  <p className="mt-1 max-w-xs text-xs leading-5 text-muted">Run your code to view its output or errors.</p>
                </div>
              ) : (
                <>
                  {output.title && (
                    <p className={`text-sm font-semibold ${output.mode === "error" ? "text-red-600 dark:text-red-400" : output.mode === "success" ? "text-emerald-700 dark:text-emerald-300" : "text-blue-600 dark:text-blue-300"}`}>
                      {output.title}
                    </p>
                  )}
                  {output.detail && <p className="whitespace-pre-wrap break-words text-xs leading-5 text-muted">{output.detail}</p>}
                  {output.operation === "submit" && output.passedTestCases !== undefined && output.totalTestCases !== undefined && (
                    <p className="text-sm">Test cases passed: <strong>{output.passedTestCases} / {output.totalTestCases}</strong></p>
                  )}
                  {output.operation === "submit" && output.testCases && output.testCases.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {output.testCases.map((tc) => (
                        <span
                          key={`${tc.visibility}-${tc.index}`}
                          className={`rounded-md border px-2 py-0.5 font-mono text-[11px] ${
                            tc.verdict === "ACCEPTED"
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                              : "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
                          }`}
                        >
                          #{tc.index} ({tc.visibility === "SAMPLE" ? "Sample" : "Hidden"}): {tc.shortVerdict} · {tc.executionTimeMs}ms
                        </span>
                      ))}
                    </div>
                  )}
                  {output.operation === "run" && output.stdout !== undefined && (
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-muted">Program output</p>
                      <pre className="whitespace-pre-wrap break-words rounded-lg bg-background p-3 font-mono text-xs leading-5">{output.stdout || "(No output produced.)"}</pre>
                    </div>
                  )}
                  {output.compileOutput && (
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-red-600 dark:text-red-400">Compilation output</p>
                      <pre className="whitespace-pre-wrap break-words rounded-lg bg-background p-3 font-mono text-xs leading-5">{output.compileOutput}</pre>
                    </div>
                  )}
                  {output.stderr && (
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-red-600 dark:text-red-400">Runtime error</p>
                      <pre className="whitespace-pre-wrap break-words rounded-lg bg-background p-3 font-mono text-xs leading-5">{output.stderr}</pre>
                    </div>
                  )}
                  {(output.executionTimeMs != null || output.compileTimeMs != null || output.memoryKb != null) && (
                    <div className="flex flex-wrap gap-4 border-t border-border pt-3 text-xs text-muted">
                      {output.executionTimeMs != null && <span>Execution: {output.executionTimeMs} ms</span>}
                      {output.compileTimeMs != null && output.compileTimeMs > 0 && <span>Compile: {output.compileTimeMs} ms</span>}
                      {output.memoryKb != null && <span>Memory: {output.memoryKb} KB</span>}
                    </div>
                  )}
                </>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-surface-muted/50 p-4">
            <p className="text-sm font-semibold">Submission</p>
            <p className="mt-1 text-xs leading-5 text-muted">
              Submit your solution to evaluate it against the published problem&apos;s test cases.
            </p>
            <button
              type="button"
              onClick={() => void execute("submit")}
              disabled={busy !== null}
              className="mt-3 w-full rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              {busy === "submit" ? "Submitting..." : "Submit solution"}
            </button>
          </section>
        </div>
      </div>

      <p className="text-xs leading-5 text-muted">Your code is stored locally in this editor and is not automatically saved as a draft.</p>

      <ProblemVisualizerPanel
        problem={problem}
        userCode={code}
        unlocked={hasRunOrSubmitted}
      />
        </>
      )}
    </section>
  );
}
