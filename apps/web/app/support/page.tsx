import Link from "next/link";

export default function SupportPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <Link href="/" className="text-xs font-semibold text-accent hover:underline">
        ← Back to SkillDrillCode
      </Link>
      <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-foreground">Support &amp; Help Center</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Need help with submissions, contest rankings, or account access on SkillDrillCode?
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Link
            href="/community"
            className="rounded-xl border border-border bg-surface-muted p-4 transition hover:border-accent/40"
          >
            <h2 className="text-sm font-semibold text-foreground">Community Discussions</h2>
            <p className="mt-1 text-xs text-muted">
              Ask questions, share problem approaches, and report edge cases.
            </p>
          </Link>
          <Link
            href="/accessibility"
            className="rounded-xl border border-border bg-surface-muted p-4 transition hover:border-accent/40"
          >
            <h2 className="text-sm font-semibold text-foreground">Accessibility &amp; Docs</h2>
            <p className="mt-1 text-xs text-muted">
              Keyboard navigation, theme contrast, and workspace shortcuts.
            </p>
          </Link>
        </div>
      </div>
    </div>
  );
}
