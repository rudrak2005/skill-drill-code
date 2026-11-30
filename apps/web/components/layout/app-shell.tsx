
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
import {
  WorkspaceListDrawer,
  detectFocusWorkspace,
  getFocusLabel,
} from "./workspace-list-drawer";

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
      className="flex min-w-0 items-center"
    >
      <BrandLogo size={38} subtitle="Drill · Code · Grow" />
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

  const [mobileOpen, setMobileOpen] = useState(false);
  const [focusDrawerOpen, setFocusDrawerOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentUser, setCurrentUser] =
    useState<AuthUser | null>(null);

  const isAuthRoute = AUTH_ROUTES.includes(pathname);
  const isLandingRoute = pathname === "/" || pathname === "/landing";
  const activeNavigation = getActiveNavigation(pathname);
  const focusKind = detectFocusWorkspace(pathname);
  const isFocusRoute = focusKind !== null;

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

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    }

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [mobileOpen]);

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

    setMobileOpen(false);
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

  return (
    <div className="min-h-screen">
      <header className="surface-glass fixed inset-x-0 top-0 z-40 flex h-[76px] items-center gap-3 px-4 sm:px-6 lg:px-7">
        {isFocusRoute && focusKind && (
          <Button
            variant="outline"
            size="sm"
            aria-label={`Open ${getFocusLabel(focusKind)}`}
            onClick={() => setFocusDrawerOpen((current) => !current)}
            className="shrink-0 gap-2"
          >
            <Icon name={focusDrawerOpen ? "x" : "menu"} size={16} />
            <span>{getFocusLabel(focusKind)}</span>
          </Button>
        )}

        <div className="hidden shrink-0 items-center gap-4 lg:flex">
          <Brand />
          <nav aria-label="Primary navigation" className="flex items-center gap-1">
            <Link
              href="/home"
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                activeNavigation === "Home"
                  ? "bg-accent-soft font-semibold text-accent"
                  : "text-muted hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              Home
            </Link>

            <DropdownMenu
              label="Practice menu"
              trigger={
                <span className="flex items-center gap-1 text-xs font-medium">
                  <span>Practice</span>
                  <Icon name="chevron-down" size={13} />
                </span>
              }
              items={[
                { label: "Problems", onSelect: () => router.push("/problems") },
                { label: "Daily Challenge", onSelect: () => router.push("/daily-challenge") },
                { label: "Skill Graph", onSelect: () => router.push("/skill-graph") },
                { label: "Recommendations", onSelect: () => router.push("/recommendations") },
                { label: "Roadmap", onSelect: () => router.push("/roadmap") },
                { label: "Progress", onSelect: () => router.push("/progress") },
              ]}
            />

            <DropdownMenu
              label="Labs and IDE menu"
              trigger={
                <span className="flex items-center gap-1 text-xs font-medium">
                  <span>Labs</span>
                  <Icon name="chevron-down" size={13} />
                </span>
              }
              items={[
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
              label="Compete and Community menu"
              trigger={
                <span className="flex items-center gap-1 text-xs font-medium">
                  <span>Compete</span>
                  <Icon name="chevron-down" size={13} />
                </span>
              }
              items={[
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
              label="More tools menu"
              trigger={
                <span className="flex items-center gap-1 text-xs font-medium">
                  <span>More</span>
                  <Icon name="chevron-down" size={13} />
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

        <Button
          variant="outline"
          size="icon"
          aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
          className={isFocusRoute ? "hidden" : "lg:hidden"}
          onClick={() => setMobileOpen((current) => !current)}
        >
          <Icon name={mobileOpen ? "x" : "menu"} size={19} />
        </Button>

        <div className="min-w-0 flex-1">
          <form
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              handleSearch();
            }}
            className="relative mx-auto max-w-[580px]"
          >
            <Icon
              name="search"
              size={18}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
            />

            <Input
              aria-label="Search problems and topics"
              value={searchQuery}
              onChange={(event) =>
                setSearchQuery(event.target.value)
              }
              placeholder="Search problems, topics, or ask AI..."
              className="h-11 rounded-full bg-surface/80 pl-10 pr-14 shadow-sm"
            />

            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-border bg-surface-muted px-1.5 py-0.5 text-[10px] text-muted">
              Enter
            </span>
          </form>
        </div>

        <AssistantWidget variant="navbar" />

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="hidden sm:block">
            <DropdownMenu
              label="Language preferences"
              trigger={
                <>
                  <Icon name="globe" size={16} />
                  <span>English</span>
                  <Icon name="chevron-down" size={14} />
                </>
              }
              items={[
                {
                  label: "English",
                  onSelect: () =>
                    notify("English selected.", {
                      variant: "success",
                    }),
                },
                {
                  label: "Hindi (coming later)",
                  onSelect: () =>
                    notify("Hindi localization is planned for later."),
                },
              ]}
            />
          </div>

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
              aria-label={
                darkMode
                  ? "Switch to light theme"
                  : "Switch to dark theme"
              }
              onClick={toggleTheme}
            >
              <Icon
                name={darkMode ? "sun" : "moon"}
                size={19}
              />
            </Button>
          </Tooltip>

          <Tooltip label="Notifications">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Notifications"
              onClick={() =>
                notify("You are all caught up.", {
                  description:
                    "No new notifications are available in this preview.",
                  variant: "info",
                })
              }
            >
              <Icon name="bell" size={19} />
            </Button>
          </Tooltip>

          <div className="hidden sm:block">
            <DropdownMenu
              label="Account menu"
              trigger={
                <>
                  <span className="grid size-7 place-items-center rounded-full bg-surface-muted text-xs font-semibold">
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

                  <Icon name="chevron-down" size={14} />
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

      <div className="flex min-h-screen pt-[76px]">
        <main className="min-w-0 flex-1 px-4 pb-8 pt-5 sm:px-6 sm:pt-7 xl:px-8">
          {children}
        </main>
      </div>

      {mobileOpen && (
        <div
          className={`fixed inset-0 z-50 ${
            isFocusRoute ? "" : "lg:hidden"
          }`}
        >
          <button
            type="button"
            aria-label="Close navigation backdrop"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-slate-950/30"
          />

          <div className="absolute inset-y-0 left-0 pt-[76px]">
            <Sidebar
              mobile
              active={activeNavigation}
              onNavigate={() => setMobileOpen(false)}
            />
          </div>
        </div>
      )}

      {isFocusRoute && focusKind && (
        <WorkspaceListDrawer
          kind={focusKind}
          open={focusDrawerOpen}
          pathname={pathname}
          onClose={() => setFocusDrawerOpen(false)}
          onOpenMainMenu={() => setMobileOpen(true)}
        />
      )}
    </div>
  );
}
