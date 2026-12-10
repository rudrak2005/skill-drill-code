export default function HomeDashboardLoading() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <div className="h-28 animate-pulse rounded-[12px] border border-border bg-surface-solid" />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="h-28 animate-pulse rounded-[12px] border border-border bg-surface-solid" />
        <div className="h-28 animate-pulse rounded-[12px] border border-border bg-surface-solid" />
        <div className="h-28 animate-pulse rounded-[12px] border border-border bg-surface-solid" />
      </div>
      <div className="h-64 animate-pulse rounded-[12px] border border-border bg-surface-solid" />
    </div>
  );
}
