"use client";

import { useEffect, useId, useState } from "react";

interface MermaidDiagramProps {
  chart: string;
}

/**
 * Renders a Mermaid diagram definition as an inline SVG in the browser,
 * falling back to a readable monospace block if rendering is unavailable.
 */
export function MermaidDiagram({ chart }: MermaidDiagramProps) {
  const rawId = useId();
  const renderId = `mermaid-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function renderChart() {
      try {
        const mermaidModule = await import("mermaid");
        const mermaid = mermaidModule.default;
        const isDark =
          typeof document !== "undefined" &&
          (document.documentElement.classList.contains("dark") ||
            window.matchMedia?.("(prefers-color-scheme: dark)").matches);

        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: isDark ? "dark" : "default",
          flowchart: {
            useMaxWidth: true,
            htmlLabels: true,
            curve: "basis",
          },
        });

        const result = await mermaid.render(renderId, chart.trim());
        if (!cancelled) {
          setSvg(result.svg);
          setFailed(false);
        }
      } catch {
        if (!cancelled) {
          setSvg(null);
          setFailed(true);
        }
      }
    }

    void renderChart();

    return () => {
      cancelled = true;
    };
  }, [chart, renderId]);

  return (
    <div className="overflow-hidden rounded-xl border border-accent/25 bg-surface-muted/70">
      <div className="flex items-center justify-between border-b border-border/70 bg-surface-muted px-3.5 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-accent">
          Visual Diagram
        </span>
      </div>
      {svg ? (
        <div
          className="flex justify-center overflow-x-auto bg-background/60 p-4 [&_svg]:h-auto [&_svg]:max-w-full"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <pre
          aria-label={failed ? "Diagram source" : "Loading diagram"}
          className="overflow-x-auto p-4 font-mono text-xs leading-6 text-foreground sm:text-[13px]"
        >
          {chart}
        </pre>
      )}
    </div>
  );
}
