"use client";

import type { ProblemDifficulty } from "../../lib/problems-api";

const TIER_NODES: Array<{
  id: ProblemDifficulty;
  step: string;
  label: string;
  subtitle: string;
  count: number;
  offsetClass: string;
}> = [
  {
    id: "ROOKIE",
    step: "01",
    label: "Rookie",
    subtitle: "Basic",
    count: 18,
    offsetClass: "lg:translate-y-0",
  },
  {
    id: "CORE",
    step: "02",
    label: "Core",
    subtitle: "Easy",
    count: 20,
    offsetClass: "lg:translate-y-0",
  },
  {
    id: "ELITE",
    step: "03",
    label: "Elite",
    subtitle: "Medium",
    count: 22,
    offsetClass: "lg:translate-y-0",
  },
  {
    id: "APEX",
    step: "04",
    label: "Apex",
    subtitle: "Hard",
    count: 16,
    offsetClass: "lg:translate-y-0",
  },
  {
    id: "QUANTUM",
    step: "05",
    label: "Quantum",
    subtitle: "Complex",
    count: 14,
    offsetClass: "lg:translate-y-0",
  },
  {
    id: "MINDBEND",
    step: "06",
    label: "Mindbend",
    subtitle: "Master",
    count: 10,
    offsetClass: "lg:translate-y-0",
  },
];

export function ProblemLevelMap({
  selectedDifficulty,
  tierCounts,
  onSelectDifficulty,
}: {
  selectedDifficulty: ProblemDifficulty | "";
  tierCounts?: Partial<Record<ProblemDifficulty, number>>;
  onSelectDifficulty: (next: ProblemDifficulty | "") => void;
}) {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-border bg-surface p-5 shadow-sm sm:p-6">
      {/* Subtle architectural dot grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          backgroundImage:
            "radial-gradient(rgba(24,24,27,0.14) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
      />

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
            Progression Path · 6 Levels
          </p>
          <h2 className="mt-0.5 text-base font-semibold text-foreground sm:text-lg">
            Choose Your Arena Level
          </h2>
        </div>

        <button
          type="button"
          onClick={() => onSelectDifficulty("")}
          className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
            selectedDifficulty === ""
              ? "border-accent bg-accent text-accent-foreground"
              : "border-border bg-surface-muted text-muted hover:border-accent/40 hover:text-foreground"
          }`}
        >
          All Levels
        </button>
      </div>

      {/* Horizontal Circuit Path */}
      <div className="relative z-10 mt-6">
        {/* Dashed horizontal SVG connector (desktop) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1000 110"
          preserveAspectRatio="none"
          className="pointer-events-none absolute top-7 right-8 left-8 hidden h-20 w-[calc(100%-4rem)] lg:block"
          fill="none"
        >
          <polyline
            points="40,45 960,45"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="6 6"
            className="text-accent/40"
          />
        </svg>

        <div className="relative grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 lg:gap-4">
          {TIER_NODES.map((node) => {
            const isSelected = selectedDifficulty === node.id;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() =>
                  onSelectDifficulty(isSelected ? "" : node.id)
                }
                className={`group relative flex flex-col items-start rounded-2xl border p-3.5 text-left transition duration-200 ${node.offsetClass} ${
                  isSelected
                    ? "border-accent bg-accent text-accent-foreground shadow-md"
                    : "border-border bg-background/95 text-foreground shadow-2xs hover:-translate-y-0.5 hover:border-accent/50"
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      isSelected
                        ? "bg-accent-foreground text-accent"
                        : "bg-accent-soft text-accent"
                    }`}
                  >
                    L{node.step}
                  </span>
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      isSelected ? "text-accent-foreground/90" : "text-muted"
                    }`}
                  >
                    {tierCounts?.[node.id] !== undefined
                      ? `${tierCounts[node.id]} Qs`
                      : "—"}
                  </span>
                </div>

                <p className="mt-2.5 text-sm font-bold tracking-tight">
                  {node.label}
                </p>
                <p
                  className={`text-[11px] ${
                    isSelected ? "text-accent-foreground/80" : "text-muted"
                  }`}
                >
                  {node.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
