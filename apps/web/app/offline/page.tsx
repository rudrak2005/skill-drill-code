import Link from "next/link";

export default function OfflinePage() {
  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-2xl flex-col items-center justify-center gap-5 px-4 py-10 text-center">
      <div className="w-full rounded-2xl border border-border bg-surface p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">
          Offline Shell
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-foreground">
          You are currently offline
        </h1>
        <p className="mt-2 text-sm text-muted">
          SkillDrillCode&apos;s PWA shell is cached locally. Reconnect to sync submissions, daily challenges, and live notifications.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/mobile"
            className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition hover:opacity-90"
          >
            Open Mobile &amp; PWA Hub
          </Link>
          <Link
            href="/"
            className="rounded-lg border border-border bg-surface-muted px-4 py-2 text-sm font-medium text-foreground transition hover:bg-surface"
          >
            Retry Home
          </Link>
        </div>
      </div>
    </div>
  );
}
