
"use client";

import dynamic from "next/dynamic";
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
import { CookiePreferencesButton } from "../privacy/cookie-preferences-button";

const AdminShell = dynamic(
  () => import("../admin/admin-shell").then((m) => m.AdminShell),
  { ssr: false },
);
const PageWalkthroughGuide = dynamic(
  () =>
    import("./page-walkthrough-guide").then((m) => m.PageWalkthroughGuide),
  { ssr: false },
);

type NavItem = {
  label: string;
  icon: IconName;
  href?: string;
};

const ADMIN_ONLY_ROUTES = [
  "/integrity",
  "/proctoring",
  "/hardening",
  "/release",
];

const RECRUITER_ROUTES = ["/recruiter"];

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
            <Icon
              name={item.icon}
              size={18}
              className={
                isActive
                  ? "text-[var(--icon-active)]"
                  : "text-[var(--icon)] group-hover:text-foreground"
              }
            />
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
                "group flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors",
                isActive
                  ? "bg-surface-muted font-semibold text-foreground"
                  : "text-text-secondary hover:bg-surface-elevated hover:text-foreground",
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
          ? "flex h-full w-[min(84vw,300px)] flex-col overflow-y-auto border-r border-border bg-sidebar p-4"
          : "hidden fixed top-[76px] bottom-0 left-0 z-20 w-[244px] overflow-y-auto border-r border-border bg-sidebar px-4 py-5 lg:flex lg:flex-col"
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
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [currentUser, setCurrentUser] =
    useState<AuthUser | null>(null);
  const [userLoaded, setUserLoaded] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const userLoading = !userLoaded;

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
          setUserLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCurrentUser(null);
          setUserLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  useEffect(() => {
    let savedTheme: string | null = null;

    try {
      savedTheme = localStorage.getItem("algoarena-theme");
    } catch {
      // Fall back to system preference if storage is unavailable.
    }

    const prefersDark =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    const shouldUseDark = savedTheme ? savedTheme === "dark" : prefersDark;

    document.documentElement.classList.toggle("dark", shouldUseDark);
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

    document.documentElement.classList.toggle("dark", nextDark);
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
    if (signingOut) return;

    setSigningOut(true);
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
    } finally {
      setSigningOut(false);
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

  const isAdmin =
    Boolean(currentUser?.roles?.includes("ADMIN")) ||
    (currentUser?.email
      ? adminEmails.includes(currentUser.email.trim().toLowerCase())
      : false);
  const isRecruiter =
    isAdmin || Boolean(currentUser?.roles?.includes("RECRUITER"));

  const isAdminOnlyPath = ADMIN_ONLY_ROUTES.some((p) => pathname.startsWith(p));
  const isRecruiterPath = RECRUITER_ROUTES.some((p) => pathname.startsWith(p));
  const isRestrictedRoute =
    (isAdminOnlyPath && !isAdmin) || (isRecruiterPath && !isRecruiter);

  const isPracticeRoute = ["/problems", "/simulation-arena", "/daily-challenge", "/skill-graph", "/recommendations", "/roadmap", "/progress"].some((p) => pathname.startsWith(p));
  const isLabsRoute = ["/engineering-lab", "/sql-workspace", "/dbms", "/oop", "/system-design", "/projects", "/visualization", "/workspace"].some((p) => pathname.startsWith(p));
  const isCompeteRoute = ["/company-bank", "/contests", "/assessments", "/passport", "/interview", "/community", "/collaboration", "/study-groups", "/forums", "/social", "/gamification"].some((p) => pathname.startsWith(p));

  const navSections = [
    {
      title: "Practice",
      items: [
        { label: "Problems", href: "/problems" },
        { label: "Simulation Arena", href: "/simulation-arena" },
        { label: "Daily Challenge", href: "/daily-challenge" },
        { label: "Skill Graph", href: "/skill-graph" },
        { label: "Recommendations", href: "/recommendations" },
        { label: "Roadmap", href: "/roadmap" },
        { label: "Progress", href: "/progress" },
      ],
    },
    {
      title: "Labs",
      items: [
        { label: "Engineering Lab", href: "/engineering-lab" },
        { label: "Project Interviews", href: "/engineering-lab/interviews" },
        { label: "Engineering System Design", href: "/engineering-lab/system-design" },
        { label: "Engineering Analytics", href: "/engineering-lab/analytics" },
        { label: "SQL Workspace", href: "/sql-workspace" },
        { label: "DBMS Lab", href: "/dbms" },
        { label: "OOP Practice", href: "/oop" },
        { label: "System Design", href: "/system-design" },
        { label: "DSA Projects", href: "/projects" },
        { label: "Visualizer", href: "/visualization" },
        { label: "Workspace IDE", href: "/workspace" },
      ],
    },
    {
      title: "Compete",
      items: [
        { label: "Company Interview Bank", href: "/company-bank" },
        { label: "Contests", href: "/contests" },
        { label: "Assessments", href: "/assessments" },
        { label: "Skill Passport", href: "/passport" },
        { label: "Interview", href: "/interview" },
        { label: "Community", href: "/community" },
        { label: "Collaborate", href: "/collaboration" },
        { label: "Study Groups", href: "/study-groups" },
        { label: "Forums", href: "/forums" },
        { label: "Social", href: "/social" },
        { label: "Gamification", href: "/gamification" },
      ],
    },
    {
      title: "More",
      items: [
        { label: "Jobs", href: "/jobs" },
        ...(isRecruiter ? [{ label: "Recruiter", href: "/recruiter" }] : []),
        { label: "Plans & Billing", href: "/billing" },
        { label: "Bookmarks", href: "/bookmarks" },
        { label: "Settings", href: "/settings" },
        { label: "Notifications", href: "/notifications" },
        { label: "Accessibility", href: "/accessibility" },
        { label: "Mobile & PWA", href: "/mobile" },
        ...(isAdmin
          ? [
              { label: "Integrity & Anti-Cheat", href: "/integrity" },
              { label: "Proctoring", href: "/proctoring" },
              { label: "Hardening", href: "/hardening" },
              { label: "Release v1.0", href: "/release" },
            ]
          : []),
      ],
    },
  ];

  const navPillClass = (isActive: boolean) =>
    `min-h-8 rounded-lg border-0 bg-transparent px-2.5 py-1.5 text-xs font-medium shadow-none transition ${
      isActive
        ? "bg-accent-soft font-semibold text-accent hover:bg-accent-soft"
        : "text-muted hover:bg-surface-muted hover:text-foreground"
    }`;

  const isHomeDashboard = pathname === "/home";

  return (
    <div
      className={`flex min-h-screen flex-col ${
        isHomeDashboard ? "lg:h-screen lg:overflow-hidden" : ""
      }`}
    >
      <header className="surface-glass sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border/80 px-4 sm:px-6 lg:px-7">
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-xl lg:hidden"
            aria-label="Open navigation menu"
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen(true)}
          >
            <Icon name="menu" size={18} />
          </Button>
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
                ...(isRecruiter
                  ? [{ label: "Recruiter", onSelect: () => router.push("/recruiter") }]
                  : []),
                { label: "Plans & Billing", onSelect: () => router.push("/billing") },
                { label: "Bookmarks", onSelect: () => router.push("/bookmarks") },
                { label: "Settings", onSelect: () => router.push("/settings") },
                { label: "Notifications", onSelect: () => router.push("/notifications") },
                { label: "Accessibility", onSelect: () => router.push("/accessibility") },
                { label: "Mobile & PWA", onSelect: () => router.push("/mobile") },
                ...(isAdmin
                  ? [
                      { label: "Integrity & Anti-Cheat", onSelect: () => router.push("/integrity") },
                      { label: "Proctoring", onSelect: () => router.push("/proctoring") },
                      { label: "Hardening", onSelect: () => router.push("/hardening") },
                      { label: "Release v1.0", onSelect: () => router.push("/release") },
                    ]
                  : []),
              ]}
            />
          </nav>
        </div>

        <div className="min-w-[180px] flex-1">
          <form
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              handleSearch();
            }}
            className="relative mx-auto w-full max-w-[340px] xl:max-w-[420px]"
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
              className="h-9 w-full rounded-full bg-surface/80 pl-9 pr-14 text-xs shadow-2xs"
            />

            <span className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-border bg-surface-muted px-1.5 py-0.5 text-[10px] text-muted sm:inline-block">
              Enter
            </span>
          </form>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <PageWalkthroughGuide pathname={pathname} />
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
                  <span
                    aria-hidden="true"
                    className="grid size-6 place-items-center rounded-full bg-accent-soft text-[11px] font-bold text-accent"
                  >
                    {currentUser ? accountInitial : <Icon name="users" size={13} />}
                  </span>

                  <span className="hidden text-left md:block">
                    <span className="block text-xs font-semibold leading-4">
                      {signingOut
                        ? "Signing out..."
                        : userLoading
                          ? "Account..."
                          : currentUser?.username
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
                  label: signingOut
                    ? "Signing out..."
                    : currentUser
                      ? "Sign out"
                      : "Sign in",
                  disabled: signingOut,
                  onSelect: () => {
                    void handleAccountAction();
                  },
                },
              ]}
            />
          </div>
        </div>
      </header>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside
            aria-label="Mobile navigation"
            className="relative z-10 flex h-full w-full max-w-xs flex-col border-r border-border bg-surface-solid shadow-lg"
          >
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <Brand />
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 rounded-xl"
                aria-label="Close navigation menu"
                onClick={() => setMobileNavOpen(false)}
              >
                <Icon name="x" size={18} />
              </Button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              <Link
                href="/home"
                onClick={() => setMobileNavOpen(false)}
                className={`flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition ${
                  activeNavigation === "Home"
                    ? "bg-accent-soft font-semibold text-accent"
                    : "text-foreground hover:bg-surface-muted"
                }`}
              >
                <Icon name="home" size={16} />
                <span>Home</span>
              </Link>

              {navSections.map((section) => (
                <details
                  key={section.title}
                  open={
                    (section.title === "Practice" && isPracticeRoute) ||
                    (section.title === "Labs" && isLabsRoute) ||
                    (section.title === "Compete" && isCompeteRoute)
                  }
                  className="rounded-xl border border-border bg-background/60"
                >
                  <summary className="flex cursor-pointer items-center justify-between px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-muted">
                    <span>{section.title}</span>
                    <Icon name="chevron-down" size={14} />
                  </summary>
                  <div className="grid gap-0.5 border-t border-border/70 p-1.5">
                    {section.items.map((item) => {
                      const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileNavOpen(false)}
                          className={`rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                            active
                              ? "bg-accent-soft font-semibold text-accent"
                              : "text-foreground hover:bg-surface-muted"
                          }`}
                        >
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                </details>
              ))}
            </div>

            <div className="border-t border-border p-3 sm:hidden">
              <div className="flex items-center justify-between gap-2">
                <Link
                  href="/profile"
                  onClick={() => setMobileNavOpen(false)}
                  className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground"
                >
                  My Profile
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    void handleAccountAction();
                  }}
                  className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground"
                >
                  {currentUser ? "Sign out" : "Sign in"}
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      <div className={`flex flex-1 ${isHomeDashboard ? "lg:min-h-0 lg:overflow-hidden" : ""}`}>
        {isHomeDashboard && (
          <aside
            aria-label="Workspace tools"
            className="hidden md:flex md:w-14 sticky top-16 z-20 h-[calc(100vh-4rem)] shrink-0 flex-col items-center justify-between overflow-hidden border-r border-border bg-surface py-3"
          >
            <nav className="flex flex-col items-center gap-1.5">
              {(
                [
                  { href: "/home", label: "Home Dashboard", icon: "home" },
                  { href: "/problems", label: "DSA Problems", icon: "code" },
                  { href: "/sql-workspace", label: "SQL & DBMS Labs", icon: "database" },
                  { href: "/system-design", label: "System Design", icon: "network" },
                  { href: "/visualization", label: "Algorithm Visualizer", icon: "play" },
                  { href: "/interview", label: "Mock Interview", icon: "users" },
                ] as const
              ).map((item) => {
                const isActive = item.href === "/home";
                return (
                  <Tooltip key={item.href} label={item.label} side="right">
                    <Link
                      href={item.href}
                      aria-label={item.label}
                      className={`inline-flex size-9 items-center justify-center rounded-lg transition ${
                        isActive
                          ? "bg-accent/15 text-accent"
                          : "text-muted hover:bg-surface-muted hover:text-foreground"
                      }`}
                    >
                      <Icon name={item.icon} size={18} />
                    </Link>
                  </Tooltip>
                );
              })}
            </nav>

            <div className="flex flex-col items-center gap-1.5">
              {(
                [
                  { href: "/skill-graph", label: "Skill Graph", icon: "chart" },
                  { href: "/settings", label: "Settings", icon: "settings" },
                ] as const
              ).map((item) => {
                const isActive = false;
                return (
                  <Tooltip key={item.href} label={item.label} side="right">
                    <Link
                      href={item.href}
                      aria-label={item.label}
                      className={`inline-flex size-9 items-center justify-center rounded-lg transition ${
                        isActive
                          ? "bg-accent/15 text-accent"
                          : "text-muted hover:bg-surface-muted hover:text-foreground"
                      }`}
                    >
                      <Icon name={item.icon} size={18} />
                    </Link>
                  </Tooltip>
                );
              })}
            </div>
          </aside>
        )}

        <main
          className={`min-w-0 flex-1 ${
            isHomeDashboard
              ? "px-4 py-3 sm:px-6 lg:flex lg:min-h-0 lg:flex-col lg:overflow-hidden"
              : "px-4 pb-8 pt-5 sm:px-6 sm:pt-7 xl:px-8"
          }`}
        >
          {isRestrictedRoute ? (
            <div className="mx-auto max-w-lg rounded-2xl border border-border bg-surface-solid p-8 text-center">
              <h1 className="text-lg font-semibold text-foreground">
                {userLoading ? "Checking permissions..." : "Access restricted"}
              </h1>
              <p className="mt-2 text-sm text-muted">
                {userLoading
                  ? "Verifying your account role."
                  : "This section is only available to authorized administrators."}
              </p>
              {!userLoading && (
                <Link
                  href="/home"
                  className="mt-5 inline-flex rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground"
                >
                  Back to Home
                </Link>
              )}
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {!isHomeDashboard && (
        <footer className="border-t border-border/70 bg-surface/50 px-4 py-4 pb-20 text-xs text-muted sm:px-6 lg:px-7">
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
      )}
    </div>
  );
}
