
"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

import {
  getCurrentUser,
  signOut,
  type AuthUser,
} from "../../lib/auth-api";
import { Button } from "../ui/button";
import { Input } from "../ui/primitives";
import { Icon, type IconName } from "../ui/icons";
import { BrandLogo } from "../ui/brand-logo";
import { DropdownMenu } from "../ui/dropdown-menu";
import { Tooltip } from "../ui/tooltip";
import { useToast } from "../ui/toast";
import { AssistantWidget } from "../ai/assistant-widget";
import { AdminShell } from "../admin/admin-shell";
import { CookiePreferencesButton } from "../privacy/cookie-preferences-button";

type NavItem = {
  label: string;
  icon: IconName;
  href?: string;
};

const AUTH_ROUTES = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/onboarding",
];

const mainItems: NavItem[] = [
  { label: "Home", icon: "home", href: "/home" },
  { label: "Engineering Lab", icon: "layers", href: "/engineering-lab" },
  { label: "Simulation Arena", icon: "trophy", href: "/simulation-arena" },
  { label: "Company Bank", icon: "briefcase", href: "/company-bank" },
  { label: "Problems", icon: "code", href: "/problems" },
  { label: "Contests", icon: "trophy", href: "/contests" },
  { label: "Skill Graph", icon: "network", href: "/skill-graph" },
  { label: "Recommendations", icon: "sparkles", href: "/recommendations" },
  { label: "Roadmap", icon: "briefcase", href: "/roadmap" },
  { label: "SQL Workspace", icon: "database", href: "/sql-workspace" },
  { label: "DBMS Lab", icon: "layers", href: "/dbms" },
  { label: "Assessments", icon: "book-open", href: "/assessments" },
  { label: "Skill Passport", icon: "trophy", href: "/passport" },
  { label: "System Design", icon: "network", href: "/system-design" },
  { label: "Interview", icon: "users", href: "/interview" },
  { label: "DSA Projects", icon: "code", href: "/projects" },
  { label: "Visualizer", icon: "chart", href: "/visualization" },
  { label: "Workspace IDE", icon: "code", href: "/workspace" },
  { label: "Collaborate", icon: "users", href: "/collaboration" },
  { label: "Study Groups", icon: "users", href: "/study-groups" },
  { label: "Forums", icon: "book-open", href: "/forums" },
  { label: "Social", icon: "users", href: "/social" },
  { label: "Gamification", icon: "trophy", href: "/gamification" },
  { label: "Jobs", icon: "briefcase", href: "/jobs" },
  { label: "Recruiter", icon: "users", href: "/recruiter" },
  { label: "Plans & Billing", icon: "briefcase", href: "/billing" },
  { label: "Integrity & Anti-Cheat", icon: "layers", href: "/integrity" },
  { label: "Proctoring", icon: "layers", href: "/proctoring" },
  { label: "Notifications", icon: "sparkles", href: "/notifications" },
  { label: "Accessibility", icon: "book-open", href: "/accessibility" },
  { label: "Mobile & PWA", icon: "sparkles", href: "/mobile" },
  { label: "Hardening", icon: "layers", href: "/hardening" },
  { label: "Release v1.0", icon: "sparkles", href: "/release" },
  { label: "Progress", icon: "chart", href: "/progress" },
];

const secondaryItems: NavItem[] = [
  { label: "Community", icon: "users", href: "/community" },
  { label: "Bookmarks", icon: "bookmark", href: "/bookmarks" },
  { label: "Settings", icon: "settings", href: "/settings" },
];

function Brand() {
  return (
    <Link
      href="/"
      aria-label="SkillDrillCode home"
      className="flex shrink-0 items-center"
    >
      <BrandLogo size={34} subtitle="Drill · Code · Grow" />
    </Link>
  );
}

