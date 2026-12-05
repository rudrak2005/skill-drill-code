"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type SettingsSection =
  | "account"
  | "security"
  | "appearance"
  | "notifications"
  | "privacy"
  | "coding"
  | "connected"
  | "data";

interface SettingsPayload {
  account: {
    displayName: string;
    username: string;
    avatarUrl: string;
    bio: string;
    college: string;
    headlineRole: string;
    location: string;
    websiteUrl: string;
    githubUrl: string;
    linkedinUrl: string;
    emailMasked: string;
    emailVerified: boolean;
    status: string;
    joinedAt: string;
  };
  appearance: {
    themeMode: string;
    reducedMotion: boolean;
    uiDensity: string;
  };
  notifications: {
    inAppEnabled: boolean;
    emailEnabled: boolean;
    emailConfigured: boolean;
    pushEnabled: boolean;
    remindersEnabled: boolean;
    contestReminders: boolean;
    submissionAlerts: boolean;
    commentAlerts: boolean;
    replyMentionAlerts: boolean;
    followAlerts: boolean;
    achievementAlerts: boolean;
    announcementAlerts: boolean;
  };
  privacy: {
    isPublic: boolean;
    showActivity: boolean;
    showContests: boolean;
    showAchievements: boolean;
    showBookmarks: boolean;
    showSocialLinks: boolean;
    showCommunityActivity: boolean;
    showFollowers: boolean;
  };
  coding: {
    preferredLanguage: string;
    defaultEditorLanguage: string;
    preferredDifficulty: string;
    preferredTopics: string[];
    dailyGoalMinutes: number;
    weeklyProblemTarget: number;
    practiceMode: string;
  };
  connectedAccounts: Array<{
    provider: string;
    oauthConfigured: boolean;
    profileUrl: string | null;
    status: string;
  }>;
  security: {
    lastLoginAt: string | null;
    emailVerified: boolean;
    activeSessionsCount: number;
    sessions: Array<{
      id: string;
      userAgent: string;
      ipAddress: string;
      createdAt: string;
      expiresAt: string;
      isCurrent: boolean;
    }>;
  };
}

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  (process.env.NODE_ENV === "development"
    ? "http://localhost:4000/api/v1"
    : "")
).replace(/\/+$/, "");

const DSA_TOPIC_OPTIONS = [
  "Arrays",
  "Strings",
  "Binary Search",
  "Two Pointers",
  "Sliding Window",
  "Linked Lists",
  "Trees",
  "Graphs",
  "Dynamic Programming",
  "Greedy",
  "Heaps",
  "Backtracking",
];

function applyThemeToDocument(mode: string): void {
  if (typeof window === "undefined") return;
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const targetDark =
    mode === "dark" || (mode === "system" && prefersDark);
  document.documentElement.dataset.theme = targetDark ? "dark" : "light";
  try {
    localStorage.setItem("algoarena-theme", targetDark ? "dark" : "light");
  } catch {
    // Ignore storage error
  }
}

