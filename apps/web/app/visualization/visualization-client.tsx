"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getPublicProblem,
  listAllPublishedProblems,
  type ProblemSummary,
  type PublicProblem,
} from "../../lib/problems-api";
import { buildProblemVisualization } from "../../lib/dsa-visualizer";

const CodeWorkflowVisualizer = dynamic(
  () =>
    import("../../components/visualization/code-workflow-visualizer").then(
      (m) => m.CodeWorkflowVisualizer,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-64 animate-pulse rounded-lg border border-border bg-surface-solid" />
    ),
  },
);

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface GraphFrameState {
  visitedNodes: number[];
  activeNode: number | null;
  visitedEdges: string[];
  activeEdge: string | null;
}

interface TraceFrame {
  step: number;
  line: number;
  variables: Record<string, string | number | boolean | null>;
  arrayState: number[];
  highlightIndices: number[];
  sortedIndices?: number[];
  graphState?: GraphFrameState;
  comparisons: number;
  swaps: number;
  note: string;
}

interface TraceMetrics {
  totalSteps: number;
  comparisons: number;
  swaps: number;
  timeComplexity: string;
  spaceComplexity: string;
}

interface PlaybackPreset {
  algorithmKey: string;
  title: string;
  timeComplexity: string;
  spaceComplexity: string;
  defaultInput: { array: number[]; target?: number; windowSize?: number };
  code: string;
}

interface SavedTraceSummary {
  id: string;
  title: string;
  algorithmKey: string;
  metricsJson: TraceMetrics;
  createdAt: string;
}

const GRAPH_NODES: Array<{ id: number; x: number; y: number }> = [
  { id: 1, x: 55, y: 75 },
  { id: 12, x: 135, y: 45 },
  { id: 2, x: 90, y: 175 },
  { id: 10, x: 100, y: 265 },
  { id: 8, x: 265, y: 125 },
  { id: 7, x: 420, y: 65 },
  { id: 3, x: 430, y: 265 },
  { id: 11, x: 615, y: 55 },
  { id: 5, x: 690, y: 125 },
  { id: 9, x: 710, y: 260 },
];

const GRAPH_EDGES: Array<{ u: number; v: number; w: number }> = [
  { u: 1, v: 12, w: 10 },
  { u: 1, v: 2, w: 10 },
  { u: 12, v: 2, w: 18 },
  { u: 12, v: 8, w: 21 },
  { u: 2, v: 10, w: 13 },
  { u: 2, v: 8, w: 25 },
  { u: 2, v: 3, w: 3 },
  { u: 10, v: 8, w: 31 },
  { u: 10, v: 3, w: 45 },
  { u: 8, v: 7, w: 21 },
  { u: 8, v: 3, w: 30 },
  { u: 8, v: 9, w: 61 },
  { u: 7, v: 3, w: 28 },
  { u: 7, v: 11, w: 25 },
  { u: 3, v: 11, w: 38 },
  { u: 3, v: 5, w: 40 },
  { u: 3, v: 9, w: 36 },
  { u: 11, v: 5, w: 12 },
  { u: 5, v: 9, w: 21 },
];

const DEFAULT_PRESETS: PlaybackPreset[] = [
  {
    algorithmKey: "bubble-sort",
    title: "Bubble Sort",
    timeComplexity: "O(N^2)",
    spaceComplexity: "O(1)",
    defaultInput: { array: [34, 12, 45, 9, 28, 17, 41, 22, 15, 38] },
    code: `function bubbleSort(arr) {\n  for (let i = 0; i < arr.length - 1; i++) {\n    for (let j = 0; j < arr.length - i - 1; j++) {\n      if (arr[j] > arr[j + 1]) {\n        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];\n      }\n    }\n  }\n  return arr;\n}`,
  },
  {
    algorithmKey: "selection-sort",
    title: "Selection Sort",
    timeComplexity: "O(N^2)",
    spaceComplexity: "O(1)",
    defaultInput: { array: [29, 10, 14, 37, 13, 25, 18, 8, 32, 21] },
    code: `function selectionSort(arr) {\n  for (let i = 0; i < arr.length - 1; i++) {\n    let minIdx = i;\n    for (let j = i + 1; j < arr.length; j++) {\n      if (arr[j] < arr[minIdx]) minIdx = j;\n    }\n    [arr[i], arr[minIdx]] = [arr[minIdx], arr[i]];\n  }\n  return arr;\n}`,
  },
  {
    algorithmKey: "insertion-sort",
    title: "Insertion Sort",
    timeComplexity: "O(N^2)",
    spaceComplexity: "O(1)",
    defaultInput: { array: [24, 9, 31, 15, 6, 28, 12, 19, 35, 11] },
    code: `function insertionSort(arr) {\n  for (let i = 1; i < arr.length; i++) {\n    let key = arr[i], j = i - 1;\n    while (j >= 0 && arr[j] > key) {\n      arr[j + 1] = arr[j];\n      j--;\n    }\n    arr[j + 1] = key;\n  }\n  return arr;\n}`,
  },
  {
    algorithmKey: "dfs-graph",
    title: "Depth-First Search (Graph)",
    timeComplexity: "O(V + E)",
    spaceComplexity: "O(V)",
    defaultInput: { array: [1, 12, 8, 7, 11, 5, 9, 3, 10, 2] },
    code: `function dfs(graph, node, visited = new Set()) {\n  visited.add(node);\n  for (const next of graph[node]) {\n    if (!visited.has(next)) {\n      dfs(graph, next, visited);\n    }\n  }\n}`,
  },
  {
    algorithmKey: "bfs-graph",
    title: "Breadth-First Search (Graph)",
    timeComplexity: "O(V + E)",
    spaceComplexity: "O(V)",
    defaultInput: { array: [1, 12, 2, 8, 10, 7, 3, 11, 9, 5] },
    code: `function bfs(graph, start) {\n  const queue = [start], visited = new Set([start]);\n  while (queue.length > 0) {\n    const node = queue.shift();\n    for (const next of graph[node]) {\n      if (!visited.has(next)) {\n        visited.add(next);\n        queue.push(next);\n      }\n    }\n  }\n}`,
  },
  {
    algorithmKey: "binary-search",
    title: "Binary Search",
    timeComplexity: "O(log N)",
    spaceComplexity: "O(1)",
    defaultInput: { array: [2, 5, 8, 12, 16, 23, 38, 56, 72], target: 23 },
    code: `function binarySearch(nums, target) {\n  let left = 0;\n  let right = nums.length - 1;\n  while (left <= right) {\n    const mid = Math.floor((left + right) / 2);\n    if (nums[mid] === target) return mid;\n    if (nums[mid] < target) left = mid + 1;\n    else right = mid - 1;\n  }\n  return -1;\n}`,
  },
];

