"use client";

interface RatingPoint {
  date: string;
  rating: number;
  delta: number;
}

export function ProfileRatingChart({ points }: { points: RatingPoint[] }) {
  if (points.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-surface-muted p-6 text-center text-xs text-muted">
        No rating progression recorded yet. Participate in rated contests or earn rating updates to see your graph.
      </div>
    );
  }

  const width = 560;
  const height = 160;
  const padX = 24;
  const padY = 20;

  const ratings = points.map((p) => p.rating);
  const minR = Math.min(...ratings) - 40;
  const maxR = Math.max(...ratings) + 40;
  const span = Math.max(1, maxR - minR);

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((p.rating - minR) / span) * (height - padY * 2);
    return { x, y, ...p };
  });

  const pathD = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  return (
    <div className="rounded-lg border border-border bg-surface-muted p-4">
      <div className="mb-2 flex items-center justify-between text-xs text-muted">
        <span>Rating Progression ({points.length} events)</span>
        <span>
          Range: {Math.min(...ratings)} – {Math.max(...ratings)}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-40 w-full overflow-visible"
        role="img"
        aria-label="Contest rating progression chart"
      >
        <path
          d={pathD}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((c, i) => (
          <circle
            key={`${c.date}-${i}`}
            cx={c.x}
            cy={c.y}
            r="3.5"
            fill="var(--surface-solid)"
            stroke="var(--accent)"
            strokeWidth="2"
          >
            <title>
              {new Date(c.date).toLocaleDateString()}: {c.rating} (
              {c.delta >= 0 ? `+${c.delta}` : c.delta})
            </title>
          </circle>
        ))}
      </svg>
    </div>
  );
}
