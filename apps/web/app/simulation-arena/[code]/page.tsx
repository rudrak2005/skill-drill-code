"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { SimulationDiagram } from "../../../components/simulation-arena/simulation-diagram";
import { formatPowersOfTen } from "../../../lib/format-math";
import {
  ANTIGRAVITY_DARK_THEME_NAME,
  defineAntigravityMonacoTheme,
  type MonacoInstance,
} from "../../../lib/monaco-theme";
import {
  getSimulationProblem,
  listSimulationProblems,
  submitSimulationSolution,
  type SimulationProblemDetail,
  type SimulationProblemSummary,
} from "../../../lib/simulation-arena-api";
import { useIsDarkTheme } from "../../../lib/use-is-dark-theme";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), { ssr: false });

export default function SimulationProblemDetailPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const isDarkTheme = useIsDarkTheme();
  const monacoRef = useRef<MonacoInstance | null>(null);
  const [problem, setProblem] = useState<SimulationProblemDetail | null>(null);
  const [catalog, setCatalog] = useState<SimulationProblemSummary[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [language, setLanguage] = useState("cpp");
  const [code, setCode] = useState(
    "// Write your deterministic simulation / math solution here\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    return 0;\n}\n",
  );
  const [showApproach, setShowApproach] = useState(false);
  const [isEditorFullscreen, setIsEditorFullscreen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [verdictMsg, setVerdictMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    monacoRef.current?.editor.setTheme(
      isDarkTheme ? ANTIGRAVITY_DARK_THEME_NAME : "light",
    );
  }, [isDarkTheme]);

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
            <p className="mt-2 text-xs leading-relaxed text-foreground">
              {formatPowersOfTen(problem.statement)}
            </p>
          </div>

          {problem.diagramSpecJson && (
            <SimulationDiagram spec={problem.diagramSpecJson} />
          )}

          <div className="grid gap-3 rounded-xl border border-border bg-background p-4 text-xs">
            <div>
              <span className="font-bold text-foreground">Input: </span>
              <span className="text-muted">{formatPowersOfTen(problem.inputFormat)}</span>
            </div>
            <div>
              <span className="font-bold text-foreground">Output: </span>
              <span className="text-muted">{formatPowersOfTen(problem.outputFormat)}</span>
            </div>
            <div>
              <span className="font-bold text-foreground">Example: </span>
              <code className="text-accent">{formatPowersOfTen(problem.exampleText)}</code>
            </div>
            <div>
              <span className="font-bold text-foreground">Constraints: </span>
              <span className="text-muted">{formatPowersOfTen(problem.constraintsText)}</span>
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
              ? "fixed inset-0 z-50 flex flex-col bg-surface p-5 shadow-2xl"
              : "flex flex-col rounded-2xl border border-border bg-surface p-5 lg:col-span-7"
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <select
              aria-label="Programming language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground"
            >
              <option value="cpp">C++20</option>
              <option value="python">Python 3</option>
              <option value="javascript">JavaScript (Node)</option>
              <option value="java">Java 21</option>
            </select>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsEditorFullscreen((v) => !v)}
                className="rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-surface-muted"
              >
                {isEditorFullscreen ? "Exit Full Page" : "Full Page"}
              </button>
              <button
                type="button"
                disabled={submitting}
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
                ? "flex-1 overflow-hidden rounded-xl border border-border bg-background"
                : "min-h-[540px] flex-1 overflow-hidden rounded-xl border border-border bg-background"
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
              onMount={(_editor, monaco) => {
                monacoRef.current = monaco;
                monaco.editor.setTheme(
                  isDarkTheme ? ANTIGRAVITY_DARK_THEME_NAME : "light",
                );
              }}
              theme={isDarkTheme ? ANTIGRAVITY_DARK_THEME_NAME : "light"}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                lineHeight: 22,
                automaticLayout: true,
                padding: { top: 12, bottom: 12 },
              }}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
