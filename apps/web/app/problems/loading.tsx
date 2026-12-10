export default function ProblemsLoading() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <div className="h-8 w-56 animate-pulse rounded-lg bg-surface-muted" />
      <div className="h-36 animate-pulse rounded-[12px] border border-border bg-surface-solid" />
      <div className="h-14 animate-pulse rounded-[12px] border border-border bg-surface-solid" />
      <div className="h-72 animate-pulse rounded-[12px] border border-border bg-surface-solid" />
    </div>
  );
}
