"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChallengeLibraryBoard,
  type LibraryChallengeItem,
} from "../../components/practice/challenge-library-board";
import { SYSTEM_DESIGN_CHALLENGES } from "./system-design-data";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

type NodeShape = "card" | "pill" | "cylinder" | "gateway" | "dashed";

interface PaletteItem {
  type: string;
  label: string;
  category: string;
  defaultNotes: string;
}

interface CanvasNode {
  id: string;
  type: string;
  label: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  shape?: NodeShape;
  notes?: string;
}

interface CanvasEdge {
  id: string;
  sourceId: string;
  targetId: string;
  label?: string;
}

interface CanvasGroup {
  id: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface CanvasVersionSummary {
  id: string;
  versionNumber: number;
  label: string;
  createdAt: string;
}

interface EvaluationRecord {
  id: string;
  overallScore: number;
  dimensionScoresJson: Record<string, number>;
  strengthsJson: string[];
  gapsJson: string[];
  recommendationsJson: string[];
  providerUsed: string;
  createdAt: string;
}

interface CanvasSummary {
  id: string;
  slug: string;
  title: string;
  nodeCount: number;
  edgeCount: number;
  currentVersion: number;
  isPublic: boolean;
}

const DIMENSION_LABELS: Record<string, string> = {
  requirements: "Requirements",
  architecture: "Architecture",
  apis: "APIs",
  dataModel: "Data Model",
  scalability: "Scalability",
  reliability: "Reliability",
  security: "Security",
  caching: "Caching",
  queues: "Queues",
  failures: "Failures",
  observability: "Observability",
  tradeOffs: "Trade-offs",
};

function defaultShapeForType(type: string): NodeShape {
  switch (type) {
    case "client":
    case "queue":
      return "pill";
    case "db":
    case "storage":
      return "cylinder";
    case "load_balancer":
    case "api":
      return "gateway";
    case "cache":
    case "external_provider":
      return "dashed";
    default:
      return "card";
  }
}

function getShapeClasses(shape: NodeShape): string {
  switch (shape) {
    case "pill":
      return "rounded-full px-4";
    case "cylinder":
      return "rounded-t-2xl rounded-b-2xl border-t-4 border-b-4";
    case "gateway":
      return "rounded-md border-2";
    case "dashed":
      return "rounded-xl border-dashed border-2";
    case "card":
    default:
      return "rounded-xl";
  }
}

function buildWorkflowSequence(nodes: CanvasNode[], edges: CanvasEdge[]): Array<{
  step: number;
  nodeId: string;
  label: string;
  viaEdgeId?: string;
  viaLabel?: string;
}> {
  if (nodes.length === 0) return [];

  const inDegree = new Map<string, number>();
  for (const n of nodes) inDegree.set(n.id, 0);
  for (const e of edges) {
    if (inDegree.has(e.targetId)) {
      inDegree.set(e.targetId, (inDegree.get(e.targetId) ?? 0) + 1);
    }
  }

  // Start from client or nodes with 0 incoming edges
  const roots = nodes.filter((n) => n.type === "client" || (inDegree.get(n.id) ?? 0) === 0);
  const queue: Array<{ nodeId: string; viaEdgeId?: string; viaLabel?: string }> = (
    roots.length > 0 ? roots : [nodes[0]]
  ).map((n) => ({ nodeId: n.id }));

  const visited = new Set<string>();
  const sequence: Array<{
    step: number;
    nodeId: string;
    label: string;
    viaEdgeId?: string;
    viaLabel?: string;
  }> = [];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (visited.has(curr.nodeId)) continue;
    visited.add(curr.nodeId);

    const node = nodes.find((n) => n.id === curr.nodeId);
    if (!node) continue;

    sequence.push({
      step: sequence.length + 1,
      nodeId: node.id,
      label: node.label,
      viaEdgeId: curr.viaEdgeId,
      viaLabel: curr.viaLabel,
    });

    const outgoing = edges.filter((e) => e.sourceId === node.id);
    for (const edge of outgoing) {
      if (!visited.has(edge.targetId)) {
        queue.push({
          nodeId: edge.targetId,
          viaEdgeId: edge.id,
          viaLabel: edge.label,
        });
      }
    }
  }

  return sequence;
}

