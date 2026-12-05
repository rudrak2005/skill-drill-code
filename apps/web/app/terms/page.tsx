import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Acceptable use, account responsibilities, intellectual property, and contest rules for SkillDrillCode.",
  alternates: {
    canonical: "/terms",
  },
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <Link href="/" className="text-xs font-semibold text-accent hover:underline">
        ← Back to SkillDrillCode
      </Link>
      <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-foreground">Terms &amp; Conditions</h1>
        <p className="mt-2 text-xs text-muted">Last updated: December 2026</p>

        <div className="mt-6 space-y-5 text-sm leading-7 text-muted">
          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-foreground">1. Account &amp; Responsibilities</h2>
            <p>
              You are responsible for maintaining the confidentiality of your SkillDrillCode account
              credentials and for all activity performed under your account. Provide accurate
              registration details and notify us promptly if you suspect unauthorized access.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-foreground">2. Acceptable Use &amp; Fair Play</h2>
            <p>
              By using SkillDrillCode, you agree to participate fairly in coding challenges, rated
              contests, SQL/DBMS/OOP/System Design labs, and community forums. Automated scraping,
              denial-of-service attempts, plagiarism during rated contests, or attempts to bypass
              execution sandboxing are strictly prohibited.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-foreground">3. Intellectual Property</h2>
            <p>
              You retain ownership of the original code and solutions you write on SkillDrillCode.
              Platform branding, UI, problem statements, and curated curriculum materials remain the
              property of SkillDrillCode.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-foreground">4. Service Availability &amp; Termination</h2>
            <p>
              We strive to keep SkillDrillCode reliable and secure, but features may evolve or
              undergo maintenance. We reserve the right to suspend or terminate accounts that
              violate these terms or compromise platform security.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
