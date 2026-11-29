"use client";

import { useState } from "react";

const links = [
  { label: "Foundation", href: "#platform" },
  { label: "Product loop", href: "#loop" },
  { label: "Status", href: "#health" },
];

export function AppNavigation() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--border)] bg-[rgb(13_15_18_/_0.88)] backdrop-blur-xl">
      <nav
        className="mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-4 sm:px-10 lg:px-12"
        aria-label="Primary navigation"
      >
        <a
          href="#top"
          onClick={() => setOpen(false)}
          className="flex items-center gap-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xs font-bold text-[var(--accent)]">
            AA
          </span>
          <span>
            <span className="block text-sm font-semibold tracking-tight text-[var(--foreground)]">
              SkillDrillCode
            </span>
            <span className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--muted-foreground)]">
              foundation
            </span>
          </span>
        </a>

        <button
          type="button"
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--foreground)] md:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          onClick={() => setOpen((value) => !value)}
        >
          Menu
        </button>

        <div className="hidden items-center gap-6 md:flex">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-[var(--muted)] transition hover:text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            >
              {link.label}
            </a>
          ))}
        </div>
      </nav>

      {open ? (
        <div
          id="mobile-nav"
          className="border-t border-[var(--border)] px-6 py-4 md:hidden"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-3 text-sm font-medium text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>
      ) : null}
    </header>
  );
}
