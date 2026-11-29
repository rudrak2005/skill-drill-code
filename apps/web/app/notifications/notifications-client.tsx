"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface NotificationPreference {
  inAppEnabled: boolean;
  emailEnabled: boolean;
  pushEnabled: boolean;
  remindersEnabled: boolean;
}

interface UserNotificationItem {
  id: string;
  channel: string;
  category: string;
  title: string;
  message: string;
  isRead: boolean;
  scheduledFor: string | null;
  createdAt: string;
}

interface ReminderTemplate {
  id: string;
  category: string;
  channel: string;
  title: string;
  message: string;
}

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  (process.env.NEXT_PUBLIC_API_URL
    ? `${process.env.NEXT_PUBLIC_API_URL.replace(/\/api\/v1\/?$/, "")}/api/v1`
    : "http://localhost:4000/api/v1")
).replace(/\/+$/, "");

export function NotificationsClient() {
  const initialLoadedRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [preferences, setPreferences] = useState<NotificationPreference>({
    inAppEnabled: true,
    emailEnabled: true,
    pushEnabled: false,
    remindersEnabled: true,
  });
  const [notifications, setNotifications] = useState<UserNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [templates, setTemplates] = useState<ReminderTemplate[]>([]);

  const [channel, setChannel] = useState("in_app");
  const [category, setCategory] = useState("challenge");
  const [title, setTitle] = useState("Daily Graph Challenge Reminder");
  const [message, setMessage] = useState(
    "Solve 1 graph traversal problem today to keep your 7-day streak.",
  );
  const [scheduledFor, setScheduledFor] = useState("");
  const [busy, setBusy] = useState(false);

  const loadNotifications = useCallback(async () => {
    if (!initialLoadedRef.current) {
      setLoading(true);
    }
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/platform-ux/notifications`, {
        credentials: "include",
      });
      const raw = await res.json();
      if (!res.ok) {
        throw new Error(raw?.message || "Failed to load notifications.");
      }
      const payload = raw?.data ?? raw;
      if (payload.preferences) {
        setPreferences(payload.preferences);
      }
      setNotifications(
        Array.isArray(payload.notifications) ? payload.notifications : [],
      );
      setUnreadCount(Number(payload.unreadCount ?? 0));
      setTemplates(
        Array.isArray(payload.reminderTemplates)
          ? payload.reminderTemplates
          : [],
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load notifications.",
      );
    } finally {
      initialLoadedRef.current = true;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const updatePreference = async (patch: Partial<NotificationPreference>) => {
    const next = { ...preferences, ...patch };
    setPreferences(next);
    setStatusMessage(null);
    try {
      const res = await fetch(
        `${API_BASE}/platform-ux/notifications/preferences`,
        {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(next),
        },
      );
      if (res.ok) {
        setStatusMessage("Channel preferences saved.");
      }
    } catch {
      setError("Failed to save notification preferences.");
    }
  };

  const handleEnableBrowserPush = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setStatusMessage("Browser Push API is not available in this environment.");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      await updatePreference({ pushEnabled: true });
      new Notification("SkillDrillCode Push Enabled", {
        body: "Challenge, contest, and assessment reminders are active.",
      });
    } else {
      setStatusMessage(`Browser notification permission: ${perm}`);
    }
  };

  const handleCreateReminder = async () => {
    setBusy(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`${API_BASE}/platform-ux/notifications`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel,
          category,
          title,
          message,
          scheduledFor: scheduledFor || undefined,
        }),
      });
      const raw = await res.json();
      if (!res.ok) {
        throw new Error(raw?.message || "Could not schedule reminder.");
      }
      setStatusMessage("Reminder created in notification center.");
      await loadNotifications();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create reminder.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleMarkRead = async (id: string) => {
    await fetch(`${API_BASE}/platform-ux/notifications/${id}/read`, {
      method: "POST",
      credentials: "include",
    });
    await loadNotifications();
  };

  const handleMarkAllRead = async () => {
    await fetch(`${API_BASE}/platform-ux/notifications/read-all`, {
      method: "POST",
      credentials: "include",
    });
    await loadNotifications();
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Day 86 • Notifications &amp; Reminders
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            Multi-Channel Notification Center
          </h1>
          <p className="mt-1 text-sm text-muted">
            Manage In-App, Email, and Browser Push channels plus Challenge, Contest, and Assessment reminders.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-border bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent">
            Unread: {unreadCount}
          </span>
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground transition hover:bg-surface-muted"
          >
            Mark All Read
          </button>
        </div>
      </header>

      {loading && (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
          Loading notification channels and reminders...
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {statusMessage && (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm text-success">
          {statusMessage}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5">
          <div className="border-b border-border pb-3">
            <h2 className="text-base font-semibold text-foreground">
              Delivery Channel Preferences
            </h2>
          </div>

          <div className="space-y-3 text-sm text-foreground">
            <label className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3.5 py-3">
              <span>In-App Notification Inbox</span>
              <input
                type="checkbox"
                checked={preferences.inAppEnabled}
                onChange={(e) =>
                  void updatePreference({ inAppEnabled: e.target.checked })
                }
              />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3.5 py-3">
              <span>Email Digests &amp; Assessment Alerts</span>
              <input
                type="checkbox"
                checked={preferences.emailEnabled}
                onChange={(e) =>
                  void updatePreference({ emailEnabled: e.target.checked })
                }
              />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3.5 py-3">
              <span>Browser Push Notifications</span>
              <input
                type="checkbox"
                checked={preferences.pushEnabled}
                onChange={(e) =>
                  void updatePreference({ pushEnabled: e.target.checked })
                }
              />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3.5 py-3">
              <span>Challenge, Contest &amp; Assessment Reminders</span>
              <input
                type="checkbox"
                checked={preferences.remindersEnabled}
                onChange={(e) =>
                  void updatePreference({ remindersEnabled: e.target.checked })
                }
              />
            </label>
          </div>

          <button
            type="button"
            onClick={handleEnableBrowserPush}
            className="w-fit rounded-lg border border-border bg-surface-muted px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-surface"
          >
            Request Browser Push Permission
          </button>
        </section>

        <section className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5">
          <div className="border-b border-border pb-3">
            <h2 className="text-base font-semibold text-foreground">
              Schedule Reminder / Send Alert
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {templates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  setCategory(tpl.category);
                  setChannel(tpl.channel);
                  setTitle(tpl.title);
                  setMessage(tpl.message);
                }}
                className="rounded-full border border-border bg-surface-muted px-3 py-1 text-xs font-medium text-foreground transition hover:border-accent"
              >
                Use {tpl.category} template
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted">Channel</label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
              >
                <option value="in_app">In-App</option>
                <option value="email">Email</option>
                <option value="push">Browser Push</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
              >
                <option value="challenge">Challenge</option>
                <option value="contest">Contest</option>
                <option value="assessment">Assessment</option>
                <option value="system">System</option>
              </select>
            </div>
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Reminder title"
            className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
          />
          <textarea
            rows={2}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Reminder message"
            className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
          />
          <div>
            <label className="block text-xs font-medium text-muted">
              Optional Reminder Time
            </label>
            <input
              type="datetime-local"
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
            />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleCreateReminder}
            className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            {busy ? "Saving..." : "Save Notification / Reminder"}
          </button>
        </section>
      </div>

      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="border-b border-border pb-3">
          <h2 className="text-base font-semibold text-foreground">
            Notification Feed ({notifications.length})
          </h2>
        </div>
        <div className="mt-4 space-y-3">
          {notifications.length === 0 ? (
            <p className="text-sm text-muted">
              No notifications yet. Schedule a challenge, contest, or assessment reminder above.
            </p>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                className={`flex flex-wrap items-start justify-between gap-3 rounded-lg border p-3.5 ${
                  item.isRead
                    ? "border-border bg-surface-muted/60"
                    : "border-accent bg-accent-soft/50"
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="rounded border border-border bg-surface px-2 py-0.5 uppercase text-foreground">
                      {item.channel}
                    </span>
                    <span className="rounded border border-border bg-surface px-2 py-0.5 uppercase text-accent">
                      {item.category}
                    </span>
                    {!item.isRead && (
                      <span className="font-semibold text-success">NEW</span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-foreground">
                    {item.title}
                  </p>
                  <p className="text-xs text-muted">{item.message}</p>
                </div>
                {!item.isRead && (
                  <button
                    type="button"
                    onClick={() => void handleMarkRead(item.id)}
                    className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-surface-muted"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