export function SystemDesignClient() {
  const [palette, setPalette] = useState<PaletteItem[]>([]);
  const [canvases, setCanvases] = useState<CanvasSummary[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [canvasSlug, setCanvasSlug] = useState<string | null>(null);

  const [title, setTitle] = useState("Scalable Web Architecture");
  const [isPublic, setIsPublic] = useState(false);
  const [nodes, setNodes] = useState<CanvasNode[]>([]);
  const [edges, setEdges] = useState<CanvasEdge[]>([]);
  const [groups, setGroups] = useState<CanvasGroup[]>([]);
  const [notesText, setNotesText] = useState("");
  const [versions, setVersions] = useState<CanvasVersionSummary[]>([]);

  // Editor viewport size, zoom, & selection state
  const [canvasSize, setCanvasSize] = useState<{ width: number; height: number }>({
    width: 1400,
    height: 820,
  });
  const [zoomPercent, setZoomPercent] = useState<number>(85);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [resizingNodeId, setResizingNodeId] = useState<string | null>(null);
  const [resizingGroupId, setResizingGroupId] = useState<string | null>(null);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);

  // Workflow animation state
  const [isFlowRunning, setIsFlowRunning] = useState(false);
  const [activeFlowStepIndex, setActiveFlowStepIndex] = useState(0);

  // Day 58 Scoring state
  const [designBrief, setDesignBrief] = useState("Design a scalable web platform for 10M DAU");
  const [evaluation, setEvaluation] = useState<EvaluationRecord | null>(null);
  const [scoring, setScoring] = useState(false);
  const [viewMode, setViewMode] = useState<"library" | "workspace">("library");
  const [activeChallengeId, setActiveChallengeId] = useState<string>(SYSTEM_DESIGN_CHALLENGES[0].id);
  const [solvedChallengeIds, setSolvedChallengeIds] = useState<Set<string>>(() => new Set());
  const [failedChallengeIds, setFailedChallengeIds] = useState<Set<string>>(() => new Set());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSearch, setDrawerSearch] = useState("");
  const [leftTab, setLeftTab] = useState<"components" | "notes" | "copilot" | "scoring">("components");
  const [isCanvasFullscreen, setIsCanvasFullscreen] = useState(false);

  useEffect(() => {
    if (!isCanvasFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsCanvasFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isCanvasFullscreen]);

  // Diagram AI Copilot state
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessages, setAiMessages] = useState<
    Array<{
      role: "user" | "assistant";
      text: string;
      proposedDiagram?: {
        title?: string;
        nodes: CanvasNode[];
        edges: CanvasEdge[];
        groups: CanvasGroup[];
        notesText?: string;
      };
    }>
  >([
    {
      role: "assistant",
      text: 'Ask me to design or improve your diagram! Try: "Design a URL Shortener", "Design a Real-Time Chat System", or "Add Redis Cache and Kafka Queue".',
    },
  ]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingVersion, setSavingVersion] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const initializedRef = useRef(false);

  const loadData = useCallback(async (showFullLoader = false) => {
    if (showFullLoader) setLoading(true);
    setError(null);
    try {
      const [palRes, listRes] = await Promise.all([
        fetch(`${API_BASE_URL}/system-design/palette`, {
          credentials: "include",
          cache: "no-store",
        }),
        fetch(`${API_BASE_URL}/system-design/canvases`, {
          credentials: "include",
          cache: "no-store",
        }),
      ]);

      if (palRes.status === 401 || listRes.status === 401) {
        throw new Error("Please log in to use the System Design Canvas.");
      }
      if (!palRes.ok || !listRes.ok) {
        throw new Error("Failed to load System Design Canvas.");
      }

      const palRaw = await palRes.json();
      const listRaw = await listRes.json();
      const palData = palRaw?.data ?? palRaw;
      const listData = listRaw?.data ?? listRaw;

      setPalette(palData?.components ?? []);
      setCanvases(listData?.canvases ?? []);

      if (!initializedRef.current && palData?.starterTemplate) {
        initializedRef.current = true;
        setNodes(palData.starterTemplate.nodes ?? []);
        setEdges(palData.starterTemplate.edges ?? []);
        setGroups(palData.starterTemplate.groups ?? []);
        setNotesText(palData.starterTemplate.notesText ?? "");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load System Design Canvas.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData(true);
  }, [loadData]);

  const workflowSequence = useMemo(
    () => buildWorkflowSequence(nodes, edges),
    [nodes, edges]
  );

  // Advance workflow step animation every 1.1s while running
  useEffect(() => {
    if (!isFlowRunning || workflowSequence.length === 0) return;
    const timer = setInterval(() => {
      setActiveFlowStepIndex((prev) => (prev + 1) % workflowSequence.length);
    }, 1100);
    return () => clearInterval(timer);
  }, [isFlowRunning, workflowSequence.length]);

  const loadCanvasById = async (id: string) => {
    setSaveMessage(null);
    const res = await fetch(`${API_BASE_URL}/system-design/canvases/${encodeURIComponent(id)}`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return;
    const raw = await res.json();
    const c = (raw?.data ?? raw)?.canvas;
    if (!c) return;
    setEditingId(c.id);
    setCanvasSlug(c.slug);
    setTitle(c.title);
    setIsPublic(Boolean(c.isPublic));
    setNodes(c.nodesJson || []);
    setEdges(c.edgesJson || []);
    setGroups(c.groupsJson || []);
    setNotesText(c.notesText || "");
    setVersions(c.versions || []);
    setEvaluation((c.evaluations && c.evaluations[0]) || null);
    setSelectedNodeId(null);
    setConnectSourceId(null);
  };

  const addComponent = (item: PaletteItem) => {
    const id = `n-${Date.now().toString(36)}`;
    const offset = (nodes.length % 6) * 32;
    const newNode: CanvasNode = {
      id,
      type: item.type,
      label: item.label,
      x: 120 + offset,
      y: 120 + offset,
      width: 156,
      height: 62,
      shape: defaultShapeForType(item.type),
      notes: item.defaultNotes,
    };

    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(id);
    setRecentlyAddedId(id);
    setTimeout(() => {
      setRecentlyAddedId((cur) => (cur === id ? null : cur));
    }, 1400);
  };

  const addGroup = () => {
    const id = `g-${Date.now().toString(36)}`;
    setGroups((prev) => [
      ...prev,
      {
        id,
        title: `Zone ${prev.length + 1}`,
        x: 80 + (prev.length % 3) * 40,
        y: 80 + (prev.length % 3) * 40,
        width: 320,
        height: 200,
      },
    ]);
  };

  const handleNodeClick = (nodeId: string) => {
    if (connectSourceId) {
      if (connectSourceId !== nodeId) {
        const exists = edges.some(
          (e) => e.sourceId === connectSourceId && e.targetId === nodeId
        );
        if (!exists) {
          setEdges((prev) => [
            ...prev,
            {
              id: `e-${Date.now().toString(36)}`,
              sourceId: connectSourceId,
              targetId: nodeId,
              label: "request",
            },
          ]);
        }
      }
      setConnectSourceId(null);
      return;
    }
    setSelectedNodeId(nodeId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scale = zoomPercent / 100;
    const pointerX = (e.clientX - rect.left) / scale;
    const pointerY = (e.clientY - rect.top) / scale;

    if (draggingNodeId) {
      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== draggingNodeId) return n;
          const w = n.width ?? 156;
          const h = n.height ?? 62;
          const x = Math.max(12, Math.min(canvasSize.width - w - 12, pointerX - w / 2));
          const y = Math.max(12, Math.min(canvasSize.height - h - 12, pointerY - h / 2));
          return { ...n, x: Math.round(x), y: Math.round(y) };
        })
      );
    } else if (resizingNodeId) {
      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== resizingNodeId) return n;
          const nextW = Math.max(120, Math.min(340, Math.round(pointerX - n.x)));
          const nextH = Math.max(52, Math.min(180, Math.round(pointerY - n.y)));
          return { ...n, width: nextW, height: nextH };
        })
      );
    } else if (resizingGroupId) {
      setGroups((prev) =>
        prev.map((g) => {
          if (g.id !== resizingGroupId) return g;
          const nextW = Math.max(180, Math.min(900, Math.round(pointerX - g.x)));
          const nextH = Math.max(120, Math.min(600, Math.round(pointerY - g.y)));
          return { ...g, width: nextW, height: nextH };
        })
      );
    }
  };

  const handleCanvasPointerUp = () => {
    setDraggingNodeId(null);
    setResizingNodeId(null);
    setResizingGroupId(null);
  };

  const saveCanvasToDb = async (): Promise<string | null> => {
    if (!title.trim()) return null;
    const url = editingId
      ? `${API_BASE_URL}/system-design/canvases/${encodeURIComponent(editingId)}`
      : `${API_BASE_URL}/system-design/canvases`;
    const res = await fetch(url, {
      method: editingId ? "PATCH" : "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        isPublic,
        nodes,
        edges,
        groups,
        notesText,
      }),
    });
    if (!res.ok) throw new Error("Failed to save canvas.");
    const raw = await res.json();
    const saved = (raw?.data ?? raw)?.canvas;
    if (saved?.id) {
      setEditingId(saved.id);
      setCanvasSlug(saved.slug);
      return saved.id;
    }
    return editingId;
  };

  const handleSaveCanvas = async () => {
    if (saving) return;
    setSaving(true);
    setSaveMessage(null);
    try {
      const id = await saveCanvasToDb();
      setSaveMessage("Architecture diagram saved.");
      if (id) void loadCanvasById(id);
      void loadData(false);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to save canvas.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveVersion = async () => {
    if (savingVersion) return;
    setSavingVersion(true);
    setSaveMessage(null);
    try {
      const id = await saveCanvasToDb();
      if (!id) return;
      const res = await fetch(
        `${API_BASE_URL}/system-design/canvases/${encodeURIComponent(id)}/versions`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        }
      );
      if (res.ok) {
        setSaveMessage("Version checkpoint saved.");
        void loadCanvasById(id);
      }
    } finally {
      setSavingVersion(false);
    }
  };

  const handleRestoreVersion = async (versionId: string) => {
    if (!editingId) return;
    const res = await fetch(
      `${API_BASE_URL}/system-design/canvases/${encodeURIComponent(editingId)}/versions/${encodeURIComponent(versionId)}/restore`,
      { method: "POST", credentials: "include" }
    );
    if (res.ok) {
      setSaveMessage("Restored diagram from selected version.");
      void loadCanvasById(editingId);
    }
  };

  const handleScoreArchitecture = async () => {
    if (scoring) return;
    setScoring(true);
    setSaveMessage(null);
    try {
      const id = await saveCanvasToDb();
      if (!id) return;
      const res = await fetch(
        `${API_BASE_URL}/system-design/canvases/${encodeURIComponent(id)}/score`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ designBrief }),
        }
      );
      if (!res.ok) throw new Error("Failed to evaluate architecture.");
      const raw = await res.json();
      const evalData = (raw?.data ?? raw)?.evaluation as EvaluationRecord;
      setEvaluation(evalData);
      if (evalData?.overallScore >= 70) {
        setSolvedChallengeIds((prev) => new Set(prev).add(activeChallengeId));
      } else if (evalData) {
        setFailedChallengeIds((prev) => new Set(prev).add(activeChallengeId));
      }
      void loadData(false);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Scoring failed.");
    } finally {
      setScoring(false);
    }
  };

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;
  const activeFlowStep = isFlowRunning ? workflowSequence[activeFlowStepIndex] : null;

  const askDiagramCopilot = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || aiLoading) return;
    setAiMessages((prev) => [...prev, { role: "user", text: clean }]);
    setAiPrompt("");
    setAiLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/system-design/assistant`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: clean,
          currentNodes: nodes,
          currentEdges: edges,
          currentGroups: groups,
          notesText,
        }),
      });
      if (!res.ok) throw new Error("Diagram AI Copilot is unavailable.");
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      setAiMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: payload?.reply || "Here is my suggestion for your architecture.",
          proposedDiagram: payload?.proposedDiagram,
        },
      ]);
    } catch (err: unknown) {
      setAiMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: err instanceof Error ? err.message : "Failed to get AI suggestion.",
        },
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  const applyProposedDiagram = (proposed: {
    title?: string;
    nodes: CanvasNode[];
    edges: CanvasEdge[];
    groups: CanvasGroup[];
    notesText?: string;
  }) => {
    if (proposed.title) setTitle(proposed.title);
    setNodes(proposed.nodes || []);
    setEdges(proposed.edges || []);
    setGroups(proposed.groups || []);
    if (proposed.notesText !== undefined) setNotesText(proposed.notesText);
    setSelectedNodeId(null);
    setSaveMessage("Applied AI-designed diagram to canvas! Click ▶ Run flow to animate.");
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl space-y-6">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-surface-muted" />
        <div className="h-[520px] animate-pulse rounded-2xl border border-border bg-surface" />
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto max-w-6xl space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          System Design Studio
        </h1>
        <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/5 p-6">
          <p className="font-semibold text-foreground">Unable to load System Design Studio</p>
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
              onClick={() => void loadData(true)}
              className="mt-4 inline-flex rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold hover:bg-surface-muted"
            >
              Try again
            </button>
          )}
        </div>
      </main>
    );
  }

  if (viewMode === "library") {
    const libraryItems: LibraryChallengeItem[] = [
      ...SYSTEM_DESIGN_CHALLENGES.map((c) => ({
        id: c.id,
        code: c.code,
        title: c.title,
        topic: c.topic,
        difficulty: c.difficulty,
        summary: c.brief,
        solved: solvedChallengeIds.has(c.id),
        failed: !solvedChallengeIds.has(c.id) && failedChallengeIds.has(c.id),
      })),
      ...canvases.map((c, idx) => ({
        id: `canvas:${c.id}`,
        code: `SAVED-${idx + 1}`,
        title: c.title,
        topic: "Saved Diagrams",
        difficulty: "CORE",
        summary: `${c.nodeCount} nodes · ${c.edgeCount} edges · v${c.currentVersion}`,
      })),
    ];

    return (
      <main className="mx-auto max-w-6xl space-y-6">
        <ChallengeLibraryBoard
          trackLabel="System Design Studio"
          heading="System Design Challenge Library"
          subtitle="Pick a real-world architecture challenge or open your saved canvas to design, animate traffic flows, and score across 12 dimensions."
          items={libraryItems}
          actionLabel="Design"
          onSelectChallenge={(item) => {
            if (item.id.startsWith("canvas:")) {
              const canvasId = item.id.slice("canvas:".length);
              void loadCanvasById(canvasId);
              setViewMode("workspace");
              return;
            }
            const preset = SYSTEM_DESIGN_CHALLENGES.find((c) => c.id === item.id);
            if (preset) {
              setActiveChallengeId(preset.id);
              setEditingId(null);
              setCanvasSlug(null);
              setTitle(preset.title);
              setDesignBrief(preset.brief);
              setNotesText(preset.starterNotes);
              setNodes(
                preset.starterNodes.map((n) => ({
                  ...n,
                  width: 170,
                  height: 68,
                  shape: defaultShapeForType(n.type),
                })),
              );
              setEdges(preset.starterEdges);
              setGroups([]);
              setEvaluation(null);
              setViewMode("workspace");
            }
          }}
        />
      </main>
    );
  }

  const loadPresetChallenge = (preset: (typeof SYSTEM_DESIGN_CHALLENGES)[number]) => {
    setActiveChallengeId(preset.id);
    setEditingId(null);
    setCanvasSlug(null);
    setTitle(preset.title);
    setDesignBrief(preset.brief);
    setNotesText(preset.starterNotes);
    setNodes(
      preset.starterNodes.map((n) => ({
        ...n,
        width: 170,
        height: 68,
        shape: defaultShapeForType(n.type),
      })),
    );
    setEdges(preset.starterEdges);
    setGroups([]);
    setEvaluation(null);
    setIsFlowRunning(false);
  };

  const currentPresetIdx = SYSTEM_DESIGN_CHALLENGES.findIndex((c) => c.id === activeChallengeId);
  const prevPreset = currentPresetIdx > 0 ? SYSTEM_DESIGN_CHALLENGES[currentPresetIdx - 1] : null;
  const nextPreset =
    currentPresetIdx >= 0 && currentPresetIdx < SYSTEM_DESIGN_CHALLENGES.length - 1
      ? SYSTEM_DESIGN_CHALLENGES[currentPresetIdx + 1]
      : null;
  const drawerFiltered = SYSTEM_DESIGN_CHALLENGES.filter((c) => {
    const q = drawerSearch.trim().toLowerCase();
    if (!q) return true;
    return `${c.code} ${c.title} ${c.topic} ${c.difficulty}`.toLowerCase().includes(q);
  });

  return (
    <main className="mx-auto w-full max-w-[1680px] space-y-4">
      {/* Aligned Single-Row Workspace Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-surface px-4 py-2.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode("library")}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground transition hover:border-accent/50 hover:text-accent"
          >
            <span aria-hidden="true">←</span>
            All Challenges
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-accent/35 bg-accent-soft/50 px-3 text-xs font-semibold text-accent transition hover:bg-accent-soft"
          >
            <span aria-hidden="true">☰</span>
            Design Challenges ({SYSTEM_DESIGN_CHALLENGES.length})
          </button>

          <div className="hidden items-center gap-1 sm:flex">
            <button
              type="button"
              disabled={!prevPreset}
              onClick={() => prevPreset && loadPresetChallenge(prevPreset)}
              className="inline-flex h-9 items-center rounded-xl border border-border bg-background px-2.5 text-xs font-medium text-muted transition hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              ‹ Prev
            </button>
            <button
              type="button"
              disabled={!nextPreset}
              onClick={() => nextPreset && loadPresetChallenge(nextPreset)}
              className="inline-flex h-9 items-center rounded-xl border border-border bg-background px-2.5 text-xs font-medium text-muted transition hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next ›
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-surface-muted/60 px-3 py-1.5">
            <span className="text-xs font-medium text-muted">Solved</span>
            <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
              {solvedChallengeIds.size}/{SYSTEM_DESIGN_CHALLENGES.length}
            </span>
          </div>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Canvas title"
            className="h-9 w-48 rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-accent sm:w-56"
          />
          <button
            type="button"
            onClick={() => {
              setActiveFlowStepIndex(0);
              setIsFlowRunning((prev) => !prev);
            }}
            className={`h-9 rounded-xl border px-3 text-xs font-semibold transition ${
              isFlowRunning
                ? "border-accent bg-accent text-white"
                : "border-border bg-background text-foreground hover:bg-surface-muted"
            }`}
          >
            {isFlowRunning ? "■ Stop flow" : "▶ Run flow"}
          </button>
          <button
            type="button"
            onClick={() => setIsPublic(!isPublic)}
            className="h-9 rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
          >
            {isPublic ? "Public" : "Private"}
          </button>
          <button
            type="button"
            disabled={savingVersion}
            onClick={() => void handleSaveVersion()}
            className="h-9 rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-surface-muted disabled:opacity-50"
          >
            {savingVersion ? "Saving…" : "Save version"}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveCanvas()}
            className="h-9 rounded-xl bg-accent px-4 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save diagram"}
          </button>
        </div>
      </div>

      {/* In-Page System Design Challenges Slide-Over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <button
            type="button"
            aria-label="Close System Design challenges drawer"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-slate-950/35"
          />
          <aside className="relative z-10 flex h-full w-full max-w-sm flex-col border-r border-border bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
              <div>
                <h2 className="text-sm font-bold text-foreground">System Design Challenges</h2>
                <p className="text-[11px] text-muted">
                  {solvedChallengeIds.size} solved of {SYSTEM_DESIGN_CHALLENGES.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-muted hover:text-foreground"
              >
                ✕
              </button>
            </div>
            <div className="border-b border-border p-3">
              <input
                type="search"
                value={drawerSearch}
                onChange={(e) => setDrawerSearch(e.target.value)}
                placeholder="Search System Design challenges..."
                className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-accent"
              />
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
              {drawerFiltered.map((c) => {
                const active = c.id === activeChallengeId;
                const done = solvedChallengeIds.has(c.id);
                const failed = !done && failedChallengeIds.has(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      loadPresetChallenge(c);
                      setDrawerOpen(false);
                    }}
                    className={`w-full rounded-xl border p-2.5 text-left transition ${
                      active
                        ? "border-accent bg-accent-soft/40"
                        : done
                          ? "border-emerald-500/40 bg-emerald-500/5 hover:border-emerald-500"
                          : failed
                            ? "border-amber-500/40 bg-amber-500/5 hover:border-amber-500"
                            : "border-border bg-background hover:border-accent/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold text-accent">
                        {c.code} · {c.topic}
                      </span>
                      <span className="flex items-center gap-1">
                        {done && (
                          <span className="rounded-full bg-emerald-500/20 px-1.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            ✓
                          </span>
                        )}
                        {failed && (
                          <span className="rounded-full bg-amber-500/25 px-1.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                            !
                          </span>
                        )}
                        <span className="rounded border border-border bg-surface px-1.5 py-0.5 text-[10px] text-muted">
                          {c.difficulty}
                        </span>
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-foreground">{c.title}</p>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      {saveMessage && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          ✓ {saveMessage} {isPublic && canvasSlug ? `· Share slug: ${canvasSlug}` : ""}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
        {/* Left: Tabbed Studio Panel (Components, Notes & Edges, AI Copilot, Scoring) */}
        <aside className="flex flex-col gap-3 lg:col-span-4">
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-border bg-surface p-2 shadow-xs sm:grid-cols-4 lg:grid-cols-2">
            {(
              [
                { id: "components", label: `Components (${palette.length})` },
                { id: "notes", label: `Notes & Edges (${edges.length})` },
                { id: "copilot", label: "AI Copilot" },
                { id: "scoring", label: "Scoring (12-Dim)" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLeftTab(tab.id)}
                className={`rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                  leftTab === tab.id
                    ? "bg-accent text-white shadow-2xs"
                    : "border border-border bg-background text-muted hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Selected Node Inspector (Top of Left Panel) */}
          {selectedNode && (
            <section className="rounded-2xl border border-accent/40 bg-surface p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-foreground">
                    Selected Node
                  </h3>
                  <span className="rounded-md bg-surface-muted px-2 py-0.5 text-[10px] font-semibold uppercase text-muted">
                    {selectedNode.type}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(null)}
                  aria-label="Close node inspector"
                  className="rounded-md px-1.5 py-0.5 text-xs text-muted hover:bg-surface-muted hover:text-foreground"
                >
                  ✕
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Component label</label>
                  <input
                    type="text"
                    value={selectedNode.label}
                    onChange={(e) =>
                      setNodes((prev) =>
                        prev.map((n) =>
                          n.id === selectedNode.id ? { ...n, label: e.target.value } : n
                        )
                      )
                    }
                    className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Shape</label>
                  <select
                    value={selectedNode.shape ?? defaultShapeForType(selectedNode.type)}
                    onChange={(e) =>
                      setNodes((prev) =>
                        prev.map((n) =>
                          n.id === selectedNode.id
                            ? { ...n, shape: e.target.value as NodeShape }
                            : n
                        )
                      )
                    }
                    className="h-9 w-full rounded-xl border border-border bg-background px-2.5 text-xs text-foreground outline-none focus:border-accent"
                  >
                    <option value="card">Rectangle Card</option>
                    <option value="pill">Pill / Oval</option>
                    <option value="cylinder">Database Cylinder</option>
                    <option value="gateway">Gateway Frame</option>
                    <option value="dashed">Dashed Box</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Width × Height</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={120}
                      max={340}
                      value={selectedNode.width ?? 156}
                      onChange={(e) =>
                        setNodes((prev) =>
                          prev.map((n) =>
                            n.id === selectedNode.id
                              ? { ...n, width: Math.max(120, Number(e.target.value) || 156) }
                              : n
                          )
                        )
                      }
                      className="h-9 w-full rounded-xl border border-border bg-background px-2 text-xs text-foreground outline-none focus:border-accent"
                    />
                    <span className="text-xs text-muted">×</span>
                    <input
                      type="number"
                      min={52}
                      max={180}
                      value={selectedNode.height ?? 62}
                      onChange={(e) =>
                        setNodes((prev) =>
                          prev.map((n) =>
                            n.id === selectedNode.id
                              ? { ...n, height: Math.max(52, Number(e.target.value) || 62) }
                              : n
                          )
                        )
                      }
                      className="h-9 w-full rounded-xl border border-border bg-background px-2 text-xs text-foreground outline-none focus:border-accent"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Node notes</label>
                  <input
                    type="text"
                    value={selectedNode.notes || ""}
                    onChange={(e) =>
                      setNodes((prev) =>
                        prev.map((n) =>
                          n.id === selectedNode.id ? { ...n, notes: e.target.value } : n
                        )
                      )
                    }
                    className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConnectSourceId(selectedNode.id)}
                  className="rounded-xl border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                >
                  Connect from here
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNodes((prev) => prev.filter((n) => n.id !== selectedNode.id));
                    setEdges((prev) =>
                      prev.filter(
                        (e) => e.sourceId !== selectedNode.id && e.targetId !== selectedNode.id
                      )
                    );
                    setSelectedNodeId(null);
                  }}
                  className="rounded-xl border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-muted"
                >
                  Delete
                </button>
              </div>
            </section>
          )}

          {leftTab === "components" && (
            <>
              <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold text-foreground">Components ({palette.length})</h2>
                  <button
                    type="button"
                    onClick={addGroup}
                    className="text-[11px] font-medium text-accent hover:underline"
                  >
                    + Add group
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {palette.map((item) => (
                    <button
                      key={item.type}
                      type="button"
                      title={item.label}
                      onClick={() => addComponent(item)}
                      className="flex items-center justify-between gap-1 rounded-xl border border-border bg-background/40 px-2.5 py-2 text-left text-xs font-medium text-foreground transition hover:border-accent/50 hover:bg-surface-muted"
                    >
                      <span className="leading-tight break-words">{item.label}</span>
                      <span className="shrink-0 text-[10px] text-muted">+</span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="flex-1 rounded-2xl border border-border bg-surface p-4 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold text-foreground">Saved designs</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setCanvasSlug(null);
                      setTitle("Untitled Architecture");
                      setNodes([]);
                      setEdges([]);
                      setGroups([]);
                      setNotesText("");
                      setVersions([]);
                      setEvaluation(null);
                      setIsFlowRunning(false);
                    }}
                    className="text-[11px] text-accent hover:underline"
                  >
                    Clear
                  </button>
                </div>
            {canvases.length === 0 ? (
              <p className="text-xs text-muted">No saved diagrams yet.</p>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {canvases.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => void loadCanvasById(c.id)}
                    className={`w-full text-left rounded-lg border px-2.5 py-2 text-xs ${
                      editingId === c.id
                        ? "border-accent bg-accent-soft/40 text-foreground"
                        : "border-border bg-background/40 text-muted hover:text-foreground"
                    }`}
                  >
                    <p className="font-semibold truncate">{c.title}</p>
                    <p className="text-[10px]">
                      v{c.currentVersion} · {c.nodeCount} nodes · {c.edgeCount} links
                    </p>
                  </button>
                ))}
              </div>
            )}
          </section>

          {versions.length > 0 && (
            <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm space-y-2">
              <h2 className="text-xs font-semibold text-foreground">Version history</h2>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {versions.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background/40 px-2.5 py-1.5 text-xs"
                  >
                    <span className="text-foreground truncate">{v.label}</span>
                    <button
                      type="button"
                      onClick={() => void handleRestoreVersion(v.id)}
                      className="text-[11px] font-medium text-accent hover:underline shrink-0"
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
            </>
          )}

          {leftTab === "notes" && (
            <div className="space-y-3">
              <section className="flex-1 rounded-2xl border border-border bg-surface p-4 shadow-sm space-y-2">
                <h3 className="text-xs font-semibold text-foreground">Connection labels ({edges.length})</h3>
                {edges.length === 0 ? (
                  <p className="text-xs text-muted">No connections yet.</p>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {edges.map((edge) => {
                      const src = nodes.find((n) => n.id === edge.sourceId)?.label || edge.sourceId;
                      const tgt = nodes.find((n) => n.id === edge.targetId)?.label || edge.targetId;
                      return (
                        <div key={edge.id} className="flex items-center gap-2 text-xs">
                          <span className="text-muted truncate w-28" title={`${src} -> ${tgt}`}>
                            {src} → {tgt}
                          </span>
                          <input
                            type="text"
                            value={edge.label || ""}
                            onChange={(e) =>
                              setEdges((prev) =>
                                prev.map((ed) =>
                                  ed.id === edge.id ? { ...ed, label: e.target.value } : ed
                                )
                              )
                            }
                            className="h-7 flex-1 rounded-lg border border-border bg-background px-2 text-xs text-foreground outline-none focus:border-accent"
                          />
                          <button
                            type="button"
                            onClick={() => setEdges((prev) => prev.filter((ed) => ed.id !== edge.id))}
                            className="text-muted hover:text-foreground"
                          >
                            ✕
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="flex-1 rounded-2xl border border-border bg-surface p-4 shadow-sm space-y-2">
                <h3 className="text-xs font-semibold text-foreground">
                  Design notes (requirements, APIs, trade-offs)
                </h3>
                <textarea
                  rows={8}
                  value={notesText}
                  onChange={(e) => setNotesText(e.target.value)}
                  placeholder="Document functional/non-functional requirements, APIs, schema, caching TTLs, failure handling, and trade-offs..."
                  className="w-full rounded-xl border border-border bg-background p-2.5 text-xs text-foreground outline-none focus:border-accent"
                />
              </section>
            </div>
          )}

          {leftTab === "copilot" && (
            <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm space-y-3">
              <div>
                <h2 className="text-sm font-semibold text-foreground">AI Diagram Design Copilot</h2>
                <p className="mt-0.5 text-[11px] text-muted">
                  Generate architectures, add caching/queues, or review bottlenecks.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  "Design a URL Shortener",
                  "Design a Real-Time Chat System",
                  "Add Redis Cache and Kafka Queue",
                  "Review bottlenecks in my diagram",
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => void askDiagramCopilot(preset)}
                    className="rounded-lg border border-border bg-background px-2 py-1 text-[10px] font-medium text-muted transition hover:border-accent/40 hover:text-foreground"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1 text-xs">
                {aiMessages.map((msg, idx) => (
                  <div key={idx} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[90%] rounded-xl px-3 py-2 leading-relaxed ${
                        msg.role === "user"
                          ? "bg-accent text-white"
                          : "border border-border bg-surface-muted text-foreground"
                      }`}
                    >
                      <p>{msg.text}</p>
                      {msg.proposedDiagram && (
                        <button
                          type="button"
                          onClick={() => applyProposedDiagram(msg.proposedDiagram!)}
                          className="mt-2 inline-flex rounded-lg bg-accent px-2.5 py-1 text-[11px] font-semibold text-white hover:brightness-110"
                        >
                          Apply to canvas ({msg.proposedDiagram.nodes.length} nodes)
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {aiLoading && (
                  <div className="rounded-xl border border-border bg-surface-muted px-3 py-2 text-muted">
                    Designing architecture…
                  </div>
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void askDiagramCopilot(aiPrompt);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Ask Copilot..."
                  className="h-9 flex-1 rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-accent"
                />
                <button
                  type="submit"
                  disabled={!aiPrompt.trim() || aiLoading}
                  className="rounded-xl bg-accent px-3 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
                >
                  {aiLoading ? "…" : "Ask"}
                </button>
              </form>
            </section>
          )}

          {leftTab === "scoring" && (
            <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm space-y-3">
              <div>
                <h2 className="text-sm font-semibold text-foreground">12-Dimension Scoring</h2>
                <p className="mt-0.5 text-[11px] text-muted">
                  Evaluate scalability, reliability, caching, queues, and trade-offs.
                </p>
              </div>
              <div className="space-y-2">
                <input
                  type="text"
                  value={designBrief}
                  onChange={(e) => setDesignBrief(e.target.value)}
                  placeholder="Design prompt / brief"
                  className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-accent"
                />
                <button
                  type="button"
                  disabled={scoring}
                  onClick={() => void handleScoreArchitecture()}
                  className="w-full rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
                >
                  {scoring ? "Evaluating…" : "Score architecture"}
                </button>
              </div>
              {evaluation ? (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted">Overall Score</span>
                    <span className="text-lg font-bold tabular-nums text-foreground">
                      {evaluation.overallScore} / 100
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {Object.entries(evaluation.dimensionScoresJson || {}).map(([dim, score]) => (
                      <div key={dim} className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-foreground">{DIMENSION_LABELS[dim] || dim}</span>
                          <span className="font-semibold tabular-nums">{score}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                          <div className="h-full rounded-full bg-accent" style={{ width: `${score}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="py-2 text-center text-xs text-muted">
                  Click &quot;Score architecture&quot; to evaluate your diagram.
                </p>
              )}
            </section>
          )}
        </aside>

        {/* Right: Problem Statement + Interactive Canvas + Inspector */}
        <div className="flex flex-col gap-4 lg:col-span-8 min-w-0">
          {/* Polished Problem Statement Card */}
          {(() => {
            const activePreset = SYSTEM_DESIGN_CHALLENGES.find((c) => c.id === activeChallengeId);
            if (!activePreset) return null;
            return (
              <section className="rounded-2xl border border-border border-l-4 border-l-accent bg-surface p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-accent-soft px-2 py-0.5 font-mono text-xs font-bold text-accent">
                      {activePreset.code}
                    </span>
                    <span className="rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-muted">
                      {activePreset.topic}
                    </span>
                    <span className="rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-muted">
                      {activePreset.difficulty.charAt(0) + activePreset.difficulty.slice(1).toLowerCase()}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                    Problem Statement
                  </span>
                </div>

                <h1 className="mt-2.5 text-lg font-bold tracking-tight text-foreground">
                  {activePreset.title}
                </h1>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  {designBrief}
                </p>
              </section>
            );
          })()}

          {/* Interactive Canvas + Fullscreen Preview Container */}
          <div
            className={
              isCanvasFullscreen
                ? "fixed inset-0 z-50 flex flex-col gap-3 bg-background p-4"
                : "flex flex-col gap-3"
            }
          >
            {/* Toolbar: Canvas Size, Zoom, Connect Hint, Fullscreen */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-2.5 text-xs text-muted">
              <div className="flex items-center gap-2">
                {isCanvasFullscreen && (
                  <span className="font-semibold text-foreground">{title || "System Design Preview"}</span>
                )}
                <span>
                  {connectSourceId
                    ? "Click a target component to connect..."
                    : "Drag nodes to move. Drag bottom-right corner to resize."}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isCanvasFullscreen && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFlowStepIndex(0);
                      setIsFlowRunning((prev) => !prev);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      isFlowRunning
                        ? "border-accent bg-accent text-white"
                        : "border-border bg-background text-foreground hover:bg-surface-muted"
                    }`}
                  >
                    {isFlowRunning ? "■ Stop flow" : "▶ Run flow"}
                  </button>
                )}
                {connectSourceId && (
                  <button
                    type="button"
                    onClick={() => setConnectSourceId(null)}
                    className="font-semibold text-foreground hover:underline mr-2"
                  >
                    Cancel link
                  </button>
                )}
                <label className="flex items-center gap-1">
                  <span>Size:</span>
                  <select
                    value={`${canvasSize.width}x${canvasSize.height}`}
                    onChange={(e) => {
                      const [w, h] = e.target.value.split("x").map(Number);
                      setCanvasSize({ width: w, height: h });
                    }}
                    className="rounded-lg border border-border bg-background px-2 py-1 text-xs text-foreground outline-none"
                  >
                    <option value="1200x700">1200 × 700</option>
                    <option value="1400x820">1400 × 820</option>
                    <option value="1800x1050">1800 × 1050</option>
                    <option value="2400x1400">2400 × 1400</option>
                  </select>
                </label>

                <label className="flex items-center gap-1">
                  <span>Zoom:</span>
                  <select
                    value={zoomPercent}
                    onChange={(e) => setZoomPercent(Number(e.target.value))}
                    className="rounded-lg border border-border bg-background px-2 py-1 text-xs text-foreground outline-none"
                  >
                    <option value={75}>75%</option>
                    <option value={100}>100%</option>
                    <option value={125}>125%</option>
                  </select>
                </label>

                <button
                  type="button"
                  onClick={() => setIsCanvasFullscreen((prev) => !prev)}
                  className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface-muted transition"
                  title="Fullscreen preview with live run flow"
                >
                  {isCanvasFullscreen ? "✕ Exit Fullscreen" : "⛶ Fullscreen Preview"}
                </button>
              </div>
            </div>

            {/* Scrollable Viewport (Horizontal + Vertical Scrollbars) */}
            <div
              className={
                isCanvasFullscreen
                  ? "flex-1 w-full overflow-auto rounded-2xl border border-border bg-surface shadow-sm"
                  : "h-[500px] w-full overflow-auto rounded-2xl border border-border bg-surface shadow-sm"
              }
            >
            <div
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              style={{
                width: canvasSize.width,
                height: canvasSize.height,
                transform: `scale(${zoomPercent / 100})`,
                transformOrigin: "top left",
                backgroundImage:
                  "radial-gradient(circle, var(--border) 1px, transparent 1px)",
                backgroundSize: "24px 24px",
              }}
              className="relative select-none"
            >
              {/* Logical Boundary Groups */}
              {groups.map((grp) => (
                <div
                  key={grp.id}
                  style={{ left: grp.x, top: grp.y, width: grp.width, height: grp.height }}
                  className="absolute rounded-2xl border border-dashed border-border-strong bg-surface-muted/30 p-2"
                >
                  <div className="flex items-center justify-between">
                    <input
                      type="text"
                      value={grp.title}
                      onChange={(e) =>
                        setGroups((prev) =>
                          prev.map((g) => (g.id === grp.id ? { ...g, title: e.target.value } : g))
                        )
                      }
                      className="bg-transparent text-[11px] font-semibold text-muted outline-none focus:text-foreground"
                    />
                    <button
                      type="button"
                      onClick={() => setGroups((prev) => prev.filter((g) => g.id !== grp.id))}
                      className="text-[10px] text-muted hover:text-foreground"
                    >
                      ✕
                    </button>
                  </div>
                  {/* Group Resize Handle */}
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setResizingGroupId(grp.id);
                    }}
                    title="Drag to resize group"
                    className="absolute bottom-1 right-1 size-3 cursor-nwse-resize rounded-sm border-r-2 border-b-2 border-border-strong"
                  />
                </div>
              ))}

              {/* SVG Edges + Animated Flow Packets */}
              <svg className="pointer-events-none absolute inset-0 h-full w-full">
                <defs>
                  <marker
                    id="arrow-head"
                    markerWidth="8"
                    markerHeight="8"
                    refX="6"
                    refY="3"
                    orient="auto"
                  >
                    <path d="M0,0 L0,6 L6,3 z" className="fill-border-strong" />
                  </marker>
                </defs>

                {edges.map((edge) => {
                  const src = nodes.find((n) => n.id === edge.sourceId);
                  const tgt = nodes.find((n) => n.id === edge.targetId);
                  if (!src || !tgt) return null;

                  const x1 = src.x + (src.width ?? 156) / 2;
                  const y1 = src.y + (src.height ?? 62) / 2;
                  const x2 = tgt.x + (tgt.width ?? 156) / 2;
                  const y2 = tgt.y + (tgt.height ?? 62) / 2;
                  const isEdgeActive = isFlowRunning && activeFlowStep?.viaEdgeId === edge.id;

                  return (
                    <g key={edge.id}>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="currentColor"
                        markerEnd="url(#arrow-head)"
                        className={isEdgeActive ? "text-accent" : "text-border-strong"}
                        strokeWidth={isEdgeActive ? "2.5" : "2"}
                        strokeDasharray={isFlowRunning ? "6 4" : undefined}
                      />

                      {isFlowRunning && (
                        <circle r={isEdgeActive ? "5" : "3.5"} className="fill-accent">
                          <animateMotion
                            dur={isEdgeActive ? "1s" : "2.2s"}
                            repeatCount="indefinite"
                            path={`M ${x1} ${y1} L ${x2} ${y2}`}
                          />
                        </circle>
                      )}

                      {edge.label && (
                        <text
                          x={(x1 + x2) / 2}
                          y={(y1 + y2) / 2 - 7}
                          textAnchor="middle"
                          className={`text-[10px] font-medium ${
                            isEdgeActive ? "fill-accent" : "fill-muted"
                          }`}
                        >
                          {edge.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* Nodes with Distinct Shapes & Resize Handle */}
              {nodes.map((node) => {
                const isSelected = selectedNodeId === node.id;
                const isSource = connectSourceId === node.id;
                const isFlowActive = isFlowRunning && activeFlowStep?.nodeId === node.id;
                const isJustAdded = recentlyAddedId === node.id;
                const shape = node.shape ?? defaultShapeForType(node.type);
                const w = node.width ?? 156;
                const h = node.height ?? 62;

                return (
                  <div
                    key={node.id}
                    onPointerDown={() => setDraggingNodeId(node.id)}
                    onClick={() => handleNodeClick(node.id)}
                    style={{ left: node.x, top: node.y, width: w, height: h }}
                    className={`absolute flex flex-col justify-center cursor-grab active:cursor-grabbing border bg-surface-solid px-3 py-2 shadow-sm transition ${getShapeClasses(
                      shape
                    )} ${
                      isSource || isFlowActive || isJustAdded
                        ? "border-accent ring-2 ring-accent/35"
                        : isSelected
                        ? "border-accent"
                        : "border-border hover:border-accent/50"
                    }`}
                  >
                    <p className="text-[10px] font-medium text-muted uppercase truncate">
                      {node.type.replace(/_/g, " ")}
                    </p>
                    <p className="text-xs font-semibold text-foreground truncate">{node.label}</p>

                    {/* Node Corner Resize Handle */}
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setResizingNodeId(node.id);
                      }}
                      title="Drag to resize component"
                      className="absolute bottom-1 right-1.5 size-2.5 cursor-nwse-resize border-r-2 border-b-2 border-border-strong"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Workflow Execution Trace (Visible while Run Flow is active) */}
          {isFlowRunning && workflowSequence.length > 0 && (
            <section className="rounded-2xl border border-accent/40 bg-surface p-4 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-foreground">
                  Live request workflow trace (Step {activeFlowStepIndex + 1} of {workflowSequence.length})
                </h3>
                <span className="text-xs font-medium text-accent">
                  Active: {activeFlowStep?.label}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {workflowSequence.map((item, idx) => {
                  const active = idx === activeFlowStepIndex;
                  return (
                    <div key={item.nodeId} className="flex items-center gap-1.5">
                      {item.viaLabel && (
                        <span className="text-[11px] text-muted">→ {item.viaLabel} →</span>
                      )}
                      <span
                        className={`rounded-lg border px-2.5 py-1 font-medium transition ${
                          active
                            ? "border-accent bg-accent text-white"
                            : "border-border bg-surface-muted text-muted"
                        }`}
                      >
                        {item.step}. {item.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
          </div>
        </div>
      </div>
    </main>
  );
}
