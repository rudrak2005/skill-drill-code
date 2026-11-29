"use client";

import type { WeeklyDayPoint } from "./home-types";

interface WeeklyPerformanceChartProps {
  points: WeeklyDayPoint[];
  solvedThisWeek: number;
  weeklyTarget: number | null;
}

export function WeeklyPerformanceChart({
  points,
  solvedThisWeek,
  weeklyTarget,
}: WeeklyPerformanceChartProps) {
  const maxVal = Math.max(
    1,
    ...points.map((p) => Math.max(p.solvedCount, p.submissionCount)),
  );
  const targetPercent =
    weeklyTarget && weeklyTarget > 0
      ? Math.min(100, Math.round((solvedThisWeek / weeklyTarget) * 100))
      : null;

  return (
    <section
      aria-label="Weekly performance"
      className="rounded-xl border border-border bg-surface p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Weekly Performance
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Problems solved &amp; submissions over the last 7 days
          </p>
        </div>

        <div className="text-right text-xs">
          <span className="font-semibold text-foreground">
            {solvedThisWeek}
            {weeklyTarget ? ` / ${weeklyTarget}` : ""} solved
          </span>
          {targetPercent !== null ? (
            <span className="ml-2 text-accent font-medium">
              ({targetPercent}% of goal)
            </span>
          ) : (
            <span className="ml-2 text-muted">No weekly target set</span>
          )}
        </div>
      </div>

      {targetPercent !== null && (
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
          <div
            className="h-full rounded-full bg-accent transition-all"
            style={{ width: `${targetPercent}%` }}
          />
        </div>
      )}

      <div className="mt-4 grid grid-cols-7 items-end gap-2 pt-2">
        {points.map((pt) => {
          const solvedHeight = Math.round((pt.solvedCount / maxVal) * 68);
          const subHeight = Math.round((pt.submissionCount / maxVal) * 68);
          return (
            <div
              key={pt.dateKey}
              className="flex flex-col items-center gap-1.5"
              title={`${pt.dayLabel}: ${pt.solvedCount} solved, ${pt.submissionCount} submissions`}
            >
              <span className="text-[11px] font-medium text-foreground">
                {pt.solvedCount}
              </span>
              <div className="flex h-[72px] w-full max-w-[32px] items-end justify-center gap-1 rounded-md bg-surface-muted/50 px-1 pb-1">
                <div
                  className="w-2.5 rounded-t bg-accent/35"
                  style={{ height: `${Math.max(4, subHeight)}px` }}
                />
                <div
                  className="w-2.5 rounded-t bg-accent"
                  style={{ height: `${Math.max(pt.solvedCount > 0 ? 6 : 2, solvedHeight)}px` }}
                />
              </div>
              <span className="text-[11px] text-muted">{pt.dayLabel}</span>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-end gap-4 text-[11px] text-muted">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-sm bg-accent" /> Solved
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-sm bg-accent/35" /> Submissions
        </span>
      </div>
    </section>
  );
}
