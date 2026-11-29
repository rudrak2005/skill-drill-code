"use client";

import { useState } from "react";
import type { HeatmapDay365 } from "./profile-types";

interface ProfileHeatmap365Props {
  days: HeatmapDay365[];
  totalSubmissions365: number;
  totalSolved365: number;
  activeDays365: number;
  currentStreak: number;
  maxStreak: number;
}

function cellTone(count: number): string {
  if (count === 0) return "bg-surface-muted border-border/60";
  if (count === 1) return "bg-accent/30 border-accent/40";
  if (count <= 3) return "bg-accent/55 border-accent/70";
  if (count <= 6) return "bg-accent/80 border-accent/90";
  return "bg-accent border-accent";
}

export function ProfileHeatmap365({
  days,
  totalSubmissions365,
  totalSolved365,
  activeDays365,
  currentStreak,
  maxStreak,
}: ProfileHeatmap365Props) {
  const [selected, setSelected] = useState<HeatmapDay365 | null>(null);

  return (
    <section
      aria-label="365-day coding activity calendar"
      className="rounded-xl border border-border bg-surface p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Coding Activity Calendar (Last 365 Days)
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            {selected
              ? `${selected.dateKey}: ${selected.submissions} submission${selected.submissions === 1 ? "" : "s"}, ${selected.solved} solved`
              : `${totalSubmissions365} submissions • ${totalSolved365} solved in the past year`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span>
            <span className="text-muted">Active days: </span>
            <strong className="text-foreground">{activeDays365}</strong>
          </span>
          <span>
            <span className="text-muted">Current streak: </span>
            <strong className="text-foreground">{currentStreak}d</strong>
          </span>
          <span>
            <span className="text-muted">Max streak: </span>
            <strong className="text-foreground">{maxStreak}d</strong>
          </span>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto pb-1">
        <div
          className="grid grid-flow-col grid-rows-7 gap-1"
          style={{ width: "max-content", minWidth: "100%" }}
        >
          {days.map((d) => (
            <button
              key={d.dateKey}
              type="button"
              onMouseEnter={() => setSelected(d)}
              onFocus={() => setSelected(d)}
              onClick={() => setSelected(d)}
              aria-label={`${d.dateKey}: ${d.submissions} submissions, ${d.solved} solved`}
              className={`size-2.5 rounded-[2px] border transition hover:scale-125 focus:outline-none focus:ring-1 focus:ring-accent ${cellTone(
                d.submissions,
              )}`}
            />
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-muted">
        <span>Less</span>
        <span className="size-2.5 rounded-[2px] border border-border/60 bg-surface-muted" />
        <span className="size-2.5 rounded-[2px] border border-accent/40 bg-accent/30" />
        <span className="size-2.5 rounded-[2px] border border-accent/70 bg-accent/55" />
        <span className="size-2.5 rounded-[2px] border border-accent/90 bg-accent/80" />
        <span className="size-2.5 rounded-[2px] border border-accent bg-accent" />
        <span>More</span>
      </div>
    </section>
  );
}
