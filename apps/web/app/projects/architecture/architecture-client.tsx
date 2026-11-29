"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface ArchitectureLayer {
  id: string;
  name: string;
  responsibility: string;
  components: string[];
}

interface DataFlowStep {
  step: number;
  from: string;
  to: string;
  payload: string;
  complexity: string;
}

interface FlowchartNode {
  id: string;
  label: string;
  kind: "start" | "process" | "decision" | "end";
  next: Array<{ label?: string; targetId: string }>;
}

interface DsaOperationMappingItem {
  operation: string;
  dataStructure: string;
  timeComplexity: string;
  spaceComplexity: string;
  invariant: string;
}

interface ProjectArchitectureSpec {
  version: string;
  slug: string;
  title: string;
  level: string;
  overview: string;
  layers: ArchitectureLayer[];
  dataFlow: DataFlowStep[];
  algorithmFlowchart: FlowchartNode[];
  dsaOperationMapping: DsaOperationMappingItem[];
}

const PROJECT_OPTIONS = [
  { slug: "lru-cache-engine", label: "LRU Cache Engine" },
  { slug: "autocomplete-search-trie", label: "Autocomplete Search Trie" },
  { slug: "expression-ast-parser", label: "Expression & Rule AST Evaluator" },
  { slug: "rate-limiter-gateway", label: "Sliding Window Rate Limiter" },
  { slug: "task-dependency-scheduler", label: "DAG Task Dependency Scheduler" },
  { slug: "route-pathfinder-engine", label: "Route Pathfinder & Dispatch Engine" },
  { slug: "log-structured-search-index", label: "Mini Log-Structured Search Index" },
  { slug: "consistent-hash-ring", label: "Distributed Consistent Hash Ring" },
];

