"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { SimulationDiagram } from "../../../components/simulation-arena/simulation-diagram";
import { formatPowersOfTen } from "../../../lib/format-math";
import {
  parseSimulationExample,
  splitInputLines,
  splitReadableParagraphs,
} from "../../../lib/simulation-example-parser";
import {
  ANTIGRAVITY_DARK_THEME_NAME,
  ANTIGRAVITY_LIGHT_THEME_NAME,
  defineAntigravityMonacoTheme,
  type MonacoInstance,
} from "../../../lib/monaco-theme";
import {
  getSimulationProblem,
  listSimulationProblems,
  runSimulationCode,
  submitSimulationSolution,
  type SimulationProblemDetail,
  type SimulationProblemSummary,
  type SimulationRunResult,
} from "../../../lib/simulation-arena-api";
import { useIsDarkTheme } from "../../../lib/use-is-dark-theme";
import {
  FormatDocumentButton,
  type MonacoEditorActionHost,
} from "../../../components/ui/format-document-button";
import { readDailyDraft, writeDailyDraft } from "../../../lib/daily-draft";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), { ssr: false });

const SIMULATION_TEMPLATES: Record<string, string> = {
  cpp: "// Write your deterministic simulation / math solution here\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    return 0;\n}\n",
  python: "# Write your deterministic simulation / math solution here\nimport sys\n\ndef solve() -> None:\n    data = sys.stdin.read().strip().split()\n    if not data:\n        return\n\nif __name__ == \"__main__\":\n    solve()\n",
  javascript: "// Write your deterministic simulation / math solution here\nconst fs = require(\"fs\");\n\nfunction solve() {\n  const input = fs.readFileSync(0, \"utf8\").trim();\n  if (!input) return;\n}\n\nsolve();\n",
  java: "// Write your deterministic simulation / math solution here\nimport java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws Exception {\n        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));\n        // Read input and print output\n    }\n}\n",
};

