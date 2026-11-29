"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

type ProjectLevel = "FOUNDATION" | "INTERMEDIATE" | "PRODUCTION";

interface DsaProjectCatalogItem {
  slug: string;
  title: string;
  level: ProjectLevel;
  dsaConcepts: string[];
  summary: string;
  whyThisProject: string;
  milestones: string[];
  estimatedHours: number;
  realWorldUseCase: string;
}

interface SavedProjectBlueprint {
  id: string;
  slug: string;
  title: string;
  level: string;
  dsaConceptsJson: string[];
  summary: string;
  whyThisProject: string;
  aiExplanation: string;
  milestonesJson: string[];
  estimatedHours: number;
  status: string;
  updatedAt: string;
}

interface RecommendedProject extends DsaProjectCatalogItem {
  matchScore: number;
  matchedConcepts: string[];
  aiExplanation: string;
  providerUsed: string;
}

const LEVEL_LABELS: Record<string, string> = {
  ALL: "All Levels",
  FOUNDATION: "Foundation",
  INTERMEDIATE: "Intermediate",
  PRODUCTION: "Production",
};

export function ProjectsClient() {
  const [concepts, setConcepts] = useState<string[]>([]);
  const [catalog, setCatalog] = useState<DsaProjectCatalogItem[]>([]);
  const [savedBlueprints, setSavedBlueprints] = useState<SavedProjectBlueprint[]>([]);
  const [selectedLevel, setSelectedLevel] = useState<string>("ALL");
  const [selectedConcept, setSelectedConcept] = useState<string>("");
  const [aiConcepts, setAiConcepts] = useState<string[]>(["Hash Map", "Sliding Window"]);
  const [aiLevel, setAiLevel] = useState<string>("INTERMEDIATE");
  const [goal, setGoal] = useState("Build backend systems using core DSA patterns");
  const [recommendation, setRecommendation] = useState<RecommendedProject | null>(null);
  const [alternatives, setAlternatives] = useState<DsaProjectCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [recommending, setRecommending] = useState(false);
  const [savingSlug, setSavingSlug] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadMapping = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedLevel && selectedLevel !== "ALL") params.set("level", selectedLevel);
      if (selectedConcept) params.set("concept", selectedConcept);
      const res = await fetch(`${API_BASE_URL}/projects/mapping?${params.toString()}`, {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(`Sign in to load DSA-to-Project mapping (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      setConcepts(Array.isArray(payload?.concepts) ? payload.concepts : []);
      setCatalog(Array.isArray(payload?.catalog) ? payload.catalog : []);
      setSavedBlueprints(
        Array.isArray(payload?.savedBlueprints) ? payload.savedBlueprints : [],
      );
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load DSA project mapping.",
      );
    } finally {
      setLoading(false);
    }
  }, [selectedLevel, selectedConcept]);

  useEffect(() => {
    void loadMapping();
  }, [loadMapping]);

  const toggleAiConcept = (concept: string) => {
    setAiConcepts((prev) =>
      prev.includes(concept) ? prev.filter((c) => c !== concept) : [...prev, concept],
    );
  };

  const handleRecommend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (recommending) return;
    setRecommending(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`${API_BASE_URL}/projects/recommend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          concepts: aiConcepts,
          level: aiLevel,
          goal,
        }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.message ?? `Recommendation failed (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      setRecommendation(payload?.recommended ?? null);
      setAlternatives(Array.isArray(payload?.alternatives) ? payload.alternatives : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate recommendation.");
    } finally {
      setRecommending(false);
    }
  };

  const handleSaveBlueprint = async (
    item: DsaProjectCatalogItem & { aiExplanation?: string },
  ) => {
    setSavingSlug(item.slug);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`${API_BASE_URL}/projects/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          slug: item.slug,
          title: item.title,
          level: item.level,
          dsaConcepts: item.dsaConcepts,
          summary: item.summary,
          whyThisProject: item.whyThisProject,
          aiExplanation: item.aiExplanation ?? item.whyThisProject,
          milestones: item.milestones,
          estimatedHours: item.estimatedHours,
        }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.message ?? `Save failed (${res.status})`);
      }
      setStatusMessage(`Saved "${item.title}" to your project blueprints.`);
      await loadMapping();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save blueprint.");
    } finally {
      setSavingSlug(null);
    }
  };

  const savedSlugs = useMemo(
    () => new Set(savedBlueprints.map((b) => b.slug)),
    [savedBlueprints],
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            DSA → Project Mapping
          </h1>
          <p className="mt-1 text-sm text-muted">
            Connect algorithmic data structures to Foundation, Intermediate, and
            Production engineering projects with AI recommendations and explanations.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/skill-graph"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            Skill Graph
          </Link>
          <Link
            href="/roadmap"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            Roadmap
          </Link>
        </div>
      </header>

      {error && (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm text-foreground">
          {error}
        </div>
      )}
      {statusMessage && (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm text-foreground">
          {statusMessage}
        </div>
      )}

      {/* AI Recommender & Explanation Panel */}
      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              AI Project Recommender & Concept Explainer
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Pick DSA concepts you want to practice and get a tailored project +
              explanation of how those data structures power the system.
            </p>
          </div>
        </div>

        <form onSubmit={handleRecommend} className="mt-4 flex flex-col gap-4">
          <div className="flex flex-wrap gap-1.5">
            {concepts.map((concept) => {
              const active = aiConcepts.includes(concept);
              return (
                <button
                  key={concept}
                  type="button"
                  onClick={() => toggleAiConcept(concept)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? "border-accent bg-accent text-white"
                      : "border-border bg-surface-muted text-muted hover:text-foreground"
                  }`}
                >
                  {concept}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-3">
              <label
                htmlFor="ai-project-level"
                className="mb-1 block text-xs font-medium text-muted"
              >
                Target Level
              </label>
              <select
                id="ai-project-level"
                value={aiLevel}
                onChange={(e) => setAiLevel(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
              >
                <option value="FOUNDATION">Foundation</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="PRODUCTION">Production</option>
              </select>
            </div>
            <div className="sm:col-span-6">
              <label
                htmlFor="ai-project-goal"
                className="mb-1 block text-xs font-medium text-muted"
              >
                Engineering Goal
              </label>
              <input
                id="ai-project-goal"
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="e.g. Prepare for backend systems interviews"
                className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
              />
            </div>
            <div className="flex items-end sm:col-span-3">
              <button
                type="submit"
                disabled={recommending}
                className="w-full rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50"
              >
                {recommending ? "Analyzing..." : "Recommend Project"}
              </button>
            </div>
          </div>
        </form>

        {recommendation && (
          <div className="mt-5 rounded-xl border border-border bg-surface-muted p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded border border-border bg-surface px-2 py-0.5 text-xs font-medium text-foreground">
                    {LEVEL_LABELS[recommendation.level] ?? recommendation.level}
                  </span>
                  <span className="rounded border border-border bg-surface px-2 py-0.5 text-xs text-muted tabular-nums">
                    Match {recommendation.matchScore}%
                  </span>
                  <span className="text-xs text-muted tabular-nums">
                    ~{recommendation.estimatedHours}h
                  </span>
                </div>
                <h3 className="mt-2 text-lg font-semibold text-foreground">
                  {recommendation.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => void handleSaveBlueprint(recommendation)}
                disabled={savingSlug === recommendation.slug}
                className="rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-50"
              >
                {savingSlug === recommendation.slug
                  ? "Saving..."
                  : savedSlugs.has(recommendation.slug)
                  ? "Save Another Copy"
                  : "Save Blueprint"}
              </button>
            </div>

            <p className="mt-2 text-sm leading-relaxed text-foreground">
              {recommendation.aiExplanation}
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {recommendation.dsaConcepts.map((c) => (
                <span
                  key={c}
                  className="rounded-md border border-border bg-surface px-2 py-0.5 text-xs text-muted"
                >
                  {c}
                </span>
              ))}
            </div>

            {alternatives.length > 0 && (
              <div className="mt-3 border-t border-border pt-3 text-xs text-muted">
                Also relevant:{" "}
                {alternatives.map((alt) => alt.title).join(" · ")}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Concept-to-Project Catalog */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(["ALL", "FOUNDATION", "INTERMEDIATE", "PRODUCTION"] as const).map(
              (lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelectedLevel(lvl)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    selectedLevel === lvl
                      ? "border-accent bg-accent text-white"
                      : "border-border bg-surface text-muted hover:text-foreground"
                  }`}
                >
                  {LEVEL_LABELS[lvl]}
                </button>
              ),
            )}
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Filter by DSA concept"
              value={selectedConcept}
              onChange={(e) => setSelectedConcept(e.target.value)}
              className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-foreground outline-none focus:border-accent"
            >
              <option value="">All DSA Concepts</option>
              {concepts.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
            Loading DSA-to-Project map...
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {catalog.map((item) => (
              <article
                key={item.slug}
                className="flex flex-col justify-between rounded-xl border border-border bg-surface p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-xs font-medium text-foreground">
                      {LEVEL_LABELS[item.level] ?? item.level}
                    </span>
                    <span className="text-xs text-muted tabular-nums">
                      ~{item.estimatedHours} hrs
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-base font-semibold text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-sm text-muted">{item.summary}</p>
                  <p className="mt-2 text-xs text-foreground">
                    <span className="font-medium">Why it matters:</span>{" "}
                    {item.whyThisProject}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {item.dsaConcepts.map((c) => (
                      <span
                        key={c}
                        className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-xs text-muted"
                      >
                        {c}
                      </span>
                    ))}
                  </div>

                  <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-muted">
                    {item.milestones.map((m, idx) => (
                      <li key={idx}>{m}</li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <span className="text-xs text-muted">{item.realWorldUseCase}</span>
                  <div className="flex items-center gap-1.5">
                    <Link
                      href={`/projects/architecture?slug=${encodeURIComponent(item.slug)}`}
                      className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground transition hover:bg-surface-muted"
                    >
                      Architecture
                    </Link>
                    <Link
                      href={`/projects/builder?slug=${encodeURIComponent(item.slug)}`}
                      className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground transition hover:bg-surface-muted"
                    >
                      Builder
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleSaveBlueprint(item)}
                      disabled={savingSlug === item.slug}
                      className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-surface disabled:opacity-50"
                    >
                      {savingSlug === item.slug
                        ? "Saving..."
                        : savedSlugs.has(item.slug)
                        ? "Saved"
                        : "Save Blueprint"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Saved Project Blueprints */}
      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">
            Saved Project Blueprints
          </h2>
          <span className="text-xs text-muted tabular-nums">
            {savedBlueprints.length}
          </span>
        </div>
        {savedBlueprints.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            No saved project blueprints yet. Save any project above to track it in
            your Phase 5 builder workspace.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {savedBlueprints.map((bp) => (
              <div
                key={bp.id}
                className="rounded-lg border border-border bg-surface-muted p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    {bp.title}
                  </h3>
                  <span className="rounded border border-border bg-surface px-2 py-0.5 text-xs text-muted">
                    {LEVEL_LABELS[bp.level] ?? bp.level}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">{bp.aiExplanation}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
