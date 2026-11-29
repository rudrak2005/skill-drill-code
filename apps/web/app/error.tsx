"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-2xl items-center justify-center px-6">
      <section className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--danger)]">
          Application error
        </p>
        <h1 className="mt-3 text-2xl font-semibold text-[var(--foreground)]">
          SkillDrillCode hit an unexpected state.
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
          The error boundary is active. Retrying the current route is safe.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-xl bg-[var(--foreground)] px-5 py-3 text-sm font-semibold text-[var(--background)] transition hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--foreground)] focus:ring-offset-2 focus:ring-offset-[var(--surface)]"
        >
          Try again
        </button>
      </section>
    </div>
  );
}
