import Link from "next/link";

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <Link href="/" className="text-xs font-semibold text-accent hover:underline">
        ← Back to SkillDrillCode
      </Link>
      <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-foreground">Terms of Service</h1>
        <p className="mt-2 text-xs text-muted">Last updated: November 2026</p>
        <div className="mt-5 space-y-4 text-sm leading-7 text-muted">
          <p>
            By using SkillDrillCode, you agree to participate fairly in coding
            challenges, rated contests, SQL/DBMS labs, and community discussions.
          </p>
          <p>
            Automated abuse, plagiarism during rated contests, or attempts to
            bypass judge sandboxing are strictly prohibited.
          </p>
        </div>
      </div>
    </div>
  );
}
