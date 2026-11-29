export default function Loading() {
  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-7xl items-center justify-center px-6">
      <div
        className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-5 text-sm text-[var(--muted)]"
        role="status"
        aria-live="polite"
      >
        Loading SkillDrillCode…
      </div>
    </div>
  );
}
