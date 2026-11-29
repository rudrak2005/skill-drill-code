import Link from "next/link";

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <Link href="/" className="text-xs font-semibold text-accent hover:underline">
        ← Back to SkillDrillCode
      </Link>
      <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-foreground">Privacy Policy</h1>
        <p className="mt-2 text-xs text-muted">Last updated: November 2026</p>
        <div className="mt-5 space-y-4 text-sm leading-7 text-muted">
          <p>
            SkillDrillCode stores only the account, submission, and learning progress
            data required to power your practice history, contest ratings, and AI
            coaching insights.
          </p>
          <p>
            You can manage your profile visibility, password, and data export
            preferences anytime from your Settings page.
          </p>
        </div>
      </div>
    </div>
  );
}
