"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { getCurrentUser, signOut, type AuthUser } from "../../lib/auth-api";

const PRIVILEGED_ROLES = new Set([
  "MODERATOR",
  "PROBLEM_SETTER",
  "REVIEWER",
  "ADMIN",
  "SUPER_ADMIN",
]);

const ADMIN_NAV = [
  { label: "Overview", href: "/admin" },
  { label: "Users", href: "/admin/users" },
  { label: "Roles", href: "/admin/roles" },
  { label: "Permissions", href: "/admin/permissions" },
  { label: "Problems", href: "/admin/problems" },
  { label: "Engineering Lab", href: "/admin/engineering" },
  { label: "Company Bank", href: "/admin/company-bank" },
  { label: "Submissions", href: "/admin/submissions" },
  { label: "Contests", href: "/admin/contests" },
  { label: "Community", href: "/admin/community" },
  { label: "Reports", href: "/admin/reports" },
  { label: "Reviews", href: "/admin/reviews" },
  { label: "Test Suites", href: "/admin/test-suites" },
  { label: "AI Monitoring", href: "/admin/ai-monitoring" },
  { label: "Announcements", href: "/admin/announcements" },
  { label: "Analytics", href: "/admin/analytics" },
  { label: "Security", href: "/admin/security" },
  { label: "Audit Logs", href: "/admin/audit-logs" },
  { label: "Settings", href: "/admin/settings" },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [adminUser, setAdminUser] = useState<AuthUser | null>(null);

  const isAdminLogin = pathname === "/admin/login";

  useEffect(() => {
    if (isAdminLogin) {
      setChecking(false);
      return;
    }

    let cancelled = false;
    setChecking(true);
    getCurrentUser()
      .then((user) => {
        if (cancelled) return;
        const hasPriv = Boolean(
          user?.roles?.some((r) => PRIVILEGED_ROLES.has(r)),
        );
        if (!user || !hasPriv) {
          router.replace("/admin/login");
          return;
        }
        setAdminUser(user);
        setChecking(false);
      })
      .catch(() => {
        if (!cancelled) router.replace("/admin/login");
      });

    return () => {
      cancelled = true;
    };
  }, [isAdminLogin, pathname, router]);

  if (isAdminLogin) {
    return (
      <div className="min-h-screen bg-background px-4 py-12 text-foreground">
        <main className="mx-auto w-full max-w-md">{children}</main>
      </div>
    );
  }

  if (checking || !adminUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted">
        Verifying administrative clearance...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-surface-solid px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-accent px-2.5 py-1 text-xs font-bold text-accent-foreground">
            ADMIN
          </span>
          <span className="text-sm font-semibold text-foreground">
            SkillDrillCode Control Center
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="hidden text-muted sm:inline">
            {adminUser.displayName} ({adminUser.roles.join(", ")})
          </span>
          <button
            type="button"
            onClick={() => {
              void signOut().then(() => router.replace("/admin/login"));
            }}
            className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 font-medium text-foreground hover:border-danger"
          >
            Admin Sign Out
          </button>
        </div>
      </header>

      <div className="flex min-h-[calc(100vh-3.5rem)] md:pl-56">
        <aside className="hidden fixed top-14 bottom-0 left-0 z-20 w-56 overflow-y-auto border-r border-border bg-surface-solid p-3 md:block">
          <nav aria-label="Admin navigation" className="space-y-1">
            {ADMIN_NAV.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`block rounded-lg px-3 py-2 text-xs font-medium transition ${
                    active
                      ? "bg-accent text-accent-foreground"
                      : "text-muted hover:bg-surface-muted hover:text-foreground"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 p-4 sm:p-6">
          <div className="mb-4 flex gap-1.5 overflow-x-auto pb-2 md:hidden">
            {ADMIN_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium ${
                  pathname === item.href
                    ? "bg-accent text-accent-foreground"
                    : "border border-border bg-surface text-muted"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
