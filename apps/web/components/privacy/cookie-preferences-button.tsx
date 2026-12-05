"use client";

import { openCookiePreferences } from "../../lib/consent-analytics";

export function CookiePreferencesButton({
  className = "rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground transition hover:border-accent/50 hover:text-accent",
  label = "Manage Cookie Preferences",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={openCookiePreferences}
      className={className}
    >
      {label}
    </button>
  );
}