export function SettingsClient() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [section, setSection] = useState<SettingsSection>("account");
  const [data, setData] = useState<SettingsPayload | null>(null);

  // Password form
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  // Danger zone forms
  const [dangerPassword, setDangerPassword] = useState("");
  const [dangerConfirm, setDangerConfirm] = useState("");
  const [dangerAction, setDangerAction] = useState<
    "deactivate" | "delete" | null
  >(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/settings`, {
        credentials: "include",
        cache: "no-store",
      });
      const raw = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          raw?.error?.message ||
            raw?.message ||
            "Please sign in to manage your settings.",
        );
      }
      setData((raw?.data ?? raw) as SettingsPayload);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load settings.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const callEndpoint = async (
    path: string,
    method: "PATCH" | "POST",
    body?: unknown,
    successMsg = "Settings saved.",
  ) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE}${path}`, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
      const raw = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          raw?.error?.message || raw?.message || "Failed to update settings.",
        );
      }
      setNotice(successMsg);
      await loadSettings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  };

  const applyThemeImmediately = (mode: string) => {
    applyThemeToDocument(mode);
  };

  const handleDownloadData = async () => {
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE}/settings/data-export`, {
        credentials: "include",
      });
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `algoarena-personal-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice("Personal data JSON downloaded.");
    } catch {
      setError("Failed to export personal data.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-6">
        <div className="h-20 animate-pulse rounded-xl border border-border bg-surface" />
        <div className="h-96 animate-pulse rounded-xl border border-border bg-surface" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <div className="rounded-xl border border-border bg-surface p-6">
          <p className="text-sm font-semibold text-danger">
            {error || "Sign in required"}
          </p>
          <div className="mt-4 flex gap-3">
            <Link
              href="/login"
              className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground"
            >
              Sign In
            </Link>
            <button
              type="button"
              onClick={() => void loadSettings()}
              className="rounded-lg border border-border bg-surface-muted px-4 py-2 text-xs font-medium text-foreground"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navTabs: Array<{ id: SettingsSection; label: string }> = [
    { id: "account", label: "Account" },
    { id: "security", label: "Security & Sessions" },
    { id: "appearance", label: "Appearance" },
    { id: "notifications", label: "Notifications" },
    { id: "privacy", label: "Privacy" },
    { id: "coding", label: "Coding Preferences" },
    { id: "connected", label: "Connected Accounts" },
    { id: "data", label: "Data & Account" },
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
      <header className="border-b border-border pb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Settings
        </h1>
        <p className="mt-1 text-sm text-muted">
          Manage your account, security sessions, theme, notification channels, privacy, and coding preferences.
        </p>
      </header>

      {error && (
        <div className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-xs text-danger">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-success/40 bg-success/10 px-4 py-3 text-xs text-success">
          {notice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <nav
          aria-label="Settings sections"
          className="flex gap-1.5 overflow-x-auto lg:col-span-3 lg:flex-col"
        >
          {navTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`shrink-0 rounded-lg px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                section === t.id
                  ? "bg-accent text-accent-foreground"
                  : "bg-surface text-muted hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <main className="rounded-xl border border-border bg-surface p-5 lg:col-span-9">
          {section === "account" && (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void callEndpoint(
                  "/settings/account",
                  "PATCH",
                  data.account,
                  "Account profile saved.",
                );
              }}
            >
              <h2 className="border-b border-border pb-2 text-base font-semibold text-foreground">
                Account Settings
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-muted">Display Name</label>
                  <input
                    type="text"
                    value={data.account.displayName}
                    onChange={(e) =>
                      setData({
                        ...data,
                        account: { ...data.account, displayName: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted">Username Handle</label>
                  <input
                    type="text"
                    value={data.account.username}
                    onChange={(e) =>
                      setData({
                        ...data,
                        account: { ...data.account, username: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted">Avatar URL</label>
                  <input
                    type="url"
                    value={data.account.avatarUrl}
                    onChange={(e) =>
                      setData({
                        ...data,
                        account: { ...data.account, avatarUrl: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted">Role / Education</label>
                  <input
                    type="text"
                    value={data.account.headlineRole}
                    onChange={(e) =>
                      setData({
                        ...data,
                        account: { ...data.account, headlineRole: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted">College / University</label>
                  <input
                    type="text"
                    value={data.account.college}
                    onChange={(e) =>
                      setData({
                        ...data,
                        account: { ...data.account, college: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted">Location</label>
                  <input
                    type="text"
                    value={data.account.location}
                    onChange={(e) =>
                      setData({
                        ...data,
                        account: { ...data.account, location: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-muted">Bio</label>
                <textarea
                  rows={2}
                  value={data.account.bio}
                  onChange={(e) =>
                    setData({
                      ...data,
                      account: { ...data.account, bio: e.target.value },
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs text-muted">Website</label>
                  <input
                    type="url"
                    value={data.account.websiteUrl}
                    onChange={(e) =>
                      setData({
                        ...data,
                        account: { ...data.account, websiteUrl: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted">GitHub URL</label>
                  <input
                    type="url"
                    value={data.account.githubUrl}
                    onChange={(e) =>
                      setData({
                        ...data,
                        account: { ...data.account, githubUrl: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted">LinkedIn URL</label>
                  <input
                    type="url"
                    value={data.account.linkedinUrl}
                    onChange={(e) =>
                      setData({
                        ...data,
                        account: { ...data.account, linkedinUrl: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground disabled:opacity-50"
              >
                {busy ? "Saving..." : "Save Account Settings"}
              </button>
            </form>
          )}

          {section === "security" && (
            <div className="space-y-6">
              <div>
                <h2 className="border-b border-border pb-2 text-base font-semibold text-foreground">
                  Security Status &amp; Password
                </h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-3 text-xs">
                  <div className="rounded-lg border border-border bg-surface-muted p-3">
                    <span className="text-muted">Email Status</span>
                    <p className="mt-1 font-semibold text-foreground">
                      {data.account.emailMasked} (
                      {data.security.emailVerified ? "Verified" : "Unverified"})
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-surface-muted p-3">
                    <span className="text-muted">Last Login</span>
                    <p className="mt-1 font-semibold text-foreground">
                      {data.security.lastLoginAt
                        ? new Date(data.security.lastLoginAt).toLocaleString()
                        : "Current session"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-surface-muted p-3">
                    <span className="text-muted">Active Sessions</span>
                    <p className="mt-1 font-semibold text-foreground">
                      {data.security.activeSessionsCount}
                    </p>
                  </div>
                </div>
              </div>

              <form
                className="space-y-3 rounded-xl border border-border bg-surface-muted p-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void callEndpoint(
                    "/settings/security/password",
                    "POST",
                    { currentPassword, newPassword },
                    "Password updated successfully.",
                  ).then(() => {
                    setCurrentPassword("");
                    setNewPassword("");
                  });
                }}
              >
                <p className="text-xs font-semibold text-foreground">
                  Change Password
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="password"
                    required
                    placeholder="Current password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="New password (min 8 chars)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground"
                >
                  Update Password
                </button>
              </form>

              <div>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-foreground">
                    Active Login Sessions
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void callEndpoint(
                        "/settings/security/logout-others",
                        "POST",
                        {},
                        "Logged out from all other sessions.",
                      )
                    }
                    className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground hover:border-accent"
                  >
                    Logout Other Sessions
                  </button>
                </div>
                <div className="mt-3 space-y-2">
                  {data.security.sessions.map((s) => (
                    <div
                      key={s.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-muted p-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-foreground">
                          {s.userAgent}{" "}
                          {s.isCurrent && (
                            <span className="ml-1 rounded bg-accent-soft px-1.5 py-0.5 text-[10px] text-accent">
                              Current
                            </span>
                          )}
                        </p>
                        <p className="text-muted">
                          IP: {s.ipAddress} • Started{" "}
                          {new Date(s.createdAt).toLocaleString()}
                        </p>
                      </div>
                      {!s.isCurrent && (
                        <button
                          type="button"
                          onClick={() =>
                            void callEndpoint(
                              `/settings/security/sessions/${s.id}/revoke`,
                              "POST",
                              {},
                              "Session revoked.",
                            )
                          }
                          className="rounded border border-border bg-surface px-2.5 py-1 text-danger"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {section === "appearance" && (
            <div className="space-y-4">
              <h2 className="border-b border-border pb-2 text-base font-semibold text-foreground">
                Appearance Settings
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                {(["light", "dark", "system"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setData({
                        ...data,
                        appearance: { ...data.appearance, themeMode: mode },
                      });
                      applyThemeImmediately(mode);
                    }}
                    className={`rounded-xl border p-4 text-left text-xs font-semibold capitalize transition ${
                      data.appearance.themeMode === mode
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-border bg-surface-muted text-foreground"
                    }`}
                  >
                    {mode} Theme
                  </button>
                ))}
              </div>
              <label className="flex items-center justify-between rounded-lg border border-border bg-surface-muted p-3 text-sm text-foreground">
                <span>Reduced Motion</span>
                <input
                  type="checkbox"
                  checked={data.appearance.reducedMotion}
                  onChange={(e) =>
                    setData({
                      ...data,
                      appearance: {
                        ...data.appearance,
                        reducedMotion: e.target.checked,
                      },
                    })
                  }
                />
              </label>
              <div>
                <label className="block text-xs text-muted">Interface Density</label>
                <select
                  value={data.appearance.uiDensity}
                  onChange={(e) =>
                    setData({
                      ...data,
                      appearance: {
                        ...data.appearance,
                        uiDensity: e.target.value,
                      },
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
                >
                  <option value="comfortable">Comfortable</option>
                  <option value="compact">Compact</option>
                </select>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void callEndpoint(
                    "/settings/appearance",
                    "PATCH",
                    data.appearance,
                    "Appearance preferences saved.",
                  )
                }
                className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground"
              >
                Save Appearance
              </button>
            </div>
          )}

          {section === "notifications" && (
            <div className="space-y-4">
              <h2 className="border-b border-border pb-2 text-base font-semibold text-foreground">
                Notification Preferences
              </h2>
              {!data.notifications.emailConfigured && (
                <div className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
                  Note: External SMTP email delivery is not configured in this environment. In-app notifications are active and persisted.
                </div>
              )}
              <div className="grid gap-2.5 sm:grid-cols-2 text-xs text-foreground">
                {(
                  [
                    ["inAppEnabled", "In-App Notifications"],
                    ["remindersEnabled", "Daily Problem Reminders"],
                    ["contestReminders", "Contest Reminders"],
                    ["submissionAlerts", "Submission Notifications"],
                    ["commentAlerts", "Comment & Like Notifications"],
                    ["replyMentionAlerts", "Replies & Mentions"],
                    ["followAlerts", "Follow Notifications"],
                    ["achievementAlerts", "Achievement Notifications"],
                    ["announcementAlerts", "Platform Announcements"],
                    ["emailEnabled", "Email Notifications (when SMTP configured)"],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface-muted p-3"
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(data.notifications[key])}
                      onChange={(e) =>
                        setData({
                          ...data,
                          notifications: {
                            ...data.notifications,
                            [key]: e.target.checked,
                          },
                        })
                      }
                    />
                  </label>
                ))}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void callEndpoint(
                    "/settings/notifications",
                    "PATCH",
                    data.notifications,
                    "Notification preferences saved.",
                  )
                }
                className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground"
              >
                Save Notification Settings
              </button>
            </div>
          )}

          {section === "privacy" && (
            <div className="space-y-4">
              <h2 className="border-b border-border pb-2 text-base font-semibold text-foreground">
                Privacy Settings
              </h2>
              <div className="grid gap-2.5 sm:grid-cols-2 text-xs text-foreground">
                {(
                  [
                    ["isPublic", "Public Profile Visibility"],
                    ["showActivity", "Coding Activity Visibility"],
                    ["showContests", "Contest History Visibility"],
                    ["showAchievements", "Achievements Visibility"],
                    ["showBookmarks", "Bookmarks Visibility"],
                    ["showSocialLinks", "Social Links Visibility"],
                    ["showCommunityActivity", "Community Activity Visibility"],
                    ["showFollowers", "Follower List Visibility"],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface-muted p-3"
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(data.privacy[key])}
                      onChange={(e) =>
                        setData({
                          ...data,
                          privacy: {
                            ...data.privacy,
                            [key]: e.target.checked,
                          },
                        })
                      }
                    />
                  </label>
                ))}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void callEndpoint(
                    "/settings/privacy",
                    "PATCH",
                    data.privacy,
                    "Privacy settings saved.",
                  )
                }
                className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground"
              >
                Save Privacy Settings
              </button>
            </div>
          )}

          {section === "coding" && (
            <div className="space-y-4">
              <h2 className="border-b border-border pb-2 text-base font-semibold text-foreground">
                Coding Preferences
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-muted">
                    Default Code Editor Language
                  </label>
                  <select
                    value={data.coding.defaultEditorLanguage}
                    onChange={(e) =>
                      setData({
                        ...data,
                        coding: {
                          ...data.coding,
                          defaultEditorLanguage: e.target.value,
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
                  >
                    {["C++", "Python", "Java", "JavaScript", "TypeScript"].map(
                      (lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ),
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-muted">
                    Default Problem Difficulty
                  </label>
                  <select
                    value={data.coding.preferredDifficulty}
                    onChange={(e) =>
                      setData({
                        ...data,
                        coding: {
                          ...data.coding,
                          preferredDifficulty: e.target.value,
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
                  >
                    <option value="ROOKIE">Easy (Rookie)</option>
                    <option value="CORE">Medium (Core)</option>
                    <option value="ELITE">Hard (Elite / Apex)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-muted">
                    Daily Goal (Minutes)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={360}
                    value={data.coding.dailyGoalMinutes}
                    onChange={(e) =>
                      setData({
                        ...data,
                        coding: {
                          ...data.coding,
                          dailyGoalMinutes: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted">
                    Weekly Problem Target
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={data.coding.weeklyProblemTarget}
                    onChange={(e) =>
                      setData({
                        ...data,
                        coding: {
                          ...data.coding,
                          weeklyProblemTarget: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-muted">
                  Preferred DSA Topics
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {DSA_TOPIC_OPTIONS.map((topic) => {
                    const active = data.coding.preferredTopics.includes(topic);
                    return (
                      <button
                        key={topic}
                        type="button"
                        onClick={() => {
                          const next = active
                            ? data.coding.preferredTopics.filter((t) => t !== topic)
                            : [...data.coding.preferredTopics, topic];
                          setData({
                            ...data,
                            coding: { ...data.coding, preferredTopics: next },
                          });
                        }}
                        className={`rounded-full border px-3 py-1 text-xs font-medium ${
                          active
                            ? "border-accent bg-accent-soft text-accent"
                            : "border-border bg-surface-muted text-muted"
                        }`}
                      >
                        {topic}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void callEndpoint(
                    "/settings/coding",
                    "PATCH",
                    data.coding,
                    "Coding preferences saved.",
                  )
                }
                className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground"
              >
                Save Coding Preferences
              </button>
            </div>
          )}

          {section === "connected" && (
            <div className="space-y-4">
              <h2 className="border-b border-border pb-2 text-base font-semibold text-foreground">
                Connected Accounts
              </h2>
              <p className="text-xs text-muted">
                OAuth verification is only shown where OAuth credentials are configured. Profile URLs added in Account Settings are marked as unverified URL links.
              </p>
              <div className="space-y-3">
                {data.connectedAccounts.map((acc) => (
                  <div
                    key={acc.provider}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-muted p-4 text-xs"
                  >
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {acc.provider}
                      </p>
                      <p className="text-muted">
                        {acc.status} • OAuth:{" "}
                        {acc.oauthConfigured ? "Configured" : "Not configured"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection("account")}
                      className="rounded-lg border border-border bg-surface px-3 py-1.5 font-medium text-foreground"
                    >
                      Edit URL
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === "data" && (
            <div className="space-y-5">
              <h2 className="border-b border-border pb-2 text-base font-semibold text-foreground">
                Data Export &amp; Account Management
              </h2>
              <div className="rounded-xl border border-border bg-surface-muted p-4">
                <p className="text-sm font-semibold text-foreground">
                  Download Personal Data
                </p>
                <p className="mt-1 text-xs text-muted">
                  Export your profile, bookmarks, recent submissions, and community posts in JSON format.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDownloadData}
                  className="mt-3 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground"
                >
                  Download JSON Export
                </button>
              </div>

              <div className="rounded-xl border border-danger/40 bg-danger/5 p-4 space-y-3">
                <p className="text-sm font-semibold text-danger">
                  Danger Zone
                </p>
                <p className="text-xs text-muted">
                  Deactivating suspends your account and revokes all sessions. Deleting permanently removes your account, profile, bookmarks, and submissions.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setDangerAction("deactivate")}
                    className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-1.5 text-xs font-semibold text-warning"
                  >
                    Deactivate Account
                  </button>
                  <button
                    type="button"
                    onClick={() => setDangerAction("delete")}
                    className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-1.5 text-xs font-semibold text-danger"
                  >
                    Delete Account Permanently
                  </button>
                </div>

                {dangerAction && (
                  <div className="mt-3 space-y-2 rounded-lg border border-border bg-surface p-3">
                    <p className="text-xs font-semibold text-foreground">
                      {dangerAction === "delete"
                        ? 'Type "DELETE MY ACCOUNT" and enter your password to confirm permanent deletion:'
                        : 'Type "DEACTIVATE" and enter your password to deactivate:'}
                    </p>
                    <input
                      type="text"
                      placeholder={
                        dangerAction === "delete"
                          ? "DELETE MY ACCOUNT"
                          : "DEACTIVATE"
                      }
                      value={dangerConfirm}
                      onChange={(e) => setDangerConfirm(e.target.value)}
                      className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground"
                    />
                    <input
                      type="password"
                      placeholder="Current password"
                      value={dangerPassword}
                      onChange={(e) => setDangerPassword(e.target.value)}
                      className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void callEndpoint(
                            dangerAction === "delete"
                              ? "/settings/account/delete"
                              : "/settings/account/deactivate",
                            "POST",
                            {
                              password: dangerPassword,
                              confirmation: dangerConfirm,
                            },
                            dangerAction === "delete"
                              ? "Account deleted."
                              : "Account deactivated.",
                          )
                        }
                        className="rounded-lg bg-danger px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Confirm {dangerAction}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDangerAction(null)}
                        className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
