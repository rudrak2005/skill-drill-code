"use client";

import type { SimulationDiagramSpec } from "../../lib/simulation-arena-api";

export function SimulationDiagram({ spec }: { spec: SimulationDiagramSpec }) {
  return (
    <div className="rounded-2xl border border-border bg-background p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-accent">
          Visual Diagram — {spec.title}
        </h3>
        <span className="rounded-md bg-surface-muted px-2 py-0.5 text-[10px] font-semibold uppercase text-muted">
          {spec.kind}
        </span>
      </div>

      <div className="mt-3 flex justify-center overflow-x-auto rounded-xl border border-border/60 bg-surface-solid p-4">
        {spec.kind === "timeline" && (
          <svg viewBox="0 0 420 90" className="h-24 w-full max-w-md" role="img" aria-label={spec.title}>
            <rect x="10" y="25" width="220" height="36" rx="8" fill="#10b981" fillOpacity="0.2" stroke="#10b981" strokeWidth="2" />
            <text x="120" y="47" textAnchor="middle" fontSize="12" fill="currentColor" fontWeight="bold">Green Phase: 0 .. g-1 (Wait 0)</text>
            <rect x="236" y="25" width="174" height="36" rx="8" fill="#ef4444" fillOpacity="0.2" stroke="#ef4444" strokeWidth="2" />
            <text x="323" y="47" textAnchor="middle" fontSize="12" fill="currentColor" fontWeight="bold">Red: g .. g+r-1</text>
          </svg>
        )}

        {spec.kind === "rail" && (
          <svg viewBox="0 0 420 90" className="h-24 w-full max-w-md" role="img" aria-label={spec.title}>
            <line x1="30" y1="45" x2="390" y2="45" stroke="currentColor" strokeWidth="3" strokeOpacity="0.4" />
            <circle cx="30" cy="45" r="10" fill="var(--accent)" />
            <text x="30" y="75" textAnchor="middle" fontSize="11" fill="currentColor">0 (Bounce)</text>
            <circle cx="170" cy="45" r="8" fill="#f59e0b" />
            <text x="170" y="25" textAnchor="middle" fontSize="11" fill="currentColor">Start s →</text>
            <circle cx="390" cy="45" r="10" fill="var(--accent)" />
            <text x="390" y="75" textAnchor="middle" fontSize="11" fill="currentColor">L (Bounce)</text>
          </svg>
        )}

        {spec.kind === "bars" && (
          <svg viewBox="0 0 320 110" className="h-28 w-full max-w-sm" role="img" aria-label={spec.title}>
            {[0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1].map((h, i) => (
              <g key={i}>
                <rect x={16 + i * 24} y={95 - h * 24} width="20" height={h * 24} fill="#334155" rx="2" />
                {i === 2 && <rect x={16 + i * 24} y={95 - 24} width="20" height={24} fill="#38bdf8" fillOpacity="0.65" />}
                {i === 4 && <rect x={16 + i * 24} y={95 - 48} width="20" height={24} fill="#38bdf8" fillOpacity="0.65" />}
                {i === 5 && <rect x={16 + i * 24} y={95 - 48} width="20" height={48} fill="#38bdf8" fillOpacity="0.65" />}
                {i === 6 && <rect x={16 + i * 24} y={95 - 48} width="20" height={24} fill="#38bdf8" fillOpacity="0.65" />}
                {i === 9 && <rect x={16 + i * 24} y={95 - 48} width="20" height={24} fill="#38bdf8" fillOpacity="0.65" />}
              </g>
            ))}
          </svg>
        )}

        {spec.kind === "grid" && (
          <svg viewBox="0 0 180 140" className="h-32 w-44" role="img" aria-label={spec.title}>
            {[0, 1, 2].map((r) =>
              [0, 1, 2].map((c) => (
                <rect
                  key={`${r}-${c}`}
                  x={24 + c * 42}
                  y={12 + r * 38}
                  width="36"
                  height="32"
                  rx="4"
                  fill={r === 1 && c === 1 ? "var(--accent)" : "transparent"}
                  fillOpacity="0.2"
                  stroke="currentColor"
                  strokeOpacity="0.35"
                />
              )),
            )}
            <path d="M 42 28 L 126 28 L 126 104 L 42 104 L 42 66 L 84 66" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeDasharray="4 3" />
          </svg>
        )}

        {spec.kind === "ring" && (
          <svg viewBox="0 0 220 140" className="h-32 w-52" role="img" aria-label={spec.title}>
            <circle cx="110" cy="70" r="46" fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2" strokeDasharray="5 4" />
            {[0, 1, 2, 3, 4].map((i) => {
              const angle = (i * 2 * Math.PI) / 5 - Math.PI / 2;
              const x = 110 + 46 * Math.cos(angle);
              const y = 70 + 46 * Math.sin(angle);
              return (
                <g key={i}>
                  <circle cx={x} cy={y} r="12" fill={i === 3 ? "#10b981" : "var(--accent)"} />
                  <text x={x} y={y + 4} textAnchor="middle" fontSize="10" fill="#ffffff" fontWeight="bold">
                    H{i}
                  </text>
                </g>
              );
            })}
          </svg>
        )}

        {(spec.kind === "tree" || spec.kind === "flow") && (
          <svg viewBox="0 0 360 110" className="h-28 w-full max-w-sm" role="img" aria-label={spec.title}>
            <rect x="115" y="10" width="130" height="28" rx="6" fill="var(--accent-soft)" stroke="var(--accent)" />
            <text x="180" y="28" textAnchor="middle" fontSize="11" fill="currentColor" fontWeight="bold">State / Index Input</text>
            <line x1="150" y1="38" x2="80" y2="68" stroke="currentColor" strokeOpacity="0.5" />
            <line x1="210" y1="38" x2="280" y2="68" stroke="currentColor" strokeOpacity="0.5" />
            <rect x="20" y="68" width="125" height="28" rx="6" fill="#10b981" fillOpacity="0.18" stroke="#10b981" />
            <text x="82" y="86" textAnchor="middle" fontSize="10" fill="currentColor">Cycle / Parity Check</text>
            <rect x="215" y="68" width="125" height="28" rx="6" fill="#f59e0b" fillOpacity="0.18" stroke="#f59e0b" />
            <text x="277" y="86" textAnchor="middle" fontSize="10" fill="currentColor">Exact O(log) / O(1)</text>
          </svg>
        )}
      </div>

      <p className="mt-2.5 text-xs text-muted">{spec.caption}</p>
    </div>
  );
}
