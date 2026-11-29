"use client";

import { useState } from "react";
import type { HeatmapDay } from "./home-types";

interface CodingHeatmapProps {
  days: HeatmapDay[];
  activeDays: number;
  currentStreak: number;
  solvedThisWeek: number;
}

function getIntensityClass(count: number): string {
  if (count === 0) return "bg-surface-muted border-border/60";
  if (count === 1) return "bg-accent/30 border-accent/40";
  if (count <= 3) return "bg-accent/60 border-accent/70";
  return "bg-accent border-accent";
}

export function CodingHeatmap({
  days,
  activeDays,
  currentStreak,
  solvedThisWeek,
}: CodingHeatmapProps) {
  const [hoveredDay, setHoveredDay] = useState<HeatmapDay | null>(null);

  return (
    <section
      aria-label="90-day coding activity heatmap"
      className="rounded-xl border border-border bg-surface p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Coding Activity (Last 90 Days)
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            {hoveredDay
              ? `${hoveredDay.label}: ${hoveredDay.count} submission${hoveredDay.count === 1 ? "" : "s"} (${hoveredDay.acceptedCount} solved)`
              : "Hover a cell to inspect daily submissions"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div>
            <span className="text-muted">Active days: </span>
            <span className="font-semibold text-foreground">{activeDays}</span>
          </div>
          <div>
            <span className="text-muted">Streak: </span>
            <span className="font-semibold text-foreground">
              {currentStreak}d
            </span>
          </div>
          <div>
            <span className="text-muted">This week: </span>
            <span className="font-semibold text-success">
              {solvedThisWeek} solved
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto pb-1">
        <div
          className="grid grid-flow-col grid-rows-7 gap-1.5"
          style={{ width: "max-content", minWidth: "100%" }}
        >
          {days.map((day) => (
            <button
              key={day.dateKey}
              type="button"
              onMouseEnter={() => setHoveredDay(day)}
              onFocus={() => setHoveredDay(day)}
              onMouseLeave={() => setHoveredDay(null)}
              aria-label={`${day.label}: ${day.count} submissions`}
              className={`size-3.5 rounded-[3px] border transition hover:scale-110 focus:outline-none focus:ring-1 focus:ring-accent ${getIntensityClass(
                day.count,
              )}`}
            />
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-muted">
        <span>Less</span>
        <span className="size-2.5 rounded-[2px] border border-border/60 bg-surface-muted" />
        <span className="size-2.5 rounded-[2px] border border-accent/40 bg-accent/30" />
        <span className="size-2.5 rounded-[2px] border border-accent/70 bg-accent/60" />
        <span className="size-2.5 rounded-[2px] border border-accent bg-accent" />
        <span>More</span>
      </div>
    </section>
  );
}