function NavigationItems({
  items,
  active,
  onNavigate,
}: {
  items: NavItem[];
  active: string;
  onNavigate?: () => void;
}) {
  const { notify } = useToast();

  return (
    <div className="grid gap-1">
      {items.map((item) => {
        const isActive = item.label === active;

        const inner = (
          <>
            <Icon name={item.icon} size={18} />
            <span className="min-w-0 flex-1 truncate">
              {item.label}
            </span>

            {!item.href && (
              <span className="rounded-md border border-border px-1.5 py-0.5 text-[9px] font-medium text-muted">
                Later
              </span>
            )}
          </>
        );

        if (item.href) {
          return (
            <Link
              key={item.label}
              href={item.href}
              onClick={onNavigate}
              aria-current={isActive ? "page" : undefined}
              className={[
                "flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm transition-colors",
                isActive
                  ? "bg-accent-soft font-semibold text-accent"
                  : "text-muted hover:bg-surface-muted hover:text-foreground",
              ].join(" ")}
            >
              {inner}
            </Link>
          );
        }

        return (
          <button
            key={item.label}
            type="button"
            onClick={() => {
              onNavigate?.();
              notify(`${item.label} is planned for a later milestone.`, {
                description:
                  "The navigation will become active when the feature is implemented.",
                variant: "info",
              });
            }}
            title={`${item.label} is not implemented yet`}
            className="flex min-h-10 items-center gap-3 rounded-xl px-3 text-left text-sm text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
          >
            {inner}
          </button>
        );
      })}
    </div>
  );
}

function Sidebar({
  mobile = false,
  active,
  onNavigate,
}: {
  mobile?: boolean;
  active: string;
  onNavigate?: () => void;
}) {
  return (
    <aside
      aria-label="Main navigation"
      className={
        mobile
          ? "flex h-full w-[min(84vw,300px)] flex-col overflow-y-auto border-r border-border bg-surface-solid p-4"
          : "hidden fixed top-[76px] bottom-0 left-0 z-20 w-[244px] overflow-y-auto border-r border-border/80 bg-surface/90 px-4 py-5 backdrop-blur-md lg:flex lg:flex-col"
      }
    >
      {mobile && (
        <div className="mb-6">
          <Brand />
        </div>
      )}

      <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
        Workspace
      </p>

      <NavigationItems
        items={mainItems}
        active={active}
        onNavigate={onNavigate}
      />

      <div className="my-5 border-t border-border" />

      <NavigationItems
        items={secondaryItems}
        active=""
        onNavigate={onNavigate}
      />

      <div className="mt-auto rounded-2xl border border-border bg-surface-muted/70 p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted">
            Your journey
          </span>
          <Icon name="sparkles" size={16} className="text-accent" />
        </div>

        <p className="mt-2 text-sm font-semibold">
          Think. Code. Grow.
        </p>

        <p className="mt-1 text-xs leading-5 text-muted">
          Build consistency, one problem at a time.
        </p>
      </div>

      <p className="mt-4 px-3 text-[10px] text-muted">
        SkillDrillCode · v0.1.0
      </p>
    </aside>
  );
}

function getActiveNavigation(pathname: string): string {
  if (pathname === "/progress" || pathname.startsWith("/progress/")) {
    return "Progress";
  }

  if (pathname === "/problems" || pathname.startsWith("/problems/")) {
    return "Problems";
  }

  if (pathname === "/") {
    return "Home";
  }

  return "";
}

