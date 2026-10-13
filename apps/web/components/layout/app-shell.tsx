
"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

import { getCurrentUser, signOut, type AuthUser } from "../../lib/auth-api";
import { Button } from "../ui/button";
import { Input } from "../ui/primitives";
import { Icon, type IconName } from "../ui/icons";
import { DropdownMenu } from "../ui/dropdown-menu";
import { Tooltip } from "../ui/tooltip";
import { useToast } from "../ui/toast";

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
  { label: "Home", icon: "home", href: "#overview" },
  { label: "Problems", icon: "code", href: "#problem-workspace" },
  { label: "Contests", icon: "trophy" },
  { label: "AI Coach", icon: "sparkles" },
  { label: "Placement", icon: "briefcase" },
  { label: "SQL / DBMS", icon: "database" },
  { label: "System Design", icon: "network" },
  { label: "Interview", icon: "users" },
  { label: "Progress", icon: "chart" },
];

const secondaryItems: NavItem[] = [
  { label: "Community", icon: "users" },
  { label: "Bookmarks", icon: "bookmark" },
  { label: "Settings", icon: "settings" },
];

function Brand() {
  return (
    <Link
      href="/"
      aria-label="AlgoArenaAI home"
      className="flex min-w-0 items-center gap-2.5"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground shadow-sm">
        <Icon name="code" size={22} />
      </span>

      <span className="min-w-0">
        <span className="block truncate text-[17px] font-bold tracking-tight">
          AlgoArenaAI
        </span>
        <span className="mt-0.5 block text-[9px] font-medium uppercase tracking-[0.19em] text-muted">
          Think · Code · Grow
        </span>
      </span>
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
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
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
            onClick={() =>
              notify(`${item.label} is planned for a later milestone.`, {
                description:
                  "The navigation will become active when the feature is implemented.",
                variant: "info",
              })
            }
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
  onNavigate,
}: {
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <aside
      aria-label="Main navigation"
      className={
        mobile
          ? "flex h-full w-[min(84vw,300px)] flex-col border-r border-border bg-surface-solid p-4"
          : "hidden w-[244px] shrink-0 border-r border-border/80 bg-surface/65 px-4 py-5 lg:flex lg:flex-col"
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
        active="Problems"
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
          <span className="text-xs font-medium text-muted">Your journey</span>
          <Icon name="sparkles" size={16} className="text-accent" />
        </div>
        <p className="mt-2 text-sm font-semibold">Think. Code. Grow.</p>
        <p className="mt-1 text-xs leading-5 text-muted">
          Build consistency, one problem at a time.
        </p>
      </div>

      <p className="mt-4 px-3 text-[10px] text-muted">
        AlgoArenaAI · v0.1.0
      </p>
    </aside>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { notify } = useToast();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  const isAuthRoute = AUTH_ROUTES.includes(pathname);

  // Restore the existing server session when viewing workspace pages.
  useEffect(() => {
    let cancelled = false;

    if (AUTH_ROUTES.includes(pathname)) {
      setCurrentUser(null);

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
        // Unauthenticated sessions should display the Guest account state.
        if (!cancelled) {
          setCurrentUser(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  // Restore the preferred theme.
  useEffect(() => {
    const savedTheme = localStorage.getItem("algoarena-theme");
    const shouldUseDark = savedTheme === "dark";

    document.documentElement.dataset.theme = shouldUseDark ? "dark" : "light";
    setDarkMode(shouldUseDark);
  }, []);

  // Close the mobile drawer after navigation.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Allow the Escape key to dismiss the mobile drawer.
  useEffect(() => {
    if (!mobileOpen) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    }

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [mobileOpen]);

  function toggleTheme() {
    const nextDark = !darkMode;

    setDarkMode(nextDark);
    document.documentElement.dataset.theme = nextDark ? "dark" : "light";
    localStorage.setItem("algoarena-theme", nextDark ? "dark" : "light");
  }

  function handleSearch() {
    if (!searchQuery.trim()) return;

    notify("Search is not connected yet.", {
      description:
        "The search UI is ready. Problem-library search will be added with its API.",
      variant: "info",
    });
  }

  async function handleAccountAction() {
    if (!currentUser) {
      router.push("/login");
      return;
    }

    try {
      await signOut();

      setCurrentUser(null);
      notify("Signed out successfully.", { variant: "success" });
      router.replace("/login");
    } catch {
      // Keep the current session UI unchanged if sign-out fails.
      notify("Unable to sign out. Please try again.", {
        variant: "error",
      });
    }
  }

  if (isAuthRoute) {
    return (
      <div className="min-h-screen px-4 py-8 sm:px-6 sm:py-12">
        <main className="mx-auto w-full max-w-lg">{children}</main>
      </div>
    );
  }

  const accountName = currentUser?.displayName ?? "Guest";
  const accountInitial =
    currentUser?.displayName?.trim().charAt(0).toUpperCase() || "G";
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
        <div className="hidden w-[220px] shrink-0 md:block">
          <Brand />
        </div>

        <Button
          variant="outline"
          size="icon"
          aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
          className="md:hidden"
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
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search problems, topics, or ask AI..."
              className="h-11 rounded-full bg-surface/80 pl-10 pr-14 shadow-sm"
            />

            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-border bg-surface-muted px-1.5 py-0.5 text-[10px] text-muted">
              Enter
            </span>
          </form>
        </div>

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
                    notify("English selected.", { variant: "success" }),
                },
                {
                  label: "Hindi (coming later)",
                  onSelect: () =>
                    notify("Hindi localization is planned for later."),
                },
              ]}
            />
          </div>
{isAdmin && (
  <Link
    href="/admin/problems"
    title="Open Admin Panel"
    aria-label="Admin Panel"
    className="inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border border-accent/30 bg-accent-soft px-3 text-sm font-semibold text-accent transition-colors hover:bg-accent/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
  >
    <Icon name="settings" size={17} />
    <span className="hidden sm:inline">Admin Panel</span>
  </Link>
)}
          <Tooltip
            label={darkMode ? "Switch to light theme" : "Switch to dark theme"}
          >
            <Button
              variant="ghost"
              size="icon"
              aria-label={
                darkMode ? "Switch to light theme" : "Switch to dark theme"
              }
              onClick={toggleTheme}
            >
              <Icon name={darkMode ? "sun" : "moon"} size={19} />
            </Button>
          </Tooltip>

          <Tooltip label="Notifications">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Notifications"
              onClick={() =>
                notify("You're all caught up.", {
                  description:
                    "No new notifications are available in this preview.",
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
                      {accountName}
                    </span>
                    <span className="block text-[10px] leading-4 text-muted">
                      {currentUser?.email ?? "Not signed in"}
                    </span>
                  </span>

                  <Icon name="chevron-down" size={14} />
                </>
              }
              items={[
                {
                  label: currentUser ? "Sign out" : "Sign in",
                  onSelect: () => {
                    void handleAccountAction();
                  },
                },
                {
                  label: "Account settings (later)",
                  onSelect: () =>
                    notify(
                      "Account settings are planned for a later milestone.",
                    ),
                },
              ]}
            />
          </div>
        </div>
      </header>

      <div className="flex min-h-screen pt-[76px]">
        <Sidebar />

        <main className="min-w-0 flex-1 px-4 pb-8 pt-5 sm:px-6 sm:pt-7 xl:px-8">
          {children}
        </main>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation backdrop"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-slate-950/30"
          />

          <div className="absolute inset-y-0 left-0 pt-[76px]">
            <Sidebar
              mobile
              onNavigate={() => setMobileOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
