"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "../ui/icons";

export type FocusWorkspaceKind = "problems" | "sql" | "dbms" | "system-design";

export function detectFocusWorkspace(pathname: string): FocusWorkspaceKind | null {
  if (pathname.startsWith("/problems/") && pathname !== "/problems") {
    return "problems";
  }
  if (pathname === "/sql-workspace" || pathname.startsWith("/sql-workspace/")) {
    return "sql";
  }
  if (pathname === "/dbms" || pathname.startsWith("/dbms/")) {
    return "dbms";
  }
  if (pathname === "/system-design" || pathname.startsWith("/system-design/")) {
    return "system-design";
  }
  return null;
}

export function getFocusLabel(kind: FocusWorkspaceKind): string {
  if (kind === "problems") return "Problem List";
  if (kind === "sql") return "SQL Challenges";
  if (kind === "dbms") return "DBMS Scenarios";
  return "Design Canvases";
}

interface DrawerItem {
  id: string;
  title: string;
  meta?: string;
  href: string;
}

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  (process.env.NODE_ENV === "development"
    ? "http://localhost:4000/api/v1"
    : "")
).replace(/\/+$/, "");

export function WorkspaceListDrawer({
  kind,
  open,
  pathname,
  onClose,
  onOpenMainMenu,
}: {
  kind: FocusWorkspaceKind;
  open: boolean;
  pathname: string;
  onClose: () => void;
  onOpenMainMenu: () => void;
}) {
  const [items, setItems] = useState<DrawerItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!open || !API_BASE) return;
    let cancelled = false;
    setLoading(true);

    const fetchAllProblems = async () => {
      const collected: DrawerItem[] = [];
      let page = 1;
      let totalPages = 1;

      while (page <= totalPages && page <= 10) {
        const res = await fetch(`${API_BASE}/problems?page=${page}&limit=50`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok) break;
        const raw = await res.json();
        const payload = raw?.data ?? raw;
        const list = Array.isArray(payload)
          ? payload
          : payload?.data ?? payload?.items ?? [];

        for (const p of list) {
          collected.push({
            id: p.id ?? p.slug,
            title: p.title ?? p.slug,
            meta: p.difficulty,
            href: `/problems/${p.slug}`,
          });
        }

        const pagination = payload?.pagination;
        totalPages =
          typeof pagination?.totalPages === "number" ? pagination.totalPages : 1;
        page += 1;
      }

      return collected;
    };

    if (kind === "problems") {
      fetchAllProblems()
        .then((mapped) => {
          if (!cancelled) setItems(mapped);
        })
        .catch(() => {
          if (!cancelled) setItems([]);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });

      return () => {
        cancelled = true;
      };
    }

    const endpoint =
      kind === "sql"
        ? "/sql-workspace/challenges"
        : kind === "dbms"
          ? "/dbms/scenarios"
          : "/system-design/canvases";

    fetch(`${API_BASE}${endpoint}`, {
      credentials: "include",
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((raw) => {
        if (cancelled || !raw) return;
        const payload = raw?.data ?? raw;
        let mapped: DrawerItem[] = [];

        if (kind === "sql") {
          const list = Array.isArray(payload) ? payload : payload.challenges ?? [];
          mapped = list.map((c: any) => ({
            id: c.id ?? c.slug,
            title: c.title ?? c.slug,
            meta: c.difficulty,
            href: `/sql-workspace`,
          }));
        } else if (kind === "dbms") {
          const list = Array.isArray(payload) ? payload : payload.scenarios ?? [];
          mapped = list.map((s: any) => ({
            id: s.id ?? s.slug,
            title: s.title ?? s.slug,
            meta: s.category ?? s.difficulty,
            href: `/dbms`,
          }));
        } else {
          const list = Array.isArray(payload) ? payload : payload.canvases ?? [];
          mapped = list.map((c: any) => ({
            id: c.id,
            title: c.title ?? "Untitled Canvas",
            meta: c.updatedAt
              ? new Date(c.updatedAt).toLocaleDateString()
              : "Canvas",
            href: `/system-design`,
          }));
        }

        setItems(mapped);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [kind, open]);

  if (!open) return null;

  const filtered = items.filter((item) =>
    item.title.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        aria-label="Close workspace list"
        onClick={onClose}
        className="absolute inset-0 bg-black/50"
      />

      <aside
        aria-label={getFocusLabel(kind)}
        className="fixed bottom-0 left-0 top-[76px] z-10 flex w-[min(86vw,320px)] flex-col border-r border-border bg-surface-solid p-4 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="text-sm font-semibold text-foreground">
            {getFocusLabel(kind)}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-1 text-muted hover:bg-surface-muted hover:text-foreground"
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={`Search ${getFocusLabel(kind).toLowerCase()}...`}
          className="mt-3 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground outline-none focus:border-accent"
        />

        <div className="mt-3 flex-1 space-y-1.5 overflow-y-auto pr-1">
          {loading ? (
            <p className="py-6 text-center text-xs text-muted">Loading...</p>
          ) : filtered.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted">
              No items found.
            </p>
          ) : (
            filtered.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={onClose}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition ${
                    active
                      ? "border-accent bg-accent-soft text-accent font-semibold"
                      : "border-border bg-surface-muted/60 text-foreground hover:border-accent"
                  }`}
                >
                  <span className="truncate">{item.title}</span>
                  {item.meta && (
                    <span className="shrink-0 rounded bg-surface px-1.5 py-0.5 text-[10px] text-muted">
                      {item.meta}
                    </span>
                  )}
                </Link>
              );
            })
          )}
        </div>

        <div className="mt-3 border-t border-border pt-3 flex items-center justify-between text-xs">
          <Link
            href="/"
            onClick={onClose}
            className="font-medium text-muted hover:text-foreground"
          >
            ← Home
          </Link>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenMainMenu();
            }}
            className="font-semibold text-accent hover:underline"
          >
            All Workspace Links
          </button>
        </div>
      </aside>
    </div>
  );
}