export function AppShell({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { notify } = useToast();

  const [darkMode, setDarkMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentUser, setCurrentUser] =
    useState<AuthUser | null>(null);

  const isAuthRoute = AUTH_ROUTES.includes(pathname);
  const isLandingRoute = pathname === "/" || pathname === "/landing";
  const activeNavigation = getActiveNavigation(pathname);

  useEffect(() => {
    let cancelled = false;

    if (AUTH_ROUTES.includes(pathname)) {
      // Authentication routes render without the workspace shell.
      // Do not mutate React state synchronously within the effect.
      return () => {
        cancelled = true;
      };
    }

    void getCurrentUser()
      .then((user) => {
        if (!cancelled) {
          setCurrentUser(user);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCurrentUser(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  useEffect(() => {
    let savedTheme = "light";

    try {
      savedTheme = localStorage.getItem("algoarena-theme") ?? "light";
    } catch {
      // Keep the default light theme if storage is unavailable.
    }

    const shouldUseDark = savedTheme === "dark";

    document.documentElement.dataset.theme =
      shouldUseDark ? "dark" : "light";

    const frameId = window.requestAnimationFrame(() => {
      setDarkMode(shouldUseDark);
    });

    return () => window.cancelAnimationFrame(frameId);
  }, []);

  function toggleTheme() {
    const nextDark = !darkMode;

    setDarkMode(nextDark);

    document.documentElement.dataset.theme =
      nextDark ? "dark" : "light";

    try {
      localStorage.setItem(
        "algoarena-theme",
        nextDark ? "dark" : "light",
      );
    } catch {
      notify("Theme changed for this session.", {
        variant: "info",
      });
    }
  }

  function handleSearch() {
    const term = searchQuery.trim();

    const destination = term
      ? `/problems?search=${encodeURIComponent(term)}`
      : "/problems";

    router.push(destination);
  }

  async function handleAccountAction() {
    if (!currentUser) {
      router.push("/login");
      return;
    }

    try {
      await signOut();

      setCurrentUser(null);
      notify("Signed out successfully.", {
        variant: "success",
      });
      router.replace("/login");
    } catch {
      notify("Unable to sign out. Please try again.", {
        variant: "error",
      });
    }
  }

  if (isAuthRoute) {
    return (
      <div className="min-h-screen px-4 py-8 sm:px-6 sm:py-12">
        <main className="mx-auto w-full max-w-lg">
          {children}
        </main>
      </div>
    );
  }

  if (isLandingRoute) {
    return (
      <main className="min-h-screen w-full bg-background text-foreground">
        {children}
      </main>
    );
  }

  if (pathname?.startsWith("/admin")) {
    return <AdminShell>{children}</AdminShell>;
  }

  const accountName = currentUser?.displayName ?? "Guest";
  const accountInitial =
    currentUser?.displayName?.trim().charAt(0).toUpperCase() ||
    "G";

  const adminEmails = (
    process.env.NEXT_PUBLIC_ADMIN_EMAILS ?? ""
  )
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);

  const isAdmin = currentUser?.email
    ? adminEmails.includes(currentUser.email.trim().toLowerCase())
    : false;

  const isPracticeRoute = ["/problems", "/simulation-arena", "/daily-challenge", "/skill-graph", "/recommendations", "/roadmap", "/progress"].some((p) => pathname.startsWith(p));
  const isLabsRoute = ["/engineering-lab", "/sql-workspace", "/dbms", "/oop", "/system-design", "/projects", "/visualization", "/workspace"].some((p) => pathname.startsWith(p));
  const isCompeteRoute = ["/company-bank", "/contests", "/assessments", "/passport", "/interview", "/community", "/collaboration", "/study-groups", "/forums", "/social", "/gamification"].some((p) => pathname.startsWith(p));

  const navPillClass = (isActive: boolean) =>
    `min-h-8 rounded-lg border-0 bg-transparent px-2.5 py-1.5 text-xs font-medium shadow-none transition ${
      isActive
        ? "bg-accent-soft font-semibold text-accent hover:bg-accent-soft"
        : "text-muted hover:bg-surface-muted hover:text-foreground"
    }`;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="surface-glass sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border/80 px-4 sm:px-6 lg:px-7">
        <div className="flex shrink-0 items-center gap-3">
          <Brand />
          <nav aria-label="Primary navigation" className="hidden items-center gap-0.5 rounded-xl border border-border/70 bg-surface/60 p-1 lg:flex">
            <Link
              href="/home"
              className={navPillClass(activeNavigation === "Home")}
            >
              Home
            </Link>

            <DropdownMenu
              align="left"
              label="Practice menu"
              triggerClassName={navPillClass(isPracticeRoute)}
              trigger={
                <span className="flex items-center gap-1 text-xs">
                  <span>Practice</span>
                  <Icon name="chevron-down" size={12} />
                </span>
              }
              items={[
                { label: "Problems", onSelect: () => router.push("/problems") },
                { label: "Simulation Arena", onSelect: () => router.push("/simulation-arena") },
                { label: "Daily Challenge", onSelect: () => router.push("/daily-challenge") },
                { label: "Skill Graph", onSelect: () => router.push("/skill-graph") },
                { label: "Recommendations", onSelect: () => router.push("/recommendations") },
                { label: "Roadmap", onSelect: () => router.push("/roadmap") },
                { label: "Progress", onSelect: () => router.push("/progress") },
              ]}
            />

            <DropdownMenu
              align="left"
              label="Labs and IDE menu"
              triggerClassName={navPillClass(isLabsRoute)}
              trigger={
                <span className="flex items-center gap-1 text-xs">
                  <span>Labs</span>
                  <Icon name="chevron-down" size={12} />
                </span>
              }
              items={[
                { label: "Engineering Lab", onSelect: () => router.push("/engineering-lab") },
                { label: "Project Interviews", onSelect: () => router.push("/engineering-lab/interviews") },
                { label: "Engineering System Design", onSelect: () => router.push("/engineering-lab/system-design") },
                { label: "Engineering Analytics", onSelect: () => router.push("/engineering-lab/analytics") },
                { label: "SQL Workspace", onSelect: () => router.push("/sql-workspace") },
                { label: "DBMS Lab", onSelect: () => router.push("/dbms") },
                { label: "OOP Practice", onSelect: () => router.push("/oop") },
                { label: "System Design", onSelect: () => router.push("/system-design") },
                { label: "DSA Projects", onSelect: () => router.push("/projects") },
                { label: "Visualizer", onSelect: () => router.push("/visualization") },
                { label: "Workspace IDE", onSelect: () => router.push("/workspace") },
              ]}
            />

            <DropdownMenu
              align="left"
              label="Compete and Community menu"
              triggerClassName={navPillClass(isCompeteRoute)}
              trigger={
                <span className="flex items-center gap-1 text-xs">
                  <span>Compete</span>
                  <Icon name="chevron-down" size={12} />
                </span>
              }
              items={[
                { label: "Company Interview Bank", onSelect: () => router.push("/company-bank") },
                { label: "Contests", onSelect: () => router.push("/contests") },
                { label: "Assessments", onSelect: () => router.push("/assessments") },
                { label: "Skill Passport", onSelect: () => router.push("/passport") },
                { label: "Interview", onSelect: () => router.push("/interview") },
                { label: "Community", onSelect: () => router.push("/community") },
                { label: "Collaborate", onSelect: () => router.push("/collaboration") },
                { label: "Study Groups", onSelect: () => router.push("/study-groups") },
                { label: "Forums", onSelect: () => router.push("/forums") },
                { label: "Social", onSelect: () => router.push("/social") },
                { label: "Gamification", onSelect: () => router.push("/gamification") },
              ]}
            />

            <DropdownMenu
              align="left"
              label="More tools menu"
              triggerClassName={navPillClass(false)}
              trigger={
                <span className="flex items-center gap-1 text-xs">
                  <span>More</span>
                  <Icon name="chevron-down" size={12} />
                </span>
              }
              items={[
                { label: "Jobs", onSelect: () => router.push("/jobs") },
                { label: "Recruiter", onSelect: () => router.push("/recruiter") },
                { label: "Plans & Billing", onSelect: () => router.push("/billing") },
                { label: "Bookmarks", onSelect: () => router.push("/bookmarks") },
                { label: "Settings", onSelect: () => router.push("/settings") },
                { label: "Integrity & Anti-Cheat", onSelect: () => router.push("/integrity") },
                { label: "Proctoring", onSelect: () => router.push("/proctoring") },
                { label: "Notifications", onSelect: () => router.push("/notifications") },
                { label: "Accessibility", onSelect: () => router.push("/accessibility") },
                { label: "Mobile & PWA", onSelect: () => router.push("/mobile") },
                { label: "Hardening", onSelect: () => router.push("/hardening") },
                { label: "Release v1.0", onSelect: () => router.push("/release") },
              ]}
            />
          </nav>
        </div>

        <div className="min-w-[140px] flex-1">
          <form
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              handleSearch();
            }}
            className="relative mx-auto max-w-[300px] xl:max-w-[400px]"
          >
            <Icon
              name="search"
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />

            <Input
              aria-label="Search problems and topics"
              value={searchQuery}
              onChange={(event) =>
                setSearchQuery(event.target.value)
              }
              placeholder="Search problems, topics..."
              className="h-9 rounded-full bg-surface/80 pl-9 pr-3 text-xs shadow-2xs sm:pr-14"
            />

            <span className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-border bg-surface-muted px-1.5 py-0.5 text-[10px] text-muted sm:inline-block">
              Enter
            </span>
          </form>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <AssistantWidget variant="navbar" />

          <Tooltip
            label={
              darkMode
                ? "Switch to light theme"
                : "Switch to dark theme"
            }
          >
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 rounded-xl"
              aria-label={
                darkMode
                  ? "Switch to light theme"
                  : "Switch to dark theme"
              }
              onClick={toggleTheme}
            >
              <Icon
                name={darkMode ? "sun" : "moon"}
                size={18}
              />
            </Button>
          </Tooltip>

          <Tooltip label="Notifications">
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 rounded-xl"
              aria-label="Notifications"
              onClick={() =>
                notify("You are all caught up.", {
                  description:
                    "No new notifications are available in this preview.",
                  variant: "info",
                })
              }
            >
              <Icon name="bell" size={18} />
            </Button>
          </Tooltip>

          <div className="hidden sm:block">
            <DropdownMenu
              label="Account menu"
              triggerClassName="min-h-9 rounded-full px-2.5 py-1"
              trigger={
                <>
                  <span className="grid size-6 place-items-center rounded-full bg-accent-soft text-[11px] font-bold text-accent">
                    {accountInitial}
                  </span>

                  <span className="hidden text-left md:block">
                    <span className="block text-xs font-semibold leading-4">
                      {currentUser?.username
                        ? `@${currentUser.username}`
                        : currentUser
                          ? accountName
                          : "Sign in"}
                    </span>
                  </span>

                  <Icon name="chevron-down" size={13} />
                </>
              }
              items={[
                {
                  label: "My Profile",
                  onSelect: () => {
                    router.push("/profile");
                  },
                },
                {
                  label: currentUser ? "Sign out" : "Sign in",
                  onSelect: () => {
                    void handleAccountAction();
                  },
                },
              ]}
            />
          </div>
        </div>
      </header>

      <main className="min-w-0 flex-1 px-4 pb-8 pt-5 sm:px-6 sm:pt-7 xl:px-8">
        {children}
      </main>

      <footer className="border-t border-border/70 bg-surface/50 px-4 py-4 text-xs text-muted sm:px-6 lg:px-7">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
          <span>© {new Date().getFullYear()} SkillDrillCode · Drill · Code · Grow</span>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-4">
            <Link href="/privacy" className="hover:text-foreground hover:underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-foreground hover:underline">
              Terms &amp; Conditions
            </Link>
            <Link href="/support" className="hover:text-foreground hover:underline">
              Support
            </Link>
            <CookiePreferencesButton
              label="Cookie Preferences"
              className="text-xs text-muted hover:text-foreground hover:underline"
            />
          </nav>
        </div>
      </footer>
    </div>
  );
}
