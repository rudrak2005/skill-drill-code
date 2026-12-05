"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CONSENT_OPEN_EVENT,
  readCookieConsent,
  saveCookieConsent,
} from "../../lib/consent-analytics";

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);

  useEffect(() => {
    const existing = readCookieConsent();
    if (!existing) {
      setVisible(true);
    } else {
      setAnalyticsEnabled(existing.analytics);
    }

    const handleOpen = () => {
      const current = readCookieConsent();
      setAnalyticsEnabled(Boolean(current?.analytics));
      setVisible(true);
      setCustomizeOpen(true);
    };

    window.addEventListener(CONSENT_OPEN_EVENT, handleOpen);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, handleOpen);
  }, []);

  if (!visible) return null;

  const handleAcceptAll = () => {
    saveCookieConsent(true);
    setAnalyticsEnabled(true);
    setCustomizeOpen(false);
    setVisible(false);
  };

  const handleRejectOptional = () => {
    saveCookieConsent(false);
    setAnalyticsEnabled(false);
    setCustomizeOpen(false);
    setVisible(false);
  };

  const handleSaveCustom = () => {
    saveCookieConsent(analyticsEnabled);
    setCustomizeOpen(false);
    setVisible(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Cookie consent preferences"
      aria-modal={customizeOpen}
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-surface-solid/95 p-4 shadow-2xl backdrop-blur-md sm:bottom-4 sm:left-4 sm:right-auto sm:max-w-lg sm:rounded-2xl sm:border"
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-foreground">
              Cookie &amp; Privacy Preferences
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              We use strictly necessary cookies for authentication and session security.
              Optional analytics cookies only load if you consent.{" "}
              <Link href="/privacy" className="font-semibold text-accent hover:underline">
                Privacy Policy
              </Link>
            </p>
          </div>
          <button
            type="button"
            aria-label="Dismiss cookie banner"
            onClick={handleRejectOptional}
            className="rounded-lg p-1 text-xs text-muted hover:bg-surface-muted hover:text-foreground"
          >
            ✕
          </button>
        </div>

        {customizeOpen && (
          <div className="space-y-2 rounded-xl border border-border bg-background p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-foreground">Necessary Cookies</p>
                <p className="text-[11px] text-muted">
                  Session authentication, CSRF protection, and theme preference.
                </p>
              </div>
              <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-muted">
                Always On
              </span>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-2 border-t border-border pt-2">
              <div>
                <p className="font-semibold text-foreground">Optional Analytics (GA4)</p>
                <p className="text-[11px] text-muted">
                  Helps measure aggregate page views and learning feature usage.
                </p>
              </div>
              <input
                type="checkbox"
                checked={analyticsEnabled}
                onChange={(e) => setAnalyticsEnabled(e.target.checked)}
                className="h-4 w-4 accent-accent"
              />
            </label>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setCustomizeOpen((prev) => !prev)}
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-surface-muted"
          >
            {customizeOpen ? "Hide Options" : "Customize"}
          </button>
          <button
            type="button"
            onClick={handleRejectOptional}
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-surface-muted"
          >
            Reject Optional
          </button>
          {customizeOpen ? (
            <button
              type="button"
              onClick={handleSaveCustom}
              className="rounded-xl bg-accent px-3.5 py-1.5 text-xs font-semibold text-white transition hover:brightness-110"
            >
              Save Preferences
            </button>
          ) : (
            <button
              type="button"
              onClick={handleAcceptAll}
              className="rounded-xl bg-accent px-3.5 py-1.5 text-xs font-semibold text-white transition hover:brightness-110"
            >
              Accept All
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
