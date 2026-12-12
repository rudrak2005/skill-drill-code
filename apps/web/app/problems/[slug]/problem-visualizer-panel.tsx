"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { PublicProblem } from "../../../lib/problems-api";
import { Icon } from "../../../components/ui/icons";
import { Tooltip } from "../../../components/ui/tooltip";
import {
  buildProblemVisualization,
  VISUALIZER_GRAPH_EDGES,
  VISUALIZER_GRAPH_NODES,
} from "../../../lib/dsa-visualizer";

function edgeKey(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

export function ProblemVisualizerPanel({
  problem,
  userCode,
  unlocked,
}: {
  problem: PublicProblem;
  userCode: string;
  unlocked: boolean;
}) {
  const initial = useMemo(() => buildProblemVisualization(problem), [problem]);
  const [arrayInput, setArrayInput] = useState(initial.defaultArray.join(", "));
  const [targetInput, setTargetInput] = useState(String(initial.defaultTarget));
  const [viz, setViz] = useState(initial);
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(550);
  const [expanded, setExpanded] = useState(true);
  const [largeSize, setLargeSize] = useState(false);

  useEffect(() => {
    if (!largeSize) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLargeSize(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [largeSize]);

  useEffect(() => {
    const next = buildProblemVisualization(problem);
    setViz(next);
    setArrayInput(next.defaultArray.join(", "));
    setTargetInput(String(next.defaultTarget));
    setStepIdx(0);
    setPlaying(false);
  }, [problem]);

  useEffect(() => {
    if (!playing || viz.frames.length === 0) return;
    const timer = setInterval(() => {
      setStepIdx((prev) => {
        if (prev >= viz.frames.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, speedMs);
    return () => clearInterval(timer);
  }, [playing, speedMs, viz.frames.length]);

  const activeFrame = viz.frames[stepIdx] ?? viz.frames[0] ?? null;
  const maxVal = useMemo(() => {
    const arr = activeFrame?.arrayState ?? [];
    return Math.max(1, ...arr.map((v) => Math.abs(v)));
  }, [activeFrame]);
  const codeLines = useMemo(() => {
    const src = userCode.trim() ? userCode : "// Write your solution in the editor above";
    return src.split("\n");
  }, [userCode]);
  const activeUserLine = useMemo(() => {
    if (!activeFrame || viz.frames.length <= 1) return 1;
    const ratio = stepIdx / (viz.frames.length - 1);
    return Math.min(codeLines.length, Math.max(1, Math.round(ratio * (codeLines.length - 1)) + 1));
  }, [activeFrame, codeLines.length, stepIdx, viz.frames.length]);
  const isGraphMode =
    viz.algorithmKey === "dfs-graph" || viz.algorithmKey === "bfs-graph";

  const handleApplyInput = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedArr = arrayInput
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n));
    const parsedTarget = Number(targetInput);
    const next = buildProblemVisualization(
      problem,
      parsedArr.length >= 2 ? parsedArr : undefined,
      Number.isFinite(parsedTarget) ? parsedTarget : undefined,
    );
    setViz(next);
    setStepIdx(0);
    setPlaying(true);
  };

  return (
    <>
      {largeSize && (
        <div
          aria-hidden="true"
          onClick={() => setLargeSize(false)}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs"
        />
      )}
      <section
        className={
          largeSize
            ? "fixed inset-4 z-50 flex flex-col overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-2xl"
            : "min-w-0 overflow-hidden rounded-2xl border border-border bg-surface p-5 sm:p-6"
        }
      >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-foreground">
              Algorithm Visualizer &amp; Code Playback
            </h2>
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
              {viz.algorithmLabel}
            </span>
            <span className="rounded-full border border-border bg-surface-muted px-2 py-0.5 font-mono text-[11px] text-muted">
              Time {viz.timeComplexity} · Space {viz.spaceComplexity}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted">
            Live dry-run &amp; step-by-step execution trace generated from{" "}
            <strong className="text-foreground">{problem.title}</strong> sample input.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Tooltip label={largeSize ? "Exit Large Visualizer" : "Enlarge Visualizer"}>
            <button
              type="button"
              aria-label={largeSize ? "Exit Large Visualizer" : "Enlarge Visualizer"}
              onClick={() => {
                setExpanded(true);
                setLargeSize((prev) => !prev);
              }}
              className="inline-flex size-8 items-center justify-center rounded-xl border border-border bg-background text-muted transition hover:border-accent/50 hover:bg-surface-muted hover:text-foreground"
            >
              <Icon name={largeSize ? "minimize" : "maximize"} size={14} />
            </button>
          </Tooltip>
          <Link
            href={`/visualization?slug=${encodeURIComponent(problem.slug)}`}
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-accent/50 hover:text-accent"
          >
            Full Studio ↗
          </Link>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="rounded-xl border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground hover:bg-background"
          >
            {expanded ? "Hide" : "Show"}
          </button>
        </div>
      </div>

      {expanded && !unlocked && (
        <div className="mt-4 rounded-xl border border-dashed border-border bg-background/70 p-6 text-center">
          <p className="text-sm font-semibold text-foreground">
            Visualizer unlocks after you run or submit your code
          </p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted">
            Write your own solution in the code editor above and click{" "}
            <strong className="text-foreground">Run code</strong> or{" "}
            <strong className="text-foreground">Submit solution</strong> to step through your execution trace without answer spoilers.
          </p>
        </div>
      )}

      {expanded && unlocked && (
        <div className="mt-5 space-y-4">
          {/* Controls & Custom Input */}
          <form
            onSubmit={handleApplyInput}
            className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-background/60 p-3"
          >
            {!isGraphMode && (
              <>
                <label className="min-w-[180px] flex-1 text-xs font-medium text-muted">
                  Sample Array
                  <input
                    type="text"
                    value={arrayInput}
                    onChange={(e) => setArrayInput(e.target.value)}
                    className="mt-1 h-8 w-full rounded-lg border border-border bg-surface px-2.5 font-mono text-xs text-foreground outline-none focus:border-accent"
                  />
                </label>
                <label className="w-24 text-xs font-medium text-muted">
                  Target / k
                  <input
                    type="text"
                    value={targetInput}
                    onChange={(e) => setTargetInput(e.target.value)}
                    className="mt-1 h-8 w-full rounded-lg border border-border bg-surface px-2.5 font-mono text-xs text-foreground outline-none focus:border-accent"
                  />
                </label>
                <button
                  type="submit"
                  className="h-8 rounded-lg bg-accent px-3 text-xs font-semibold text-white transition hover:brightness-110"
                >
                  Run Trace
                </button>
              </>
            )}

            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIdx((p) => Math.max(0, p - 1));
                }}
                disabled={stepIdx === 0}
                className="h-8 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground hover:bg-surface-muted disabled:opacity-40"
              >
                ◀ Prev
              </button>
              <button
                type="button"
                onClick={() => {
                  if (stepIdx >= viz.frames.length - 1) setStepIdx(0);
                  setPlaying((p) => !p);
                }}
                className="h-8 rounded-lg bg-accent px-3 text-xs font-semibold text-white hover:brightness-110"
              >
                {playing ? "Pause" : "▶ Play"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIdx((p) => Math.min(viz.frames.length - 1, p + 1));
                }}
                disabled={stepIdx >= viz.frames.length - 1}
                className="h-8 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground hover:bg-surface-muted disabled:opacity-40"
              >
                Next ▶
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIdx(0);
                }}
                className="h-8 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-muted hover:text-foreground"
              >
                Reset
              </button>
              <select
                aria-label="Playback speed"
                value={speedMs}
                onChange={(e) => setSpeedMs(Number(e.target.value))}
                className="h-8 rounded-lg border border-border bg-surface px-2 text-xs text-foreground outline-none"
              >
                <option value={900}>0.5×</option>
                <option value={550}>1×</option>
                <option value={250}>2×</option>
              </select>
            </div>
          </form>

          {/* Visual Canvas + Code Playback */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7">
              {isGraphMode && activeFrame ? (
                <div className="overflow-hidden rounded-xl border border-border bg-neutral-950">
                  <div className={largeSize ? "h-[360px] w-full p-2" : "h-[250px] w-full p-2"}>
                    <svg viewBox="0 0 760 310" className="h-full w-full">
                      {VISUALIZER_GRAPH_EDGES.map((e) => {
                        const n1 = VISUALIZER_GRAPH_NODES.find((n) => n.id === e.u);
                        const n2 = VISUALIZER_GRAPH_NODES.find((n) => n.id === e.v);
                        if (!n1 || !n2) return null;
                        const ek = edgeKey(e.u, e.v);
                        const isVisited = activeFrame.graphState?.visitedEdges.includes(ek);
                        const isActive = activeFrame.graphState?.activeEdge === ek;
                        return (
                          <line
                            key={ek}
                            x1={n1.x}
                            y1={n1.y}
                            x2={n2.x}
                            y2={n2.y}
                            stroke={isActive ? "#f59e0b" : isVisited ? "#16a34a" : "#dc2626"}
                            strokeWidth={isActive ? 4 : isVisited ? 3 : 1.75}
                          />
                        );
                      })}
                      {VISUALIZER_GRAPH_NODES.map((node) => {
                        const isCurrent = activeFrame.graphState?.activeNode === node.id;
                        const isVisited = activeFrame.graphState?.visitedNodes.includes(node.id);
                        return (
                          <g key={node.id}>
                            <circle
                              cx={node.x}
                              cy={node.y}
                              r={isCurrent ? 18 : 15}
                              fill={isCurrent ? "#f59e0b" : isVisited ? "#15803d" : "#dc2626"}
                              stroke="#d1d5db"
                              strokeWidth="2"
                            />
                            <text
                              x={node.x}
                              y={node.y + 4}
                              textAnchor="middle"
                              fill="#ffffff"
                              fontSize="12"
                              fontWeight="700"
                            >
                              {node.id}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                  <div className="border-t border-neutral-800 bg-neutral-900 px-3 py-2 text-xs text-neutral-200">
                    {activeFrame.note}
                  </div>
                </div>
              ) : activeFrame ? (
                <div className="flex h-full flex-col justify-between rounded-xl border border-border bg-surface-muted/60 p-4">
                  <div className="flex h-48 items-end justify-center gap-1.5 border-b border-border/60 pb-2">
                    {activeFrame.arrayState.map((val, idx) => {
                      const isCurrent = activeFrame.highlightIndices.includes(idx);
                      const isSorted = activeFrame.sortedIndices?.includes(idx);
                      const barHeightPx = Math.max(
                        18,
                        Math.round((Math.abs(val) / maxVal) * 148),
                      );
                      const barColor = isCurrent
                        ? "bg-amber-500 border-amber-600"
                        : isSorted
                          ? "bg-emerald-500 border-emerald-600"
                          : "bg-sky-500 border-sky-600";
                      return (
                        <div
                          key={idx}
                          className="flex h-full flex-1 max-w-[40px] flex-col items-center justify-end gap-1"
                        >
                          <span className="font-mono text-[10px] font-semibold text-foreground tabular-nums">
                            {val}
                          </span>
                          <div
                            style={{ height: `${barHeightPx}px` }}
                            className={`w-full rounded-t border transition-all duration-300 ${barColor}`}
                          />
                          <span className="font-mono text-[10px] text-muted tabular-nums">
                            {idx}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-foreground">{activeFrame.note}</span>
                    <span className="font-mono text-[11px] text-muted">
                      Step {stepIdx + 1}/{viz.frames.length}
                    </span>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex flex-col gap-3 lg:col-span-5">
              <div className="overflow-hidden rounded-xl border border-border bg-background">
                <div className="flex items-center justify-between border-b border-border bg-surface-muted/50 px-3 py-2 text-[11px] font-semibold text-muted">
                  <span>Your Code Playback</span>
                  <span>Line {activeUserLine}</span>
                </div>
                <pre className="max-h-44 overflow-auto p-2.5 font-mono text-[11px] leading-5">
                  {codeLines.map((ln, idx) => {
                    const lineNo = idx + 1;
                    const active = activeUserLine === lineNo;
                    return (
                      <div
                        key={lineNo}
                        className={`flex gap-2 rounded px-1.5 ${
                          active ? "bg-accent-soft font-semibold text-accent" : "text-foreground/90"
                        }`}
                      >
                        <span className="w-4 shrink-0 select-none text-right text-muted">
                          {lineNo}
                        </span>
                        <span className="whitespace-pre">{ln}</span>
                      </div>
                    );
                  })}
                </pre>
              </div>

              <div className="rounded-xl border border-border bg-background p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Variables &amp; Expected Output
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {activeFrame &&
                    Object.entries(activeFrame.variables).map(([k, v]) => (
                      <span
                        key={k}
                        className="rounded-md border border-border bg-surface-muted px-2 py-0.5 font-mono text-[11px] text-foreground"
                      >
                        {k}: <strong>{String(v)}</strong>
                      </span>
                    ))}
                </div>
                {viz.expectedOutput !== "—" && (
                  <p className="mt-2 text-[11px] text-muted">
                    Sample Expected Output:{" "}
                    <code className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-foreground">
                      {viz.expectedOutput}
                    </code>
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
    </>
  );
}
