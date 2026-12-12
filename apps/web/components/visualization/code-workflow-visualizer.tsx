"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "../ui/icons";
import { Tooltip } from "../ui/tooltip";

type FlowchartStage = "start" | "init" | "compare" | "branch" | "end";

interface TraceStep {
  lineNumber: number;
  codeLine: string;
  stage: FlowchartStage;
  note: string;
  isLooping: boolean;
}

const DEFAULT_CUSTOM_CODE = `function twoPointerOrSort(arr) {
  let left = 0;
  let right = arr.length - 1;
  while (left < right) {
    if (arr[left] > arr[right]) {
      [arr[left], arr[right]] = [arr[right], arr[left]];
    }
    left++;
    right--;
  }
  return arr;
}`;

function classifyCodeLine(line: string, idx: number, total: number): TraceStep {
  const trimmed = line.trim();
  if (idx === 0) {
    return {
      lineNumber: idx + 1,
      codeLine: line,
      stage: "start",
      note: "Entry point: function / main execution begins.",
      isLooping: false,
    };
  }
  if (idx === total - 1 || /\b(return|print|cout|console\.log|System\.out)\b/.test(trimmed)) {
    return {
      lineNumber: idx + 1,
      codeLine: line,
      stage: "end",
      note: `Output / return step: ${trimmed.slice(0, 70)}`,
      isLooping: false,
    };
  }
  if (/\b(for|while)\s*\(/.test(trimmed) || /^(for|while)\b/.test(trimmed)) {
    return {
      lineNumber: idx + 1,
      codeLine: line,
      stage: "compare",
      note: `Loop condition check: ${trimmed.slice(0, 70)}`,
      isLooping: false,
    };
  }
  if (/\b(if|else if|switch)\b/.test(trimmed) || /\bswap\b|\b\[.*\]\s*=/.test(trimmed)) {
    return {
      lineNumber: idx + 1,
      codeLine: line,
      stage: "branch",
      note: `Condition / swap check: ${trimmed.slice(0, 70)}`,
      isLooping: true,
    };
  }
  if (/\b(let|const|var|int|long|vector|auto|def)\b/.test(trimmed) || /=/.test(trimmed)) {
    return {
      lineNumber: idx + 1,
      codeLine: line,
      stage: "init",
      note: `Initialize / update state: ${trimmed.slice(0, 70)}`,
      isLooping: false,
    };
  }
  return {
    lineNumber: idx + 1,
    codeLine: line,
    stage: "compare",
    note: `Execute step: ${trimmed.slice(0, 70)}`,
    isLooping: false,
  };
}

function buildTraceSteps(sourceCode: string): TraceStep[] {
  const rawLines = sourceCode.split(/\r?\n/);
  const meaningful: Array<{ line: string; originalIdx: number }> = [];

  rawLines.forEach((line, i) => {
    const t = line.trim();
    if (!t || t === "{" || t === "}" || t.startsWith("//") || t.startsWith("#include") || t.startsWith("using ")) {
      return;
    }
    meaningful.push({ line, originalIdx: i });
  });

  if (meaningful.length === 0) {
    return [
      {
        lineNumber: 1,
        codeLine: "// Paste or write code to visualize workflow",
        stage: "start",
        note: "Add code to trace its execution workflow.",
        isLooping: false,
      },
    ];
  }

  return meaningful.map((entry, pos) => {
    const classified = classifyCodeLine(entry.line, pos, meaningful.length);
    return {
      ...classified,
      lineNumber: entry.originalIdx + 1,
    };
  });
}

function parseInputNumbers(input: string): number[] {
  const nums = (input.match(/-?\d+/g) ?? [])
    .map(Number)
    .filter((n) => Number.isFinite(n));
  return nums.slice(0, 14);
}

export function CodeWorkflowVisualizer({
  initialCode,
  initialInput = "8, 3, 12, 5, 1, 9",
  onSyncFromEditor,
  title = "Live Code & Workflow Visualizer",
}: {
  initialCode?: string;
  initialInput?: string;
  onSyncFromEditor?: () => { code: string; input?: string };
  title?: string;
}) {
  const [customCode, setCustomCode] = useState(
    initialCode?.trim() ? initialCode : DEFAULT_CUSTOM_CODE,
  );
  const [sampleInput, setSampleInput] = useState(initialInput);
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen]);

  const steps = useMemo(() => buildTraceSteps(customCode), [customCode]);
  const arrayPreview = useMemo(() => parseInputNumbers(sampleInput), [sampleInput]);
  const safeStepIdx = Math.min(stepIdx, Math.max(0, steps.length - 1));
  const activeStep = steps[safeStepIdx] ?? steps[0];

  useEffect(() => {
    if (!playing) return;
    if (safeStepIdx >= steps.length - 1) {
      return;
    }
    const timer = window.setTimeout(() => {
      setStepIdx((prev) => {
        const next = prev + 1;
        if (next >= steps.length - 1) {
          setPlaying(false);
        }
        return Math.min(next, steps.length - 1);
      });
    }, 850);
    return () => window.clearTimeout(timer);
  }, [playing, safeStepIdx, steps.length]);

  const stage = activeStep?.stage ?? "start";
  const isStart = stage === "start" || stage === "init";
  const isCompare = stage === "compare" || stage === "branch";
  const isEnd = stage === "end";
  const isLooping = Boolean(activeStep?.isLooping);
  const maxVal = Math.max(1, ...arrayPreview.map((v) => Math.abs(v)));

  return (
    <>
      {isFullscreen && (
        <div
          aria-hidden="true"
          onClick={() => setIsFullscreen(false)}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs"
        />
      )}
      <section
        className={
          isFullscreen
            ? "fixed inset-4 z-50 flex flex-col space-y-4 overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-2xl"
            : "space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5"
        }
      >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          <p className="text-xs text-muted">
            Step-by-step live workflow flowchart &amp; custom code execution trace
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/visualization"
            className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-accent/50 hover:text-accent"
          >
            Launch Visual ↗
          </Link>
          <Tooltip label={isFullscreen ? "Exit Fullscreen" : "Fullscreen Visualizer"}>
            <button
              type="button"
              aria-label={isFullscreen ? "Exit Fullscreen" : "Fullscreen Visualizer"}
              onClick={() => setIsFullscreen((prev) => !prev)}
              className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-background text-muted transition hover:border-accent/50 hover:bg-surface-muted hover:text-foreground"
            >
              <Icon name={isFullscreen ? "minimize" : "maximize"} size={14} />
            </button>
          </Tooltip>
          {onSyncFromEditor && (
            <button
              type="button"
              onClick={() => {
                const synced = onSyncFromEditor();
                if (synced.code.trim()) setCustomCode(synced.code);
                if (synced.input !== undefined) setSampleInput(synced.input);
                setStepIdx(0);
                setPlaying(false);
              }}
              className="rounded-lg border border-accent/40 bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent hover:text-white"
            >
              Load Editor Code
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setStepIdx((prev) => Math.max(0, prev - 1));
              setPlaying(false);
            }}
            disabled={safeStepIdx === 0}
            className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground disabled:opacity-40"
          >
            Prev
          </button>
          <button
            type="button"
            onClick={() => {
              if (safeStepIdx >= steps.length - 1) {
                setStepIdx(0);
              }
              setPlaying((p) => !p);
            }}
            className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-white transition hover:brightness-110"
          >
            {playing ? "Pause" : "Play"}
          </button>
          <button
            type="button"
            onClick={() => {
              setStepIdx((prev) => Math.min(steps.length - 1, prev + 1));
              setPlaying(false);
            }}
            disabled={safeStepIdx >= steps.length - 1}
            className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground disabled:opacity-40"
          >
            Next
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setStepIdx(0);
            }}
            className="rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 text-xs font-medium text-foreground"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Custom Code + Sample Array Input */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <div>
            <label
              htmlFor="visualizer-custom-code"
              className="mb-1 block text-xs font-semibold text-foreground"
            >
              Custom Code (Edit or Paste Any Solution)
            </label>
            <textarea
              id="visualizer-custom-code"
              rows={8}
              value={customCode}
              onChange={(e) => {
                setCustomCode(e.target.value);
                setStepIdx(0);
                setPlaying(false);
              }}
              spellCheck={false}
              className="w-full rounded-xl border border-border bg-background p-3 font-mono text-xs leading-5 text-foreground outline-none focus:border-accent"
            />
          </div>

          <div>
            <label
              htmlFor="visualizer-custom-input"
              className="mb-1 block text-xs font-semibold text-foreground"
            >
              Sample Data / Input Values
            </label>
            <input
              id="visualizer-custom-input"
              type="text"
              value={sampleInput}
              onChange={(e) => setSampleInput(e.target.value)}
              placeholder="e.g. 8, 3, 12, 5, 1, 9"
              className="h-9 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground outline-none focus:border-accent"
            />
          </div>

          {/* Active Line Trace */}
          <div className="rounded-xl border border-border bg-background p-3">
            <div className="flex items-center justify-between text-[11px] font-semibold text-muted">
              <span>
                Step {safeStepIdx + 1} / {steps.length} (Line {activeStep?.lineNumber})
              </span>
              <span className="text-accent">{activeStep?.note}</span>
            </div>
            <div className="mt-2 max-h-36 space-y-0.5 overflow-y-auto font-mono text-[11px]">
              {steps.map((s, idx) => (
                <button
                  key={`${s.lineNumber}-${idx}`}
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIdx(idx);
                  }}
                  className={`flex w-full items-center gap-2 rounded px-2 py-0.5 text-left transition ${
                    idx === safeStepIdx
                      ? "bg-accent-soft font-semibold text-accent"
                      : "text-muted hover:bg-surface-muted hover:text-foreground"
                  }`}
                >
                  <span className="w-6 shrink-0 text-right opacity-60">
                    {s.lineNumber}
                  </span>
                  <span className="truncate">{s.codeLine}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Live Workflow Flowchart + Array Bars */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-surface-muted p-4 lg:col-span-5">
          <div className="flex items-center justify-between text-xs font-medium text-muted">
            <span>Live Workflow Flowchart</span>
            <span className="tabular-nums">
              {isEnd ? "Done" : playing ? "Running" : "Paused"}
            </span>
          </div>

          <svg
            viewBox="0 0 260 320"
            className="mx-auto h-64 w-full max-w-[260px]"
          >
            <defs>
              <marker
                id="dsa-fc-arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" />
              </marker>
            </defs>

            {/* START */}
            <ellipse
              cx="105"
              cy="24"
              rx="46"
              ry="16"
              className={`stroke-2 transition-all duration-300 ${
                stage === "start"
                  ? "fill-accent stroke-accent"
                  : "fill-surface stroke-border"
              }`}
            />
            <text
              x="105"
              y="28"
              textAnchor="middle"
              fontSize="11"
              fontWeight="600"
              fill={stage === "start" ? "#ffffff" : "currentColor"}
            >
              START
            </text>

            <line
              x1="105"
              y1="40"
              x2="105"
              y2="62"
              stroke="currentColor"
              strokeWidth="2"
              className="text-muted"
              markerEnd="url(#dsa-fc-arrow)"
            />

            {/* INIT POINTERS & ARRAY */}
            <rect
              x="25"
              y="64"
              width="160"
              height="32"
              rx="6"
              className={`stroke-2 transition-all duration-300 ${
                isStart
                  ? "fill-accent stroke-accent"
                  : "fill-surface stroke-border"
              }`}
            />
            <text
              x="105"
              y="84"
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill={isStart ? "#ffffff" : "currentColor"}
            >
              INIT POINTERS &amp; ARRAY
            </text>

            <line
              x1="105"
              y1="96"
              x2="105"
              y2="122"
              stroke="currentColor"
              strokeWidth="2"
              className="text-muted"
              markerEnd="url(#dsa-fc-arrow)"
            />

            {/* COMPARE ELEMENTS */}
            <rect
              x="25"
              y="124"
              width="160"
              height="32"
              rx="6"
              className={`stroke-2 transition-all duration-300 ${
                isCompare
                  ? "fill-accent stroke-accent"
                  : "fill-surface stroke-border"
              }`}
            />
            <text
              x="105"
              y="144"
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill={isCompare ? "#ffffff" : "currentColor"}
            >
              COMPARE ELEMENTS
            </text>

            <line
              x1="105"
              y1="156"
              x2="105"
              y2="182"
              stroke="currentColor"
              strokeWidth="2"
              className="text-muted"
              markerEnd="url(#dsa-fc-arrow)"
            />

            {/* DIAMOND: SWAP / MORE? */}
            <polygon
              points="105,184 168,214 105,244 42,214"
              className={`stroke-2 transition-all duration-300 ${
                isLooping
                  ? "fill-amber-500/20 stroke-amber-500"
                  : "fill-surface stroke-border"
              }`}
            />
            <text
              x="105"
              y="218"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="600"
              fill="currentColor"
            >
              SWAP / MORE?
            </text>

            {/* YES Loop Back */}
            <path
              d="M 168 214 L 222 214 L 222 140 L 188 140"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className={isLooping ? "text-amber-500" : "text-muted"}
              markerEnd="url(#dsa-fc-arrow)"
            />
            <rect
              x="196"
              y="170"
              width="28"
              height="16"
              rx="4"
              className="fill-surface stroke-border"
            />
            <text
              x="210"
              y="181"
              textAnchor="middle"
              fontSize="9"
              fontWeight="600"
              fill="currentColor"
            >
              YES
            </text>

            {/* NO -> END */}
            <line
              x1="105"
              y1="244"
              x2="105"
              y2="274"
              stroke="currentColor"
              strokeWidth="2"
              className={isEnd ? "text-success" : "text-muted"}
              markerEnd="url(#dsa-fc-arrow)"
            />
            <rect
              x="114"
              y="251"
              width="24"
              height="15"
              rx="4"
              className="fill-surface stroke-border"
            />
            <text
              x="126"
              y="262"
              textAnchor="middle"
              fontSize="9"
              fontWeight="600"
              fill="currentColor"
            >
              NO
            </text>

            {/* END */}
            <ellipse
              cx="105"
              cy="294"
              rx="46"
              ry="16"
              className={`stroke-2 transition-all duration-300 ${
                isEnd
                  ? "fill-success stroke-success"
                  : "fill-surface stroke-border"
              }`}
            />
            <text
              x="105"
              y="298"
              textAnchor="middle"
              fontSize="11"
              fontWeight="600"
              fill={isEnd ? "#ffffff" : "currentColor"}
            >
              END
            </text>
          </svg>

          {arrayPreview.length > 0 && (
            <div className="border-t border-border/70 pt-3">
              <p className="mb-2 text-[11px] font-medium text-muted">
                Input Values Preview
              </p>
              <div className="flex h-16 items-end gap-1.5">
                {arrayPreview.map((val, i) => {
                  const pct = Math.max(20, Math.round((Math.abs(val) / maxVal) * 100));
                  const highlight = safeStepIdx % arrayPreview.length === i;
                  return (
                    <div
                      key={`${val}-${i}`}
                      className="flex flex-1 flex-col items-center gap-1"
                    >
                      <div
                        style={{ height: `${pct}%` }}
                        className={`w-full rounded-t transition-all ${
                          highlight ? "bg-accent" : "bg-border-strong"
                        }`}
                      />
                      <span className="font-mono text-[10px] text-muted">
                        {val}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
    </>
  );
}
