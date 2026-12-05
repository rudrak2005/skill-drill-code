import type { Metadata } from "next";
import Link from "next/link";
import { CookiePreferencesButton } from "../../components/privacy/cookie-preferences-button";

export const metadata: Metadata = {
 title: "Privacy Policy",
 description:
 "How SkillDrillCode collects, uses, stores, and protects account, submission, cookie, and analytics data.",
 alternates: {
 canonical: "/privacy",
 },
};

export default function PrivacyPage() {
 return (
 <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
 <Link href="/" className="text-xs font-semibold text-accent hover:underline">
 â† Back to SkillDrillCode
 </Link>
 <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
 <h1 className="text-2xl font-bold text-foreground">Privacy Policy</h1>
 <p className="mt-2 text-xs text-muted">Last updated: December 2026</p>

 <div className="mt-6 space-y-5 text-sm leading-7 text-muted">
 <section className="space-y-1.5">
 <h2 className="text-base font-semibold text-foreground">1. Information We Collect</h2>
 <p>
 When you register or use SkillDrillCode, we collect your account details (email,
 username, display name, and hashed password), coding submissions, SQL/DBMS/OOP/System
 Design practice progress, contest participation records, and optional AI coaching prompts.
 </p>
 </section>

 <section className="space-y-1.5">
 <h2 className="text-base font-semibold text-foreground">2. How We Use Your Data</h2>
 <p>
 We use your data strictly to authenticate sessions, evaluate code in isolated judge
 environments, track solved challenges and contest ratings, deliver requested AI hints
 or reviews, and maintain platform security and anti-abuse rate limits.
 </p>
 </section>

 <section className="space-y-2">
 <h2 className="text-base font-semibold text-foreground">3. Cookies &amp; Analytics</h2>
 <p>
 SkillDrillCode uses strictly necessary cookies (`HttpOnly`, `SameSite`) to keep you
 signed in and protect forms against CSRF. Optional Google Analytics (GA4) scripts do
 not load unless you explicitly grant analytics consent in the cookie banner.
 </p>
 <div>
 <CookiePreferencesButton />
 </div>
 </section>

 <section className="space-y-1.5">
 <h2 className="text-base font-semibold text-foreground">4. Third-Party Services &amp; Cross-Border Processing</h2>
 <p>
 Account and practice records are stored in PostgreSQL (hosted on managed cloud
 infrastructure, which may be located outside India) alongside Redis/Valkey for queues
 and rate-limiting. Code execution is delegated to isolated judge workers, transactional
 emails are sent via Resend/SMTP, and AI coaching prompts are processed by the
 configured AI provider solely to generate requested responses. We do not sell your
 personal data.
 </p>
 </section>

 <section className="space-y-1.5">
 <h2 className="text-base font-semibold text-foreground">5. Retention &amp; Erasure</h2>
 <p>
 We retain your account and learning records while your account remains active. Expired
 or revoked session tokens, email verification tokens, and password-reset tokens are
 automatically purged within 30 days of expiry. When you delete your account via{" "}
 <Link href="/settings" className="font-medium text-accent hover:underline">
 Settings
 </Link>
 , personal account records are erased unless retention is required by law.
 </p>
 </section>

 <section className="space-y-1.5">
 <h2 className="text-base font-semibold text-foreground">6. Your DPDP Rights &amp; Grievance Contact</h2>
 <p>
 Under applicable data protection law (including India&apos;s DPDP Act &amp; Rules),
 you have the right to access, correct, update, or erase your personal data, withdraw
 optional consent, and raise grievances. You can manage your account directly in{" "}
 <Link href="/settings" className="font-medium text-accent hover:underline">
 Settings
 </Link>{" "}
 or contact our Privacy &amp; Grievance Officer via the{" "}
 <Link href="/support" className="font-medium text-accent hover:underline">
 Support &amp; Grievance Center
 </Link>{" "}
 or at{" "}
 <a
 href="mailto:privacy@skilldrillcode.com"
 className="font-medium text-accent hover:underline"
 >
 privacy@skilldrillcode.com
 </a>
 .
 </p>
 </section>
 </div>
 </div>
 </div>
 );
}
