"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DEEP_LINKS = [
  {
    label: "Home Dashboard",
    href: "/",
    desc: "Overview, streak, and personalized study roadmap",
  },
  {
    label: "Responsive Coding",
    href: "/problems",
    desc: "Solve DSA & coding problems on mobile or tablet viewports",
  },
  {
    label: "Daily Challenge",
    href: "/daily-challenge",
    desc: "Quick daily problem to maintain your streak",
  },
  {
    label: "Progress",
    href: "/progress",
    desc: "Skill radar, topic mastery, and submission history",
  },
  {
    label: "Notifications",
    href: "/notifications",
    desc: "In-app, email, and push reminders",
  },
  {
    label: "Skill Passport",
    href: "/passport",
    desc: "Shareable verified credentials & badges",
  },
];

export function MobileClient() {
  const [isOnline, setIsOnline] = useState(true);
  const [isStandalone, setIsStandalone] = useState(false);
  const [swStatus, setSwStatus] = useState<string>("checking");
  const [pushPermission, setPushPermission] = useState<string>("default");
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [scratchCode, setScratchCode] = useState(
    "function mobileQuickSolve(nums: number[]) {\n  return nums.reduce((acc, n) => acc + n, 0);\n}",
  );

  useEffect(() => {
    setIsOnline(navigator.onLine);
    setIsStandalone(
      window.matchMedia("(display-mode: standalone)").matches ||
        Boolean((navigator as { standalone?: boolean }).standalone),
    );
    if ("Notification" in window) {
      setPushPermission(Notification.permission);
    }

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((reg) => {
          setSwStatus(reg.active ? "active" : "registered");
        })
        .catch(() => setSwStatus("unsupported"));
    } else {
      setSwStatus("unsupported");
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  const handleInstallPwa = async () => {
    if (!installPrompt) {
      setNotice(
        "Use your browser menu ('Install App' or 'Add to Home Screen') if the native install prompt has not triggered yet.",
      );
      return;
    }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    setNotice(`PWA install prompt result: ${choice.outcome}`);
    setInstallPrompt(null);
  };

  const handleTestPush = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setNotice("Browser Notification API is not supported here.");
      return;
    }
    const perm = await Notification.requestPermission();
    setPushPermission(perm);
    if (perm !== "granted") {
      setNotice(`Push permission status: ${perm}`);
      return;
    }

    try {
      const reg = await navigator.serviceWorker?.ready;
      if (reg) {
        await reg.showNotification("SkillDrillCode Daily Challenge", {
          body: "Tap to open Daily Challenge via PWA deep link.",
          icon: "/icon.svg",
          data: { url: "/daily-challenge" },
        });
        setNotice("Service Worker push notification dispatched.");
        return;
      }
    } catch {
      // Fallback to direct Notification
    }

    new Notification("SkillDrillCode", {
      body: "Mobile push notifications are enabled.",
    });
    setNotice("Browser push notification dispatched.");
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Day 88 • PWA &amp; Mobile Experience
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            Installable PWA, Offline Shell &amp; Mobile Deep Links
          </h1>
          <p className="mt-1 text-sm text-muted">
            Responsive coding workspace, installability status, offline fallback shell, deep links, and push alerts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/offline"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground transition hover:bg-surface-muted"
          >
            Preview Offline Shell
          </Link>
          <button
            type="button"
            onClick={handleInstallPwa}
            className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground transition hover:opacity-90"
          >
            {isStandalone ? "Installed (Standalone)" : "Install PWA"}
          </button>
        </div>
      </header>

      {notice && (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm text-foreground">
          {notice}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">Network Status</p>
          <p
            className={`mt-1 text-lg font-semibold ${
              isOnline ? "text-success" : "text-warning"
            }`}
          >
            {isOnline ? "Online" : "Offline (Cached Shell)"}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">Service Worker</p>
          <p className="mt-1 text-lg font-semibold capitalize text-foreground">
            {swStatus}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">Display Mode</p>
          <p className="mt-1 text-lg font-semibold text-foreground">
            {isStandalone ? "Standalone App" : "Browser Tab"}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">Push Permission</p>
          <p className="mt-1 text-lg font-semibold capitalize text-foreground">
            {pushPermission}
          </p>
        </div>
      </div>

      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <h2 className="text-base font-semibold text-foreground">
            Mobile Deep Links &amp; App Shortcuts
          </h2>
          <button
            type="button"
            onClick={handleTestPush}
            className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-accent"
          >
            Test Deep-Linked Push Alert
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DEEP_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex flex-col justify-between rounded-lg border border-border bg-surface-muted p-4 transition hover:border-accent"
            >
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {item.label}
                </p>
                <p className="mt-1 text-xs text-muted">{item.desc}</p>
              </div>
              <p className="mt-3 font-mono text-[11px] text-accent">
                {item.href}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="border-b border-border pb-3">
          <h2 className="text-base font-semibold text-foreground">
            Responsive Mobile Coding Scratchpad
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Touch-friendly quick editor synced with responsive viewport layout.
          </p>
        </div>
        <textarea
          rows={5}
          value={scratchCode}
          onChange={(e) => setScratchCode(e.target.value)}
          className="mt-4 w-full rounded-lg border border-border bg-surface-muted p-3 font-mono text-xs text-foreground outline-none focus:border-accent"
        />
      </section>
    </div>
  );
}