function edgeKey(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

function buildLocalPreview(
  key: string,
  arrInput: number[],
  targetVal = 23,
): { frames: TraceFrame[]; metrics: TraceMetrics } {
  const frames: TraceFrame[] = [];
  let comparisons = 0;
  let swaps = 0;

  if (key === "dfs-graph" || key === "bfs-graph") {
    const adj: Record<number, number[]> = {
      1: [12, 2],
      12: [1, 2, 8],
      2: [1, 12, 10, 8, 3],
      10: [2, 8, 3],
      8: [12, 2, 10, 7, 3, 9],
      7: [8, 3, 11],
      3: [2, 10, 8, 7, 11, 5, 9],
      11: [7, 3, 5],
      5: [11, 3, 9],
      9: [8, 3, 5],
    };
    const visited: number[] = [];
    const visitedEdges: string[] = [];
    const seen = new Set<number>();

    if (key === "dfs-graph") {
      const dfs = (u: number, parent: number | null) => {
        seen.add(u);
        visited.push(u);
        if (parent !== null) visitedEdges.push(edgeKey(parent, u));
        comparisons += 1;
        frames.push({
          step: frames.length,
          line: 2,
          variables: { current: u, parent, visitedCount: visited.length },
          arrayState: [...visited],
          highlightIndices: [visited.length - 1],
          graphState: {
            visitedNodes: [...visited],
            activeNode: u,
            visitedEdges: [...visitedEdges],
            activeEdge: parent !== null ? edgeKey(parent, u) : null,
          },
          comparisons,
          swaps,
          note: `Depth-first search visiting node ${u}${parent !== null ? ` via ${parent}` : ""}.`,
        });
        for (const v of adj[u] ?? []) {
          if (!seen.has(v)) dfs(v, u);
        }
      };
      dfs(1, null);
    } else {
      const q: Array<{ u: number; parent: number | null }> = [{ u: 1, parent: null }];
      seen.add(1);
      while (q.length > 0) {
        const { u, parent } = q.shift()!;
        visited.push(u);
        if (parent !== null) visitedEdges.push(edgeKey(parent, u));
        comparisons += 1;
        frames.push({
          step: frames.length,
          line: 4,
          variables: { current: u, queueSize: q.length, visitedCount: visited.length },
          arrayState: [...visited],
          highlightIndices: [visited.length - 1],
          graphState: {
            visitedNodes: [...visited],
            activeNode: u,
            visitedEdges: [...visitedEdges],
            activeEdge: parent !== null ? edgeKey(parent, u) : null,
          },
          comparisons,
          swaps,
          note: `Breadth-first search dequeued node ${u}.`,
        });
        for (const v of adj[u] ?? []) {
          if (!seen.has(v)) {
            seen.add(v);
            q.push({ u: v, parent: u });
          }
        }
      }
    }

    return {
      frames,
      metrics: {
        totalSteps: frames.length,
        comparisons,
        swaps,
        timeComplexity: "O(V + E)",
        spaceComplexity: "O(V)",
      },
    };
  }

  if (key === "selection-sort") {
    const arr = [...arrInput];
    const sorted: number[] = [];
    for (let i = 0; i < arr.length - 1 && frames.length < 70; i++) {
      let minIdx = i;
      for (let j = i + 1; j < arr.length && frames.length < 70; j++) {
        comparisons += 1;
        frames.push({
          step: frames.length,
          line: 5,
          variables: { i, minIdx, j, minVal: arr[minIdx], check: arr[j] },
          arrayState: [...arr],
          highlightIndices: [minIdx, j],
          sortedIndices: [...sorted],
          comparisons,
          swaps,
          note: `Selection Sort: comparing index ${j} (${arr[j]}) with min index ${minIdx} (${arr[minIdx]}).`,
        });
        if (arr[j] < arr[minIdx]) minIdx = j;
      }
      if (minIdx !== i) {
        [arr[i], arr[minIdx]] = [arr[minIdx], arr[i]];
        swaps += 1;
      }
      sorted.push(i);
    }
    sorted.push(arr.length - 1);
    frames.push({
      step: frames.length,
      line: 9,
      variables: { sorted: true },
      arrayState: [...arr],
      highlightIndices: [],
      sortedIndices: sorted,
      comparisons,
      swaps,
      note: "Selection Sort complete.",
    });
    return {
      frames,
      metrics: { totalSteps: frames.length, comparisons, swaps, timeComplexity: "O(N^2)", spaceComplexity: "O(1)" },
    };
  }

  if (key === "insertion-sort") {
    const arr = [...arrInput];
    for (let i = 1; i < arr.length && frames.length < 70; i++) {
      const keyVal = arr[i];
      let j = i - 1;
      const prefix = Array.from({ length: i }, (_, idx) => idx);
      while (j >= 0 && arr[j] > keyVal && frames.length < 70) {
        comparisons += 1;
        arr[j + 1] = arr[j];
        swaps += 1;
        frames.push({
          step: frames.length,
          line: 5,
          variables: { i, key: keyVal, j },
          arrayState: [...arr],
          highlightIndices: [j, j + 1],
          sortedIndices: prefix,
          comparisons,
          swaps,
          note: `Insertion Sort: shifting ${arr[j]} right for key ${keyVal}.`,
        });
        j--;
      }
      arr[j + 1] = keyVal;
    }
    frames.push({
      step: frames.length,
      line: 9,
      variables: { sorted: true },
      arrayState: [...arr],
      highlightIndices: [],
      sortedIndices: arr.map((_, idx) => idx),
      comparisons,
      swaps,
      note: "Insertion Sort complete.",
    });
    return {
      frames,
      metrics: { totalSteps: frames.length, comparisons, swaps, timeComplexity: "O(N^2)", spaceComplexity: "O(1)" },
    };
  }

  if (key === "binary-search") {
    const sorted = [...arrInput].sort((a, b) => a - b);
    let left = 0;
    let right = sorted.length - 1;
    while (left <= right && frames.length < 40) {
      const mid = Math.floor((left + right) / 2);
      comparisons += 1;
      frames.push({
        step: frames.length,
        line: 5,
        variables: { left, right, mid, value: sorted[mid], target: targetVal },
        arrayState: [...sorted],
        highlightIndices: [left, mid, right],
        sortedIndices: [],
        comparisons,
        swaps,
        note: `Binary Search: mid=${mid} (${sorted[mid]}) vs target ${targetVal}.`,
      });
      if (sorted[mid] === targetVal) {
        frames.push({
          step: frames.length,
          line: 6,
          variables: { foundIndex: mid, target: targetVal },
          arrayState: [...sorted],
          highlightIndices: [mid],
          sortedIndices: [mid],
          comparisons,
          swaps,
          note: `Found ${targetVal} at index ${mid}.`,
        });
        break;
      }
      if (sorted[mid] < targetVal) left = mid + 1;
      else right = mid - 1;
    }
    return {
      frames,
      metrics: { totalSteps: frames.length, comparisons, swaps, timeComplexity: "O(log N)", spaceComplexity: "O(1)" },
    };
  }

  // Bubble Sort default
  const arr = [...arrInput];
  const sortedSet: number[] = [];
  for (let i = 0; i < arr.length - 1 && frames.length < 75; i++) {
    for (let j = 0; j < arr.length - i - 1 && frames.length < 75; j++) {
      comparisons += 1;
      frames.push({
        step: frames.length,
        line: 4,
        variables: { i, j, left: arr[j], right: arr[j + 1] },
        arrayState: [...arr],
        highlightIndices: [j, j + 1],
        sortedIndices: [...sortedSet],
        comparisons,
        swaps,
        note: `Bubble Sort: comparing ${arr[j]} and ${arr[j + 1]}.`,
      });
      if (arr[j] > arr[j + 1]) {
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        swaps += 1;
        frames.push({
          step: frames.length,
          line: 5,
          variables: { i, j, swapped: true },
          arrayState: [...arr],
          highlightIndices: [j, j + 1],
          sortedIndices: [...sortedSet],
          comparisons,
          swaps,
          note: `Swapped index ${j} and ${j + 1}.`,
        });
      }
    }
    sortedSet.push(arr.length - 1 - i);
  }
  sortedSet.push(0);
  frames.push({
    step: frames.length,
    line: 9,
    variables: { sorted: true },
    arrayState: [...arr],
    highlightIndices: [],
    sortedIndices: sortedSet,
    comparisons,
    swaps,
    note: "Bubble Sort complete.",
  });
  return {
    frames,
    metrics: { totalSteps: frames.length, comparisons, swaps, timeComplexity: "O(N^2)", spaceComplexity: "O(1)" },
  };
}

export function VisualizationClient() {
  const [presets, setPresets] = useState<PlaybackPreset[]>(DEFAULT_PRESETS);
  const [savedTraces, setSavedTraces] = useState<SavedTraceSummary[]>([]);
  const [algorithmKey, setAlgorithmKey] = useState("bubble-sort");
  const [arrayInput, setArrayInput] = useState("34, 12, 45, 9, 28, 17, 41, 22, 15, 38");
  const [targetInput, setTargetInput] = useState("23");
  const [code, setCode] = useState(DEFAULT_PRESETS[0].code);
  const [dsaProblems, setDsaProblems] = useState<ProblemSummary[]>([]);
  const [problemSearch, setProblemSearch] = useState("");
  const [selectedSlug, setSelectedSlug] = useState<string>("");
  const [activeProblem, setActiveProblem] = useState<PublicProblem | null>(null);
  const [activeProblemAlgoLabel, setActiveProblemAlgoLabel] = useState<string>("");
  const [loadingProblem, setLoadingProblem] = useState(false);
  const [editingCode, setEditingCode] = useState(false);
  const initial = useMemo(
    () => buildLocalPreview("bubble-sort", [34, 12, 45, 9, 28, 17, 41, 22, 15, 38]),
    [],
  );
  const [frames, setFrames] = useState<TraceFrame[]>(initial.frames);
  const [metrics, setMetrics] = useState<TraceMetrics>(initial.metrics);
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speedMs, setSpeedMs] = useState(500);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/playback/traces`, {
        credentials: "include",
      });
      if (!res.ok) return;
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (Array.isArray(payload?.presets) && payload.presets.length > 0) {
        setPresets(payload.presets);
      }
      if (Array.isArray(payload?.traces)) {
        setSavedTraces(payload.traces);
      }
    } catch {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const loadDsaProblem = useCallback(async (slug: string) => {
    if (!slug) return;
    setLoadingProblem(true);
    setError(null);
    try {
      const detail = await getPublicProblem(slug);
      const viz = buildProblemVisualization(detail);
      setActiveProblem(detail);
      setSelectedSlug(detail.slug);
      setActiveProblemAlgoLabel(viz.algorithmLabel);
      setAlgorithmKey(viz.algorithmKey);
      setArrayInput(viz.defaultArray.join(", "));
      setTargetInput(String(viz.defaultTarget));
      setCode(
        `// Write or paste your solution for "${detail.title}"\n// Sample Array: [${viz.defaultArray.join(", ")}] · Target: ${viz.defaultTarget}\n\nfunction solve(input) {\n  // Your implementation here\n}`,
      );
      setFrames(viz.frames);
      setMetrics(viz.metrics);
      setStepIdx(0);
      setPlaying(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load DSA problem visualization.",
      );
    } finally {
      setLoadingProblem(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void listAllPublishedProblems(controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return;
        setDsaProblems(items);
        const querySlug =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("slug")
            : null;
        const targetSlug =
          querySlug && items.some((p) => p.slug === querySlug)
            ? querySlug
            : querySlug || items[0]?.slug || "";
        if (targetSlug) {
          void loadDsaProblem(targetSlug);
        }
      })
      .catch(() => {
        // Fallback to local presets if API is offline
      });
    return () => controller.abort();
  }, [loadDsaProblem]);

  useEffect(() => {
    if (!playing || frames.length === 0) return;
    if (stepIdx >= frames.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      setStepIdx((prev) => Math.min(frames.length - 1, prev + 1));
    }, speedMs);
    return () => clearTimeout(timer);
  }, [playing, stepIdx, frames.length, speedMs]);

  const runImmediatePreset = (key: string, customArr?: number[]) => {
    setActiveProblem(null);
    setSelectedSlug("");
    setAlgorithmKey(key);
    const p = presets.find((item) => item.algorithmKey === key) ?? DEFAULT_PRESETS[0];
    const arr = customArr ?? p.defaultInput.array;
    setCode(p.code);
    setArrayInput(arr.join(", "));
    const preview = buildLocalPreview(key, arr, Number(targetInput) || 23);
    setFrames(preview.frames);
    setMetrics(preview.metrics);
    setStepIdx(0);
    setPlaying(true);
    setError(null);
  };

  const handleGenerateNewArray = () => {
    const nextArr = Array.from({ length: 14 }, () => Math.floor(Math.random() * 45) + 5);
    const sortKey =
      algorithmKey === "dfs-graph" || algorithmKey === "bfs-graph"
        ? "bubble-sort"
        : algorithmKey;
    runImmediatePreset(sortKey, nextArr);
  };

  const handleGenerateAndSaveTrace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (generating) return;
    setGenerating(true);
    setPlaying(false);
    setError(null);
    try {
      const parsedArray = arrayInput
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => !Number.isNaN(n));
      if (activeProblem) {
        const viz = buildProblemVisualization(
          activeProblem,
          parsedArray,
          Number(targetInput),
        );
        setFrames(viz.frames);
        setMetrics(viz.metrics);
        setStepIdx(0);
        setPlaying(true);
        return;
      }
      const res = await fetch(`${API_BASE_URL}/playback/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          algorithmKey,
          code,
          inputData: {
            array: parsedArray,
            target: Number(targetInput) || 0,
          },
        }),
      });
      if (!res.ok) {
        const preview = buildLocalPreview(algorithmKey, parsedArray, Number(targetInput) || 23);
        setFrames(preview.frames);
        setMetrics(preview.metrics);
        setStepIdx(0);
        setPlaying(true);
        throw new Error(`Running local animation (sign in to save trace to DB).`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      const trace = payload?.trace;
      if (trace) {
        setFrames(Array.isArray(trace.framesJson) ? trace.framesJson : []);
        setMetrics(trace.metricsJson ?? initial.metrics);
        setStepIdx(0);
        setPlaying(true);
        await loadHistory();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save trace.");
    } finally {
      setGenerating(false);
    }
  };

  const handleLoadTrace = async (id: string) => {
    setPlaying(false);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/playback/traces/${id}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error(`Could not load trace (${res.status})`);
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      const trace = payload?.trace;
      if (trace) {
        setAlgorithmKey(trace.algorithmKey);
        setCode(trace.code);
        setFrames(Array.isArray(trace.framesJson) ? trace.framesJson : []);
        setMetrics(trace.metricsJson);
        setStepIdx(0);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load trace.");
    }
  };

  const activeFrame = frames[stepIdx] ?? null;
  const maxVal = useMemo(() => {
    const arr = activeFrame?.arrayState ?? [];
    return Math.max(1, ...arr.map((v) => Math.abs(v)));
  }, [activeFrame]);
  const codeLines = useMemo(() => code.split("\n"), [code]);
  const isGraphMode = algorithmKey === "dfs-graph" || algorithmKey === "bfs-graph";

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Algorithm Visualizer & Code Playback
          </h1>
          <p className="mt-1 text-sm text-muted">
            Interactive Sorting Bars, Weighted Graph Traversal (DFS / BFS), Execution
            Flowchart, and step-by-step Code Playback.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/projects"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            DSA Projects
          </Link>
          <Link
            href="/projects/builder"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            Project Builder
          </Link>
        </div>
      </header>

      {/* Real DSA Question Picker */}
      <section className="rounded-xl border border-accent/30 bg-surface p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
              Real DSA Question Playback
            </p>
            <h2 className="text-sm font-semibold text-foreground">
              {activeProblem
                ? `${activeProblem.title} (${activeProblemAlgoLabel || algorithmKey})`
                : "Select any published DSA problem to visualize its sample input & trace"}
            </h2>
          </div>
          {activeProblem && (
            <Link
              href={`/problems/${encodeURIComponent(activeProblem.slug)}`}
              className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110"
            >
              Solve in Code Editor →
            </Link>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <input
            type="search"
            value={problemSearch}
            onChange={(e) => setProblemSearch(e.target.value)}
            placeholder="Filter DSA questions (e.g. Two Sum, Binary Search, DP)..."
            className="h-9 min-w-[200px] flex-1 rounded-lg border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-accent"
          />
          <select
            aria-label="Select DSA problem"
            value={selectedSlug}
            onChange={(e) => void loadDsaProblem(e.target.value)}
            disabled={loadingProblem || dsaProblems.length === 0}
            className="h-9 min-w-[240px] flex-1 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-accent"
          >
            {dsaProblems.length === 0 ? (
              <option value="">Loading DSA problems…</option>
            ) : (
              dsaProblems
                .filter((p) => {
                  const q = problemSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    p.title.toLowerCase().includes(q) ||
                    p.tags.some((t) => t.name.toLowerCase().includes(q))
                  );
                })
                .map((p) => (
                  <option key={p.id} value={p.slug}>
                    [{p.difficulty}] {p.title}
                  </option>
                ))
            )}
          </select>
          {loadingProblem && (
            <span className="text-xs text-muted">Loading trace…</span>
          )}
        </div>

        {activeProblem && activeProblem.examples[0] && (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-background/60 px-3 py-2 text-xs text-muted">
            <span>
              <strong className="text-foreground">Sample Input:</strong>{" "}
              <code className="font-mono">{activeProblem.examples[0].input.replace(/\s+/g, " ").slice(0, 90)}</code>
            </span>
            <span>
              <strong className="text-foreground">Expected:</strong>{" "}
              <code className="font-mono">{activeProblem.examples[0].output.replace(/\s+/g, " ").slice(0, 60)}</code>
            </span>
          </div>
        )}
      </section>

      {/* Quick Algorithm Switcher (Matches Sorting + Graph Screenshots) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: "bubble-sort", label: "Bubble Sort" },
            { key: "selection-sort", label: "Selection Sort" },
            { key: "insertion-sort", label: "Insertion Sort" },
            { key: "dfs-graph", label: "Graph DFS" },
            { key: "bfs-graph", label: "Graph BFS" },
            { key: "binary-search", label: "Binary Search" },
          ].map((btn) => (
            <button
              key={btn.key}
              type="button"
              onClick={() => runImmediatePreset(btn.key)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                algorithmKey === btn.key
                  ? "border-accent bg-accent text-white"
                  : "border-border bg-surface-muted text-foreground hover:bg-surface"
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={handleGenerateNewArray}
          className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-surface"
        >
          Generate New Array
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-2.5 text-xs text-muted">
          {error}
        </div>
      )}

      {/* Main Visual Stage: Either Animated Sorting Bars OR Weighted Graph Traversal */}
      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <h2 className="text-base font-semibold text-foreground">
            {isGraphMode
              ? algorithmKey === "dfs-graph"
                ? "Depth-First Search Running..."
                : "Breadth-First Search Running..."
              : "Animated Array Bars"}
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
            <span className="rounded-md border border-border bg-surface-muted px-2.5 py-1 text-foreground">
              Step: {frames.length > 0 ? stepIdx + 1 : 0}/{frames.length}
            </span>
            <span className="rounded-md border border-border bg-surface-muted px-2.5 py-1 text-foreground">
              Comparisons: {activeFrame?.comparisons ?? metrics.comparisons}
            </span>
            <span className="rounded-md border border-border bg-surface-muted px-2.5 py-1 text-foreground">
              Swaps: {activeFrame?.swaps ?? metrics.swaps}
            </span>
            <span className="rounded-md border border-border bg-surface-muted px-2.5 py-1 text-muted">
              {metrics.timeComplexity} · {metrics.spaceComplexity}
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Visual Stage (Sorting Bars OR Weighted Graph) */}
          <div className="lg:col-span-8">
            {activeFrame && isGraphMode ? (
              <div className="overflow-hidden rounded-xl border border-border bg-neutral-950">
                <div className="bg-emerald-700 px-4 py-2 text-center text-sm font-medium text-white">
                  {algorithmKey === "dfs-graph"
                    ? "Depth-first search running..."
                    : "Breadth-first search running..."}
                </div>
                <div className="p-4">
                  <svg viewBox="0 0 770 305" className="h-72 w-full">
                    {GRAPH_EDGES.map((e) => {
                      const n1 = GRAPH_NODES.find((n) => n.id === e.u)!;
                      const n2 = GRAPH_NODES.find((n) => n.id === e.v)!;
                      const ek = edgeKey(e.u, e.v);
                      const isVisited = activeFrame.graphState?.visitedEdges.includes(ek);
                      const isActive = activeFrame.graphState?.activeEdge === ek;
                      const mx = (n1.x + n2.x) / 2;
                      const my = (n1.y + n2.y) / 2;
                      return (
                        <g key={ek}>
                          <line
                            x1={n1.x}
                            y1={n1.y}
                            x2={n2.x}
                            y2={n2.y}
                            stroke={isActive ? "#f59e0b" : isVisited ? "#16a34a" : "#dc2626"}
                            strokeWidth={isActive ? 4 : isVisited ? 3 : 1.75}
                            className="transition-all duration-300"
                          />
                          <text
                            x={mx}
                            y={my - 4}
                            textAnchor="middle"
                            fill={isVisited ? "#86efac" : "#e5e7eb"}
                            fontSize="12"
                            fontWeight="600"
                          >
                            {e.w}
                          </text>
                        </g>
                      );
                    })}
                    {GRAPH_NODES.map((node) => {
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
                            className="transition-all duration-300"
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
                <div className="border-t border-neutral-800 bg-neutral-900 px-4 py-2 text-xs text-neutral-200">
                  {activeFrame.note} · Green = Visited, Amber = Current, Red = Unvisited
                </div>
              </div>
            ) : activeFrame ? (
              <div className="flex h-full flex-col justify-between rounded-xl border border-border bg-[#f7efe2] p-5 dark:bg-surface-muted">
                <div className="flex h-64 items-end justify-center gap-1.5 border-b border-border/60 pb-2 sm:gap-2">
                  {activeFrame.arrayState.map((val, idx) => {
                    const isCurrent = activeFrame.highlightIndices.includes(idx);
                    const isSorted = activeFrame.sortedIndices?.includes(idx);
                    const barHeightPx = Math.max(
                      18,
                      Math.round((Math.abs(val) / maxVal) * 200),
                    );
                    const barColor = isCurrent
                      ? "bg-red-600 border-red-700"
                      : isSorted
                      ? "bg-green-600 border-green-700"
                      : "bg-sky-500 border-sky-600";
                    return (
                      <div
                        key={idx}
                        className="flex h-full flex-1 max-w-[44px] flex-col items-center justify-end gap-1"
                      >
                        <span className="text-[11px] font-semibold text-neutral-800 dark:text-foreground tabular-nums">
                          {val}
                        </span>
                        <div
                          style={{ height: `${barHeightPx}px` }}
                          className={`w-full rounded-t border transition-all duration-300 ease-out ${barColor}`}
                        />
                        <span className="text-[10px] text-neutral-600 dark:text-muted tabular-nums">
                          {idx}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-800 dark:text-foreground">
                  <span>{activeFrame.note}</span>
                  <span>Green = Sorted · Red = Comparing · Blue = Unsorted</span>
                </div>
              </div>
            ) : null}
          </div>

          {/* Right: Live Animated Flowchart Workflow (Screenshot 1 style) */}
          <div className="flex flex-col justify-between rounded-xl border border-border bg-surface-muted p-4 lg:col-span-4">
            <div className="flex items-center justify-between text-xs font-medium text-muted">
              <span>Live Workflow Flowchart</span>
              <span className="tabular-nums">
                {frames.length > 0 && stepIdx === frames.length - 1
                  ? "Done"
                  : playing
                  ? "Running"
                  : "Paused"}
              </span>
            </div>
            {(() => {
              const isStart = stepIdx === 0;
              const isEnd = frames.length > 0 && stepIdx === frames.length - 1;
              const isCompare = !isStart && !isEnd;
              const prevSwaps = stepIdx > 0 ? frames[stepIdx - 1]?.swaps ?? 0 : 0;
              const didSwapOrBranch = (activeFrame?.swaps ?? 0) > prevSwaps || isGraphMode;
              const isLooping = isCompare && didSwapOrBranch;

              return (
                <svg viewBox="0 0 260 320" className="mx-auto mt-2 h-72 w-full max-w-[260px]">
                  <defs>
                    <marker
                      id="fc-arrow"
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

                  {/* START Oval */}
                  <ellipse
                    cx="105"
                    cy="24"
                    rx="46"
                    ry="16"
                    className={`stroke-2 transition-all duration-300 ${
                      isStart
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
                    fill={isStart ? "#ffffff" : "currentColor"}
                  >
                    START
                  </text>

                  {/* Arrow START -> STEP */}
                  <line
                    x1="105"
                    y1="40"
                    x2="105"
                    y2="62"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="text-muted"
                    markerEnd="url(#fc-arrow)"
                  />

                  {/* PROCESS 1: LOAD / INIT */}
                  <rect
                    x="30"
                    y="64"
                    width="150"
                    height="32"
                    rx="4"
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
                    {isGraphMode ? "INIT QUEUE / STACK" : "INIT POINTERS & ARRAY"}
                  </text>

                  {/* Arrow INIT -> COMPARE */}
                  <line
                    x1="105"
                    y1="96"
                    x2="105"
                    y2="118"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="text-muted"
                    markerEnd="url(#fc-arrow)"
                  />

                  {/* PROCESS 2: COMPARE / VISIT */}
                  <rect
                    x="30"
                    y="120"
                    width="150"
                    height="32"
                    rx="4"
                    className={`stroke-2 transition-all duration-300 ${
                      isCompare
                        ? "fill-accent stroke-accent"
                        : "fill-surface stroke-border"
                    }`}
                  />
                  <text
                    x="105"
                    y="140"
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill={isCompare ? "#ffffff" : "currentColor"}
                  >
                    {isGraphMode ? "VISIT & MARK NODE" : "COMPARE ELEMENTS"}
                  </text>

                  {/* Arrow COMPARE -> DECISION */}
                  <line
                    x1="105"
                    y1="152"
                    x2="105"
                    y2="174"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="text-muted"
                    markerEnd="url(#fc-arrow)"
                  />

                  {/* DECISION DIAMOND */}
                  <polygon
                    points="105,176 165,204 105,232 45,204"
                    className={`stroke-2 transition-all duration-300 ${
                      isLooping
                        ? "fill-amber-500 stroke-amber-600"
                        : isCompare
                        ? "fill-surface stroke-accent"
                        : "fill-surface stroke-border"
                    }`}
                  />
                  <text
                    x="105"
                    y="207"
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill={isLooping ? "#ffffff" : "currentColor"}
                  >
                    {isGraphMode ? "NEXT NODE?" : "SWAP / MORE?"}
                  </text>

                  {/* YES Loopback Arrow */}
                  <path
                    d="M 165 204 L 225 204 L 225 136 L 184 136"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={isLooping ? "2.5" : "1.75"}
                    className={isLooping ? "text-amber-500" : "text-muted"}
                    markerEnd="url(#fc-arrow)"
                  />
                  <rect
                    x="185"
                    y="182"
                    width="32"
                    height="16"
                    rx="2"
                    className="fill-surface stroke-border stroke-1"
                  />
                  <text x="201" y="193" textAnchor="middle" fontSize="9" fill="currentColor">
                    YES
                  </text>

                  {/* NO Down Arrow */}
                  <line
                    x1="105"
                    y1="232"
                    x2="105"
                    y2="266"
                    stroke="currentColor"
                    strokeWidth={isEnd ? "2.5" : "1.75"}
                    className={isEnd ? "text-emerald-600" : "text-muted"}
                    markerEnd="url(#fc-arrow)"
                  />
                  <rect
                    x="116"
                    y="240"
                    width="26"
                    height="15"
                    rx="2"
                    className="fill-surface stroke-border stroke-1"
                  />
                  <text x="129" y="251" textAnchor="middle" fontSize="9" fill="currentColor">
                    NO
                  </text>

                  {/* END Oval */}
                  <ellipse
                    cx="105"
                    cy="288"
                    rx="46"
                    ry="16"
                    className={`stroke-2 transition-all duration-300 ${
                      isEnd
                        ? "fill-emerald-600 stroke-emerald-700"
                        : "fill-surface stroke-border"
                    }`}
                  />
                  <text
                    x="105"
                    y="292"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill={isEnd ? "#ffffff" : "currentColor"}
                  >
                    END
                  </text>
                </svg>
              );
            })()}
          </div>
        </div>

        {/* Day 65: Playback Controls & Timeline */}
        {frames.length > 0 && (
          <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIdx((prev) => Math.max(0, prev - 1));
                  }}
                  disabled={stepIdx === 0}
                  className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-surface disabled:opacity-40"
                >
                  Step Back
                </button>
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="rounded-lg bg-accent px-4 py-1.5 text-xs font-medium text-white transition hover:opacity-90"
                >
                  {playing ? "Pause" : "Resume / Play"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIdx((prev) => Math.min(frames.length - 1, prev + 1));
                  }}
                  disabled={stepIdx >= frames.length - 1}
                  className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-surface disabled:opacity-40"
                >
                  Step Forward
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStepIdx(0);
                    setPlaying(true);
                  }}
                  className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-surface"
                >
                  Replay
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs text-muted">
                <span>Speed</span>
                {[
                  { label: "0.5x", ms: 900 },
                  { label: "1x", ms: 500 },
                  { label: "2x", ms: 200 },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setSpeedMs(opt.ms)}
                    className={`rounded border px-2 py-1 text-xs ${
                      speedMs === opt.ms
                        ? "border-accent bg-accent text-white"
                        : "border-border bg-surface-muted text-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <input
              type="range"
              aria-label="Playback timeline"
              min={0}
              max={Math.max(0, frames.length - 1)}
              value={stepIdx}
              onChange={(e) => {
                setPlaying(false);
                setStepIdx(Number(e.target.value));
              }}
              className="w-full accent-accent"
            />
          </div>
        )}
      </section>

      {/* Save Trace Form */}
      <form
        onSubmit={handleGenerateAndSaveTrace}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-surface p-4"
      >
        <div className="min-w-[240px] flex-1">
          <label
            htmlFor="viz-array"
            className="mb-1 block text-xs font-medium text-muted"
          >
            Custom Input Array (comma-separated)
          </label>
          <input
            id="viz-array"
            type="text"
            value={arrayInput}
            onChange={(e) => setArrayInput(e.target.value)}
            className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
          />
        </div>
        {algorithmKey === "binary-search" && (
          <div className="w-28">
            <label
              htmlFor="viz-target"
              className="mb-1 block text-xs font-medium text-muted"
            >
              Target
            </label>
            <input
              id="viz-target"
              type="number"
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
            />
          </div>
        )}
        <button
          type="submit"
          disabled={generating}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50"
        >
          {generating ? "Saving..." : "Run & Save Trace to DB"}
        </button>
      </form>

      {/* Day 65: Code Line Highlighter & Variables Inspector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-border bg-surface p-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-foreground">
              Source Line Execution
            </h2>
            <div className="flex items-center gap-2">
              {editingCode && (
                <button
                  type="button"
                  onClick={() => {
                    const parsedArray = arrayInput
                      .split(",")
                      .map((s) => Number(s.trim()))
                      .filter((n) => !Number.isNaN(n));
                    if (activeProblem) {
                      const viz = buildProblemVisualization(
                        activeProblem,
                        parsedArray,
                        Number(targetInput),
                      );
                      setFrames(viz.frames);
                      setMetrics(viz.metrics);
                    }
                    setEditingCode(false);
                    setStepIdx(0);
                    setPlaying(true);
                  }}
                  className="rounded-lg bg-accent px-3 py-1 text-xs font-semibold text-white transition hover:brightness-110"
                >
                  ▶ Run &amp; Visualize
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditingCode((prev) => !prev)}
                className="rounded-lg border border-border bg-background px-3 py-1 text-xs font-medium text-foreground transition hover:bg-surface-muted"
              >
                {editingCode ? "Line Playback" : "✎ Manual Code"}
              </button>
            </div>
          </div>

          {editingCode ? (
            <div className="mt-3 space-y-2">
              <textarea
                aria-label="Manual source code for visualization"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                rows={10}
                spellCheck={false}
                placeholder="Write or paste your algorithm code here..."
                className="w-full rounded-lg border border-border bg-background p-3 font-mono text-xs leading-5 text-foreground outline-none focus:border-accent"
              />
              <p className="text-[11px] text-muted">
                Edit or paste your own code above, then click{" "}
                <strong className="text-foreground">▶ Run &amp; Visualize</strong>{" "}
                to step through your lines with the live playback.
              </p>
            </div>
          ) : (
            <div className="mt-3 overflow-x-auto rounded-lg border border-border bg-surface-muted p-3 font-mono text-xs">
              {codeLines.map((lineText, idx) => {
                const lineNo = idx + 1;
                const mappedLine = activeProblem
                  ? Math.min(
                      codeLines.length,
                      Math.max(
                        1,
                        Math.round(
                          (stepIdx / Math.max(1, frames.length - 1)) *
                            Math.max(0, codeLines.length - 1),
                        ) + 1,
                      ),
                    )
                  : activeFrame?.line;
                const isCurrent = mappedLine === lineNo;
                return (
                  <div
                    key={lineNo}
                    className={`flex gap-3 rounded px-2 py-0.5 ${
                      isCurrent ? "bg-accent text-white" : "text-foreground"
                    }`}
                  >
                    <span className="w-6 shrink-0 select-none opacity-60 tabular-nums">
                      {lineNo}
                    </span>
                    <span className="whitespace-pre">{lineText || " "}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="flex flex-col gap-4 lg:col-span-5">
          <div className="rounded-xl border border-border bg-surface p-4">
            <h2 className="text-base font-semibold text-foreground">
              Variables & State
            </h2>
            {activeFrame && (
              <div className="mt-3 flex flex-col gap-2">
                {Object.entries(activeFrame.variables).map(([k, v]) => (
                  <div
                    key={k}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs"
                  >
                    <span className="font-mono font-medium text-foreground">
                      {k}
                    </span>
                    <span className="font-mono text-muted tabular-nums">
                      {v === null ? "null" : String(v)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">
                Saved Trace History
              </h2>
              <span className="text-xs text-muted tabular-nums">
                {savedTraces.length}
              </span>
            </div>
            <div className="mt-3 flex max-h-48 flex-col gap-2 overflow-y-auto">
              {savedTraces.length === 0 ? (
                <p className="text-xs text-muted">
                  Click &ldquo;Run &amp; Save Trace to DB&rdquo; to persist traces for replay.
                </p>
              ) : (
                savedTraces.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => void handleLoadTrace(t.id)}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3 py-2 text-left text-xs transition hover:bg-surface"
                  >
                    <span className="font-medium text-foreground">{t.title}</span>
                    <span className="text-muted tabular-nums">
                      {t.metricsJson?.totalSteps ?? 0} steps
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
      <CodeWorkflowVisualizer title="Custom Code Visualizer & Workflow Tracer" />
    </div>
  );
}
