import Link from "next/link";

export default function SupportPage() {
 return (
 <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
 <Link href="/" className="text-xs font-semibold text-accent hover:underline">
 â† Back to SkillDrillCode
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

 <div className="mt-6 rounded-xl border border-border bg-surface-muted p-5">
 <h2 className="text-base font-semibold text-foreground">
 Privacy Rights &amp; Grievance Redressal (DPDP)
 </h2>
 <p className="mt-1.5 text-sm leading-6 text-muted">
 To request data access, correction, erasure, consent withdrawal, or to raise a privacy
 grievance, use your{" "}
 <Link href="/settings" className="font-medium text-accent hover:underline">
 Account Settings
 </Link>{" "}
 or contact our Grievance Officer:
 </p>
 <ul className="mt-3 space-y-1 text-xs text-muted">
 <li>
 <strong className="text-foreground">Privacy &amp; Data Requests:</strong>{" "}
 <a href="mailto:privacy@skilldrillcode.com" className="text-accent hover:underline">
 privacy@skilldrillcode.com
 </a>
 </li>
 <li>
 <strong className="text-foreground">Grievance Officer:</strong>{" "}
 <a href="mailto:grievance@skilldrillcode.com" className="text-accent hover:underline">
 grievance@skilldrillcode.com
 </a>
 </li>
 <li>
 <strong className="text-foreground">Policy Details:</strong>{" "}
 <Link href="/privacy" className="text-accent hover:underline">
 Read Privacy &amp; Retention Policy
 </Link>
 </li>
 </ul>
 </div>
 </div>
 </div>
 );
}
