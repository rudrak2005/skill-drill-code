import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[65vh] w-full max-w-2xl items-center justify-center px-6 py-12">
      <section className="w-full rounded-3xl border border-border bg-surface p-8 text-center shadow-sm sm:p-10">
        <p className="inline-flex rounded-full bg-accent-soft px-3 py-1 font-mono text-xs font-bold uppercase tracking-widest text-accent">
          404 · Page Not Found
        </p>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          We couldn&apos;t find that route
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">
          The page you requested may have moved, been renamed, or doesn&apos;t exist. Jump back
          into your practice workspace below.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            href="/"
            className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Return Home
          </Link>
          <Link
            href="/problems"
            className="rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground transition hover:border-accent/50 hover:text-accent"
          >
            Problem Library
          </Link>
          <Link
            href="/sql-workspace"
            className="rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground transition hover:border-accent/50 hover:text-accent"
          >
            SQL Workspace
          </Link>
          <Link
            href="/system-design"
            className="rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground transition hover:border-accent/50 hover:text-accent"
          >
            System Design
          </Link>
          <Link
            href="/support"
            className="rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-medium text-muted transition hover:text-foreground"
          >
            Support
          </Link>
        </div>
      </section>
    </div>
  );
}
