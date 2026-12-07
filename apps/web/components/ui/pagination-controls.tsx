"use client";

type PaginationControlsProps = {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  loading?: boolean;
  onPageChange: (nextPage: number) => void;
};

function buildPageNumbers(current: number, total: number): Array<number | "..."> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | "..."> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) pages.push("...");
  for (let i = left; i <= right; i++) pages.push(i);
  if (right < total - 1) pages.push("...");
  pages.push(total);
  return pages;
}

export function PaginationControls({
  page,
  totalPages,
  totalItems,
  pageSize,
  loading = false,
  onPageChange,
}: PaginationControlsProps) {
  if (totalPages <= 1 && totalItems <= pageSize) {
    return null;
  }

  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);
  const numbers = buildPageNumbers(page, totalPages);

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface-solid px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="text-muted">
        Showing <span className="font-semibold text-foreground">{start}</span>–
        <span className="font-semibold text-foreground">{end}</span> of{" "}
        <span className="font-semibold text-foreground">{totalItems}</span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1 || loading}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 font-semibold text-foreground transition hover:border-accent disabled:opacity-40"
        >
          ← Previous
        </button>

        <div className="flex flex-wrap items-center gap-1">
          {numbers.map((item, idx) =>
            item === "..." ? (
              <span key={`ellipsis-${idx}`} className="px-1.5 text-muted">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                disabled={loading}
                aria-current={item === page ? "page" : undefined}
                onClick={() => onPageChange(item)}
                className={`min-w-8 rounded-lg px-2.5 py-1.5 font-semibold transition ${
                  item === page
                    ? "bg-accent text-accent-foreground shadow-sm"
                    : "border border-border bg-background text-foreground hover:border-accent"
                }`}
              >
                {item}
              </button>
            ),
          )}
        </div>

        <button
          type="button"
          disabled={page >= totalPages || loading}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          className="rounded-lg bg-accent px-3.5 py-1.5 font-semibold text-accent-foreground transition hover:opacity-90 disabled:opacity-40"
        >
          Next →
        </button>
      </div>
    </nav>
  );
}