export default function SimulationProblemDetailPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const isDarkTheme = useIsDarkTheme();
  const monacoRef = useRef<MonacoInstance | null>(null);
  const editorInstanceRef = useRef<MonacoEditorActionHost | null>(null);
  const [problem, setProblem] = useState<SimulationProblemDetail | null>(null);
  const [catalog, setCatalog] = useState<SimulationProblemSummary[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [language, setLanguage] = useState("cpp");
  const codeByLangRef = useRef<Record<string, string>>({
    ...SIMULATION_TEMPLATES,
  });
  const [code, setCode] = useState(SIMULATION_TEMPLATES.cpp);

  function handleLanguageChange(nextLanguage: string) {
    codeByLangRef.current[language] = code;
    setLanguage(nextLanguage);
    setCode(
      codeByLangRef.current[nextLanguage] ??
        SIMULATION_TEMPLATES[nextLanguage] ??
        "",
    );
  }
  const [showApproach, setShowApproach] = useState(false);
  const [isEditorFullscreen, setIsEditorFullscreen] = useState(false);
  const [stdin, setStdin] = useState("");
  const [copiedInput, setCopiedInput] = useState(false);
  const [copiedOutput, setCopiedOutput] = useState(false);
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<SimulationRunResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [verdictMsg, setVerdictMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    monacoRef.current?.editor.setTheme(
      isDarkTheme ? ANTIGRAVITY_DARK_THEME_NAME : ANTIGRAVITY_LIGHT_THEME_NAME,
    );
  }, [isDarkTheme]);

  // Keep simulation code across page refreshes for the current day; auto-clear next day.
  useEffect(() => {
    if (!params?.code) return;
    const saved = readDailyDraft(`skilldrill_sim_draft:${params.code}:${language}`);
    if (saved && saved.trim().length > 0) {
      codeByLangRef.current[language] = saved;
      const frameId = window.requestAnimationFrame(() => setCode(saved));
      return () => window.cancelAnimationFrame(frameId);
    }
  }, [params?.code, language]);

  useEffect(() => {
    if (!params?.code) return;
    const timer = window.setTimeout(() => {
      if (code !== (SIMULATION_TEMPLATES[language] ?? "")) {
        writeDailyDraft(`skilldrill_sim_draft:${params.code}:${language}`, code);
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [params?.code, language, code]);

  useEffect(() => {
    if (!params?.code) return;
    getSimulationProblem(params.code)
      .then((res) => setProblem(res))
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load problem."),
      );
  }, [params?.code]);

  useEffect(() => {
    listSimulationProblems({ page: 1, limit: 50 })
      .then((res) => {
        setCatalog(res.items);
        setTotalCount(res.total);
      })
      .catch(() => undefined);
  }, []);

  const { prevCode, nextCode, solvedCount } = useMemo(() => {
    const idx = catalog.findIndex(
      (p) => p.code.toUpperCase() === (params?.code ?? "").toUpperCase(),
    );
    return {
      prevCode: idx > 0 ? catalog[idx - 1]?.code : null,
      nextCode: idx >= 0 && idx < catalog.length - 1 ? catalog[idx + 1]?.code : null,
      solvedCount: catalog.filter((p) => p.solved).length,
    };
  }, [catalog, params?.code]);

  const parsedExample = useMemo(
    () =>
      problem
        ? parseSimulationExample(problem.exampleText, problem.inputFormat)
        : { sampleInput: "", sampleOutput: "", explanation: null },
    [problem],
  );

  const statementParagraphs = useMemo(
    () =>
      problem ? splitReadableParagraphs(formatPowersOfTen(problem.statement)) : [],
    [problem],
  );

  const inputFormatLines = useMemo(
    () => (problem ? splitInputLines(formatPowersOfTen(problem.inputFormat)) : []),
    [problem],
  );

  async function handleCopySampleInput() {
    if (!parsedExample.sampleInput) return;
    try {
      await navigator.clipboard.writeText(parsedExample.sampleInput);
      setCopiedInput(true);
      window.setTimeout(() => setCopiedInput(false), 1800);
    } catch {
      // Fallback: load directly into custom input if clipboard is blocked.
      setStdin(parsedExample.sampleInput);
    }
  }

  async function handleRun() {
    if (!problem || running || submitting) return;
    setRunning(true);
    setError(null);
    setRunResult(null);
    try {
      const res = await runSimulationCode(problem.code, {
        language,
        code,
        stdin,
      });
      setRunResult(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to run code. Please sign in and try again.",
      );
    } finally {
      setRunning(false);
    }
  }

  async function handleSubmit() {
    if (!problem) return;
    setSubmitting(true);
    setError(null);
    setVerdictMsg(null);
    try {
      const res = await submitSimulationSolution(problem.code, { language, code });
      setVerdictMsg(
        `Submission ${res.status}! Rank & contest standings updated.`,
      );
      const refreshed = await getSimulationProblem(problem.code);
      setProblem(refreshed);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Sign in to submit your solution and update your rank.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!problem) {
    return (
      <div className="mx-auto max-w-5xl p-6 text-sm text-muted">
        {error ? <span className="text-danger">{error}</span> : "Loading problem..."}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      {/* Top Navigation Bar matching DSA Problems */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/simulation-arena"
            className="rounded-full border border-border bg-surface-muted px-3.5 py-1.5 font-semibold text-foreground transition hover:border-accent"
          >
            ← All Challenges
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="rounded-full border border-accent/40 bg-accent-soft px-3.5 py-1.5 font-semibold text-accent transition hover:bg-accent hover:text-white"
          >
            ≡ Simulation Bank ({totalCount || catalog.length})
          </button>
          <button
            type="button"
            disabled={!prevCode}
            onClick={() => prevCode && router.push(`/simulation-arena/${prevCode}`)}
            className="rounded-full border border-border bg-surface-muted px-3 py-1.5 font-semibold text-foreground transition hover:border-accent disabled:opacity-40"
          >
            ‹ Prev
          </button>
          <button
            type="button"
            disabled={!nextCode}
            onClick={() => nextCode && router.push(`/simulation-arena/${nextCode}`)}
            className="rounded-full border border-border bg-surface-muted px-3 py-1.5 font-semibold text-foreground transition hover:border-accent disabled:opacity-40"
          >
            Next ›
          </button>
        </div>
        <span className="text-xs font-medium text-muted">
          {solvedCount} solved
        </span>
      </div>

      {/* Problem Switcher Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-full max-w-sm flex-col border-r border-border bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="text-sm font-bold text-foreground">
                Simulation Bank ({totalCount || catalog.length})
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
                    router.push(`/simulation-arena/${item.code}`);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                    item.code === problem.code
                      ? "border-accent bg-accent-soft font-semibold text-accent"
                      : "border-border bg-background text-foreground hover:border-accent"
                  }`}
                >
                  <span className="truncate">
                    <strong className="mr-1.5">{item.code}</strong>
                    {item.title}
                  </span>
                  <span className="ml-2 shrink-0 text-[10px] text-muted">
                    {item.solved ? "✓" : item.difficulty}
                  </span>
                </button>
              ))}
            </div>
          </aside>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Statement, Diagram & Constraints */}
        <section className="space-y-4 rounded-2xl border border-border bg-surface-solid p-5 lg:col-span-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span className="rounded-md bg-accent-soft px-2 py-0.5 text-accent">
                {problem.code}
              </span>
              <span className="rounded-md border border-border px-2 py-0.5 text-foreground">
                {problem.difficulty}
              </span>
              <span className="text-muted">{problem.domain}</span>
              <span className="ml-auto text-muted">{problem.acceptedCount} accepted</span>
            </div>
            <h1 className="mt-2 text-xl font-bold text-foreground">{problem.title}</h1>
            <div className="mt-2 space-y-2 text-[13px] leading-relaxed text-foreground">
              {statementParagraphs.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>
          </div>

          {problem.diagramSpecJson && (
            <SimulationDiagram spec={problem.diagramSpecJson} />
          )}

          <div className="grid gap-3 rounded-xl border border-border bg-background p-4 text-xs">
            <div>
              <span className="font-bold text-foreground">Input Format</span>
              <div className="mt-1 space-y-0.5 text-muted">
                {inputFormatLines.map((line, idx) => (
                  <p key={idx}>{line}</p>
                ))}
              </div>
            </div>
            <div>
              <span className="font-bold text-foreground">Output Format</span>
              <p className="mt-1 text-muted">{formatPowersOfTen(problem.outputFormat)}</p>
            </div>

            <div className="space-y-2 border-t border-border pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-foreground">Sample Input</span>
                {parsedExample.sampleInput && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopySampleInput()}
                      className="rounded-lg border border-border bg-surface-muted px-2.5 py-1 text-[11px] font-semibold text-foreground transition hover:border-accent"
                    >
                      {copiedInput ? "Copied!" : "Copy Input"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setStdin(parsedExample.sampleInput)}
                      className="rounded-lg border border-accent/40 bg-accent-soft px-2.5 py-1 text-[11px] font-semibold text-accent transition hover:bg-accent hover:text-white"
                    >
                      Use in Custom Input
                    </button>
                  </div>
                )}
              </div>
              <pre className="select-all overflow-x-auto whitespace-pre-wrap rounded-lg border border-border bg-surface-muted p-2.5 font-mono text-xs text-foreground">
                {parsedExample.sampleInput || formatPowersOfTen(problem.exampleText)}
              </pre>

              {parsedExample.sampleOutput && (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-foreground">Expected Output</span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard
                          ?.writeText(parsedExample.sampleOutput)
                          .then(() => {
                            setCopiedOutput(true);
                            window.setTimeout(() => setCopiedOutput(false), 1800);
                          })
                          .catch(() => {});
                      }}
                      className="rounded-lg border border-border bg-surface-muted px-2.5 py-1 text-[11px] font-semibold text-foreground transition hover:border-accent"
                    >
                      {copiedOutput ? "Copied!" : "Copy Output"}
                    </button>
                  </div>
                  <pre className="mt-1 select-all overflow-x-auto whitespace-pre-wrap rounded-lg border border-border bg-surface-muted p-2.5 font-mono text-xs text-accent">
                    {parsedExample.sampleOutput}
                  </pre>
                </div>
              )}

              {parsedExample.explanation && (
                <p className="text-[11px] leading-relaxed text-muted">
                  <strong className="text-foreground">Explanation: </strong>
                  {parsedExample.explanation}
                </p>
              )}
            </div>

            <div className="border-t border-border pt-3">
              <span className="font-bold text-foreground">Constraints</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {formatPowersOfTen(problem.constraintsText)
                  .split(";")
                  .map((c) => c.trim())
                  .filter(Boolean)
                  .map((constraint, idx) => (
                    <code
                      key={idx}
                      className="rounded-md border border-border bg-surface-muted px-2 py-0.5 font-mono text-[11px] text-muted"
                    >
                      {constraint}
                    </code>
                  ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface-muted p-3 text-xs">
            <button
              type="button"
              onClick={() => setShowApproach((v) => !v)}
              className="font-semibold text-accent"
            >
              {showApproach ? "Hide Optimal Approach" : "Show Optimal Approach & Complexity"}
            </button>
            {showApproach && (
              <div className="mt-2 space-y-1 text-foreground">
                <p>{formatPowersOfTen(problem.optimalApproach)}</p>
                <p className="font-semibold text-muted">Complexity: {problem.complexity}</p>
              </div>
            )}
          </div>
        </section>

        {/* Right: Code Editor & Submit */}
        <section
          className={
            isEditorFullscreen
              ? "fixed inset-0 z-50 flex min-w-0 flex-col bg-surface p-5 shadow-lg"
              : "flex min-w-0 flex-col rounded-2xl border border-border bg-surface p-5 lg:col-span-7"
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <select
              aria-label="Programming language"
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground"
            >
              <option value="cpp">C++20</option>
              <option value="python">Python 3</option>
              <option value="javascript">JavaScript (Node)</option>
              <option value="java">Java 21</option>
            </select>

            <div className="flex flex-wrap items-center gap-2">
              <FormatDocumentButton
                value={code}
                language={language}
                onFormat={(formatted) => setCode(formatted)}
                editorRef={editorInstanceRef}
                disabled={running || submitting}
                size="md"
              />
              <button
                type="button"
                onClick={() => setIsEditorFullscreen((v) => !v)}
                className="rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-surface-muted"
              >
                {isEditorFullscreen ? "Exit Full Page" : "Full Page"}
              </button>
              <button
                type="button"
                disabled={running || submitting}
                onClick={() => void handleRun()}
                className="rounded-xl border border-border-strong bg-surface-muted px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-border disabled:opacity-50"
              >
                {running ? "Running..." : "Run Code"}
              </button>
              <button
                type="button"
                disabled={submitting || running}
                onClick={() => void handleSubmit()}
                className="rounded-xl bg-accent px-5 py-2 text-xs font-semibold text-accent-foreground disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Submit Solution"}
              </button>
            </div>
          </div>

          {error && (
            <div className="mb-3 rounded-xl border border-danger/40 bg-danger/10 p-2.5 text-xs text-danger">
              {error}
            </div>
          )}
          {verdictMsg && (
            <div className="mb-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              {verdictMsg}
            </div>
          )}

          <div
            className={
              isEditorFullscreen
                ? "min-w-0 flex-1 overflow-hidden rounded-xl border border-border bg-background"
                : "min-h-[540px] min-w-0 flex-1 overflow-hidden rounded-xl border border-border bg-background"
            }
          >
            <MonacoEditor
              height={isEditorFullscreen ? "calc(100vh - 120px)" : "540px"}
              language={language === "cpp" ? "cpp" : language}
              value={code}
              onChange={(v) => setCode(v ?? "")}
              beforeMount={(monaco) => {
                defineAntigravityMonacoTheme(monaco);
              }}
              onMount={(editor, monaco) => {
                editorInstanceRef.current = editor;
                monacoRef.current = monaco;
                monaco.editor.setTheme(
                  isDarkTheme ? ANTIGRAVITY_DARK_THEME_NAME : "light",
                );
              }}
              theme={isDarkTheme ? ANTIGRAVITY_DARK_THEME_NAME : ANTIGRAVITY_LIGHT_THEME_NAME}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                lineHeight: 22,
                wordWrap: "on",
                wrappingIndent: "indent",
                scrollBeyondLastLine: false,
                overviewRulerBorder: false,
                automaticLayout: true,
                padding: { top: 12, bottom: 12 },
              }}
            />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="simulation-stdin"
                className="text-xs font-semibold text-foreground"
              >
                Custom Input (stdin)
              </label>
              <textarea
                id="simulation-stdin"
                rows={4}
                value={stdin}
                onChange={(e) => setStdin(e.target.value)}
                spellCheck={false}
                placeholder="Paste sample input here..."
                className="w-full rounded-xl border border-border bg-background p-2.5 font-mono text-xs text-foreground outline-none focus:border-accent"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">Output</span>
                {runResult && (
                  <span className="text-[11px] font-medium text-muted">
                    {runResult.status} · {runResult.executionTimeMs} ms
                  </span>
                )}
              </div>
              <div className="min-h-[92px] flex-1 overflow-auto rounded-xl border border-border bg-background p-2.5 font-mono text-xs text-foreground">
                {running ? (
                  <span className="text-muted">Running code...</span>
                ) : !runResult ? (
                  <span className="text-muted">
                    Click &quot;Run Code&quot; to test your solution against custom input.
                  </span>
                ) : (
                  <div className="space-y-2 whitespace-pre-wrap break-words">
                    {runResult.compileOutput && (
                      <div className="text-danger">
                        <div className="font-semibold">Compilation Error:</div>
                        <pre className="mt-0.5 whitespace-pre-wrap">{runResult.compileOutput}</pre>
                      </div>
                    )}
                    {runResult.stderr && (
                      <div className="text-danger">
                        <div className="font-semibold">Stderr:</div>
                        <pre className="mt-0.5 whitespace-pre-wrap">{runResult.stderr}</pre>
                      </div>
                    )}
                    {!runResult.compileOutput && !runResult.stderr && (
                      <pre className="whitespace-pre-wrap">
                        {runResult.output || "(No output produced.)"}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
