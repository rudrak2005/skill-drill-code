import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-2xl items-center justify-center px-6">
      <section className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--muted-foreground)]">
          404
        </p>
        <h1 className="mt-3 text-2xl font-semibold text-[var(--foreground)]">
          Route not found
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
          This route has not been introduced into the product yet.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex rounded-xl border border-[var(--border)] px-5 py-3 text-sm font-semibold text-[var(--foreground)] transition hover:bg-[var(--surface-elevated)] focus:outline-none focus:ring-2 focus:ring-[var(--border-strong)] focus:ring-offset-2 focus:ring-offset-[var(--surface)]"
        >
          Return home
        </Link>
      </section>
    </div>
  );
}