export function ArchitectureClient() {
  const [slug, setSlug] = useState("lru-cache-engine");
  const [arch, setArch] = useState<ProjectArchitectureSpec | null>(null);
  const [overviewDraft, setOverviewDraft] = useState("");
  const [customNotes, setCustomNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("slug");
      if (q) setSlug(q);
    }
  }, []);

  const loadArchitecture = useCallback(async (targetSlug: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/projects/${encodeURIComponent(targetSlug)}/architecture`,
        { credentials: "include" },
      );
      if (!res.ok) {
        throw new Error(`Sign in to load project architecture (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.architecture) {
        setArch(payload.architecture);
        setOverviewDraft(payload.architecture.overview ?? "");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load architecture.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadArchitecture(slug);
  }, [slug, loadArchitecture]);

  const handleSaveArchitecture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setStatus(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/projects/${encodeURIComponent(slug)}/architecture`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ overview: overviewDraft, customNotes }),
        },
      );
      if (!res.ok) {
        throw new Error(`Save failed (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.architecture) {
        setArch(payload.architecture);
      }
      setStatus("Saved architecture notes to PostgreSQL.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save architecture.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Project Architecture & DSA Mapping
          </h1>
          <p className="mt-1 text-sm text-muted">
            Layered system architecture, request data flow, algorithm flowchart,
            and DSA-operation complexity invariants.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/projects"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            All Projects
          </Link>
          <Link
            href={`/projects/builder?slug=${encodeURIComponent(slug)}`}
            className="rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-white transition hover:opacity-90"
          >
            Open Project Builder
          </Link>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4">
        <div className="flex items-center gap-3">
          <label
            htmlFor="arch-project-select"
            className="text-xs font-medium text-muted"
          >
            Project Blueprint
          </label>
          <select
            id="arch-project-select"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
          >
            {PROJECT_OPTIONS.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        {arch && (
          <span className="rounded-md border border-border bg-surface-muted px-2.5 py-1 text-xs font-medium text-foreground">
            {arch.level}
          </span>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm text-foreground">
          {error}
        </div>
      )}
      {status && (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm text-foreground">
          {status}
        </div>
      )}

      {loading || !arch ? (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
          Loading architecture specification...
        </div>
      ) : (
        <>
          {/* Architecture Layers */}
          <section className="rounded-xl border border-border bg-surface p-5">
            <h2 className="text-base font-semibold text-foreground">
              1. Layered Architecture
            </h2>
            <p className="mt-1 text-sm text-muted">{arch.overview}</p>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
              {arch.layers.map((layer) => (
                <div
                  key={layer.id}
                  className="rounded-lg border border-border bg-surface-muted p-4"
                >
                  <h3 className="text-sm font-semibold text-foreground">
                    {layer.name}
                  </h3>
                  <p className="mt-1 text-xs text-muted">{layer.responsibility}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {layer.components.map((comp) => (
                      <span
                        key={comp}
                        className="rounded border border-border bg-surface px-2 py-0.5 text-xs text-foreground"
                      >
                        {comp}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Data Flow + Algorithm Flowchart */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="text-base font-semibold text-foreground">
                2. Data Flow Pipeline
              </h2>
              <div className="mt-4 flex flex-col gap-3">
                {arch.dataFlow.map((df) => (
                  <div
                    key={df.step}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-muted p-3"
                  >
                    <div>
                      <div className="text-xs font-medium text-muted tabular-nums">
                        Step {df.step}: {df.from} → {df.to}
                      </div>
                      <div className="mt-0.5 text-sm text-foreground">
                        {df.payload}
                      </div>
                    </div>
                    <span className="shrink-0 rounded border border-border bg-surface px-2 py-1 text-xs font-medium text-foreground tabular-nums">
                      {df.complexity}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="text-base font-semibold text-foreground">
                3. Algorithm Flowchart
              </h2>
              <div className="mt-4 flex flex-col gap-2.5">
                {arch.algorithmFlowchart.map((node) => (
                  <div
                    key={node.id}
                    className="rounded-lg border border-border bg-surface-muted p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {node.label}
                      </span>
                      <span className="rounded border border-border bg-surface px-2 py-0.5 text-xs text-muted">
                        {node.kind}
                      </span>
                    </div>
                    {node.next.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-2 text-xs text-muted">
                        {node.next.map((edge, idx) => (
                          <span key={idx}>
                            {edge.label ? `${edge.label} → ` : "→ "}
                            {arch.algorithmFlowchart.find(
                              (n) => n.id === edge.targetId,
                            )?.label ?? edge.targetId}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* DSA-Operation Mapping Table */}
          <section className="rounded-xl border border-border bg-surface p-5">
            <h2 className="text-base font-semibold text-foreground">
              4. DSA-Operation Mapping & Invariants
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted">
                    <th className="py-2 pr-4 font-medium">Operation</th>
                    <th className="py-2 pr-4 font-medium">Data Structure</th>
                    <th className="py-2 pr-4 font-medium">Time</th>
                    <th className="py-2 pr-4 font-medium">Space</th>
                    <th className="py-2 font-medium">Invariant</th>
                  </tr>
                </thead>
                <tbody>
                  {arch.dsaOperationMapping.map((row, idx) => (
                    <tr
                      key={idx}
                      className="border-b border-border last:border-b-0"
                    >
                      <td className="py-2.5 pr-4 font-medium text-foreground">
                        {row.operation}
                      </td>
                      <td className="py-2.5 pr-4 text-muted">
                        {row.dataStructure}
                      </td>
                      <td className="py-2.5 pr-4 text-foreground tabular-nums">
                        {row.timeComplexity}
                      </td>
                      <td className="py-2.5 pr-4 text-muted tabular-nums">
                        {row.spaceComplexity}
                      </td>
                      <td className="py-2.5 text-xs text-muted">
                        {row.invariant}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Persist Architecture Notes */}
          <form
            onSubmit={handleSaveArchitecture}
            className="rounded-xl border border-border bg-surface p-5"
          >
            <h2 className="text-base font-semibold text-foreground">
              Save Custom Architecture Overview & Notes
            </h2>
            <div className="mt-3 flex flex-col gap-3">
              <textarea
                rows={2}
                value={overviewDraft}
                onChange={(e) => setOverviewDraft(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
              />
              <input
                type="text"
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="Optional design notes (e.g. concurrency locking or eviction edge cases)..."
                className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Architecture"}
                </button>
              </div>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
