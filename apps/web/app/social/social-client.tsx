"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface FollowItem {
  id: string;
  targetType: "USER" | "ORG";
  targetId: string;
  targetName: string;
}

interface OrgItem {
  id: string;
  name: string;
}

interface ActivityItem {
  id: string;
  authorName: string;
  kind: string;
  title: string;
  summary: string;
  visibility: string;
  createdAt: string;
}

export function SocialClient() {
  const [following, setFollowing] = useState<FollowItem[]>([]);
  const [orgs, setOrgs] = useState<OrgItem[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [userHandle, setUserHandle] = useState("");
  const [shareKind, setShareKind] = useState<"PROJECT_SHARE" | "ACHIEVEMENT_SHARE">("PROJECT_SHARE");
  const [shareTitle, setShareTitle] = useState("");
  const [shareSummary, setShareSummary] = useState("");
  const [visibility, setVisibility] = useState<"PUBLIC" | "FOLLOWERS_ONLY" | "PRIVATE">("PUBLIC");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadSocial = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/social-gamification/social`, {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(`Sign in to view social feed & following (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      setFollowing(Array.isArray(payload?.following) ? payload.following : []);
      setOrgs(
        Array.isArray(payload?.suggestedOrganizations)
          ? payload.suggestedOrganizations
          : [],
      );
      setActivities(Array.isArray(payload?.activities) ? payload.activities : []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load social feed.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSocial();
  }, [loadSocial]);

  const handleFollowToggle = async (
    targetType: "USER" | "ORG",
    targetId: string,
    targetName: string,
  ) => {
    if (!targetId.trim() || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/social-gamification/follow`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ targetType, targetId, targetName }),
      });
      if (res.ok) {
        setUserHandle("");
        setNotice(`Updated follow status for ${targetName}.`);
        await loadSocial();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareTitle.trim() || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/social-gamification/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          kind: shareKind,
          title: shareTitle,
          summary: shareSummary,
          visibility,
        }),
      });
      if (res.ok) {
        setShareTitle("");
        setShareSummary("");
        setNotice("Shared activity to feed.");
        await loadSocial();
      }
    } finally {
      setBusy(false);
    }
  };

  const followedIds = new Set(following.map((f) => f.targetId));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Social & Activity Sharing
          </h1>
          <p className="mt-1 text-sm text-muted">
            Follow engineers and organizations, share projects or achievements,
            and manage activity visibility.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/gamification"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            Gamification & Certificates
          </Link>
        </div>
      </header>

      {error && (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm text-foreground">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm text-foreground">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="flex flex-col gap-4 lg:col-span-4">
          <div className="rounded-xl border border-border bg-surface p-4">
            <h2 className="text-sm font-semibold text-foreground">
              Follow User
            </h2>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={userHandle}
                onChange={(e) => setUserHandle(e.target.value)}
                placeholder="peer@example.com"
                className="flex-1 rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground outline-none focus:border-accent"
              />
              <button
                type="button"
                disabled={busy || !userHandle.trim()}
                onClick={() =>
                  void handleFollowToggle("USER", userHandle, userHandle)
                }
                className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
              >
                Follow
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4">
            <h2 className="text-sm font-semibold text-foreground">
              Organizations
            </h2>
            <div className="mt-3 flex flex-col gap-2">
              {orgs.map((org) => {
                const isFollowing = followedIds.has(org.id);
                return (
                  <div
                    key={org.id}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-foreground">{org.name}</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleFollowToggle("ORG", org.id, org.name)
                      }
                      className="rounded border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground"
                    >
                      {isFollowing ? "Following" : "Follow"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4">
            <h2 className="text-sm font-semibold text-foreground">
              Following ({following.length})
            </h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {following.map((f) => (
                <span
                  key={f.id}
                  className="rounded border border-border bg-surface-muted px-2 py-1 text-xs text-foreground"
                >
                  {f.targetName} ({f.targetType})
                </span>
              ))}
            </div>
          </div>
        </aside>

        <section className="flex flex-col gap-4 lg:col-span-8">
          <form
            onSubmit={handleShare}
            className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4"
          >
            <h2 className="text-sm font-semibold text-foreground">
              Share Project or Achievement
            </h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <select
                value={shareKind}
                onChange={(e) =>
                  setShareKind(
                    e.target.value as "PROJECT_SHARE" | "ACHIEVEMENT_SHARE",
                  )
                }
                className="rounded-lg border border-border bg-surface-muted px-2.5 py-2 text-xs text-foreground"
              >
                <option value="PROJECT_SHARE">Project Share</option>
                <option value="ACHIEVEMENT_SHARE">Achievement Share</option>
              </select>
              <select
                value={visibility}
                onChange={(e) =>
                  setVisibility(
                    e.target.value as "PUBLIC" | "FOLLOWERS_ONLY" | "PRIVATE",
                  )
                }
                className="rounded-lg border border-border bg-surface-muted px-2.5 py-2 text-xs text-foreground"
              >
                <option value="PUBLIC">Public</option>
                <option value="FOLLOWERS_ONLY">Followers Only</option>
                <option value="PRIVATE">Private</option>
              </select>
              <input
                type="text"
                value={shareTitle}
                onChange={(e) => setShareTitle(e.target.value)}
                placeholder="Milestone title..."
                className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground outline-none focus:border-accent"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={shareSummary}
                onChange={(e) => setShareSummary(e.target.value)}
                placeholder="Write a short summary..."
                className="flex-1 rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground outline-none focus:border-accent"
              />
              <button
                type="submit"
                disabled={busy || !shareTitle.trim()}
                className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
              >
                Share
              </button>
            </div>
          </form>

          <div className="flex flex-col gap-3">
            {loading ? (
              <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
                Loading activity feed...
              </div>
            ) : activities.length === 0 ? (
              <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">
                No shared activities yet. Share your first project or achievement above!
              </div>
            ) : (
              activities.map((act) => (
                <article
                  key={act.id}
                  className="rounded-xl border border-border bg-surface p-4"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-muted">
                    <span className="font-medium text-foreground">
                      {act.authorName} · {act.kind.replace(/_/g, " ")}
                    </span>
                    <span className="rounded border border-border bg-surface-muted px-2 py-0.5">
                      {act.visibility}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-base font-semibold text-foreground">
                    {act.title}
                  </h3>
                  <p className="mt-1 text-sm text-muted">{act.summary}</p>
                </article>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
