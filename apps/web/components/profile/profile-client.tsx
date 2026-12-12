"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon, type IconName } from "../ui/icons";
import { ProfileEditModal } from "./profile-edit-modal";
import { ProfileHeatmap365 } from "./profile-heatmap-365";
import { ProfileRatingChart } from "./profile-rating-chart";
import type {
  ProfileTab,
  UserProfilePayload,
} from "./profile-types";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  (process.env.NODE_ENV === "development"
    ? "http://localhost:4000/api/v1"
    : "")
).replace(/\/+$/, "");

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || "AA";
}

function difficultyBadge(bucket: "Easy" | "Medium" | "Hard"): string {
  if (bucket === "Easy") return "text-success border-success/30 bg-success/10";
  if (bucket === "Medium") return "text-warning border-warning/30 bg-warning/10";
  return "text-danger border-danger/30 bg-danger/10";
}

function ProfileSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 pb-20 sm:px-6">
      <div className="h-44 animate-pulse rounded-2xl border border-border bg-surface" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="h-20 animate-pulse rounded-xl border border-border bg-surface"
          />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-xl border border-border bg-surface" />
    </div>
  );
}

export function ProfileClient({ username }: { username?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [data, setData] = useState<UserProfilePayload | null>(null);

  const [activeTab, setActiveTab] = useState<ProfileTab>("overview");
  const [editOpen, setEditOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showAllTopics, setShowAllTopics] = useState(false);
  const [showAllActivity, setShowAllActivity] = useState(false);
  const [difficultyFilter, setDifficultyFilter] = useState<
    "All" | "Easy" | "Medium" | "Hard"
  >("All");
  const [solvedLimit, setSolvedLimit] = useState(12);
  const [followBusy, setFollowBusy] = useState(false);

  const endpoint = username
    ? `/profile/${encodeURIComponent(username)}`
    : "/profile/me";

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}${endpoint}`, {
        credentials: "include",
        cache: "no-store",
      });
      const raw = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          raw?.error?.message ||
            raw?.message ||
            (res.status === 401
              ? "Please sign in to view your coding profile."
              : "Profile not found."),
        );
      }
      setData((raw?.data ?? raw) as UserProfilePayload);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load user profile.",
      );
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleSaveProfile = async (payload: Record<string, unknown>) => {
    const res = await fetch(`${API_BASE}/profile/me`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const raw = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        raw?.error?.message || raw?.message || "Failed to update profile.",
      );
    }
    setData((raw?.data ?? raw) as UserProfilePayload);
    setNotice("Profile and privacy settings updated.");
  };

  const handleToggleFollow = async () => {
    if (!data || data.isOwner || followBusy) return;
    setFollowBusy(true);
    try {
      const res = await fetch(
        `${API_BASE}/profile/${encodeURIComponent(data.header.username)}/follow`,
        {
          method: "POST",
          credentials: "include",
        },
      );
      const raw = await res.json().catch(() => null);
      if (!res.ok) {
        setNotice("Sign in to follow this programmer.");
        return;
      }
      const payload = raw?.data ?? raw;
      setData((prev) =>
        prev
          ? {
              ...prev,
              header: {
                ...prev.header,
                isFollowing: Boolean(payload.following),
                followersCount: Number(payload.followersCount ?? prev.header.followersCount),
              },
            }
          : prev,
      );
    } finally {
      setFollowBusy(false);
    }
  };

  const handleShareProfile = async () => {
    if (!data) return;
    const shareUrl = `${window.location.origin}/profile/${data.header.username}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setNotice(`Copied profile link: ${shareUrl}`);
    } catch {
      setNotice(`Shareable profile URL: ${shareUrl}`);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteBusy || deleteConfirmText !== "DELETE") return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      const res = await fetch(`${API_BASE}/profile/me`, {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: deletePassword,
          confirmation: deleteConfirmText,
        }),
      });
      const raw = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          raw?.error?.message || raw?.message || "Failed to delete account.",
        );
      }
      setDeleteOpen(false);
      router.replace("/");
      router.refresh();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Failed to delete account.",
      );
    } finally {
      setDeleteBusy(false);
    }
  };

  const filteredSolved = useMemo(() => {
    const list = data?.solvedProblems ?? [];
    if (difficultyFilter === "All") return list;
    return list.filter((p) => p.bucket === difficultyFilter);
  }, [data?.solvedProblems, difficultyFilter]);

  if (loading) return <ProfileSkeleton />;

  if (error || !data) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-10">
        <div className="rounded-xl border border-border bg-surface p-6">
          <p className="text-sm font-semibold text-danger">
            {error || "Profile unavailable"}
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
              onClick={() => void loadProfile()}
              className="rounded-lg border border-border bg-surface-muted px-4 py-2 text-xs font-medium text-foreground"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { header, stats } = data;

  if (data.isPrivate) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-10">
        <div className="rounded-2xl border border-border bg-surface p-8 text-center">
          <div className="mx-auto grid size-16 place-items-center rounded-full border border-border bg-accent-soft text-lg font-bold text-accent">
            {getInitials(header.displayName)}
          </div>
          <h1 className="mt-3 text-xl font-semibold text-foreground">
            {header.displayName}
          </h1>
          <p className="text-xs text-muted">@{header.username}</p>
          <p className="mt-3 text-sm text-muted">
            This coding profile is set to private by its owner.
          </p>
        </div>
      </div>
    );
  }

  const kpis: Array<{ label: string; value: string; icon: IconName }> = [
    {
      label: "Problems Solved",
      value: String(stats?.totalProblemsSolved ?? 0),
      icon: "check",
    },
    {
      label: "Submissions",
      value: String(stats?.totalSubmissions ?? 0),
      icon: "code",
    },
    {
      label: "Acceptance",
      value: `${stats?.acceptanceRate ?? 0}%`,
      icon: "chart",
    },
    {
      label: "Current Streak",
      value: `${stats?.currentStreak ?? 0}d`,
      icon: "sparkles",
    },
    {
      label: "Max Streak",
      value: `${stats?.maxStreak ?? 0}d`,
      icon: "sparkles",
    },
    {
      label: "Contest Rating",
      value: stats?.contestRating !== null && stats?.contestRating !== undefined
        ? String(stats.contestRating)
        : "Unrated",
      icon: "trophy",
    },
    {
      label: "Global Rank",
      value: stats?.globalRank ? `#${stats.globalRank}` : "N/A",
      icon: "globe",
    },
    {
      label: "Active Days",
      value: String(stats?.totalActiveDays ?? 0),
      icon: "layers",
    },
  ];

  const topicsToShow = showAllTopics
    ? data.topicStats ?? []
    : (data.topicStats ?? []).slice(0, 8);

  const activitiesToShow = showAllActivity
    ? data.recentActivity ?? []
    : (data.recentActivity ?? []).slice(0, 10);

  const tabs: Array<{ id: ProfileTab; label: string }> = [
    { id: "overview", label: "Overview" },
    {
      id: "problems",
      label: `Problems Solved (${data.solvedProblems?.length ?? 0})`,
    },
    { id: "contests", label: "Contest History" },
    { id: "activity", label: "Activity" },
    {
      id: "achievements",
      label: `Achievements (${
        data.achievements?.filter((a) => a.unlocked).length ?? 0
      })`,
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 pb-20 sm:px-6">
      {notice && (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-2.5 text-xs text-foreground">
          {notice}
        </div>
      )}

      {/* Profile Header */}
      <header className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-wrap items-start gap-4">
            {header.avatarUrl ? (
              <img
                src={header.avatarUrl}
                alt={header.displayName}
                className="size-16 rounded-2xl border border-border object-cover sm:size-20"
              />
            ) : (
              <div className="grid size-16 shrink-0 place-items-center rounded-2xl border border-border bg-accent-soft text-xl font-bold text-accent sm:size-20">
                {getInitials(header.displayName)}
              </div>
            )}

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  {header.displayName}
                </h1>
                <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 font-mono text-xs text-muted">
                  @{header.username}
                </span>
                {header.headlineRole && (
                  <span className="rounded-full border border-accent/30 bg-accent-soft px-2.5 py-0.5 text-[11px] font-medium text-accent">
                    {header.headlineRole}
                  </span>
                )}
              </div>

              {header.bio && (
                <p className="max-w-2xl text-sm text-muted">{header.bio}</p>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                {header.college && (
                  <span className="inline-flex items-center gap-1.5">
                    <Icon name="graduation-cap" size={14} />
                    <span>{header.college}</span>
                  </span>
                )}
                {header.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <Icon name="map-pin" size={14} />
                    <span>{header.location}</span>
                  </span>
                )}
                <span>
                  Joined{" "}
                  {new Date(header.joinedAt).toLocaleDateString("en-US", {
                    month: "short",
                    year: "numeric",
                  })}
                </span>
                <span>
                  <strong className="text-foreground">
                    {header.followersCount}
                  </strong>{" "}
                  Followers •{" "}
                  <strong className="text-foreground">
                    {header.followingCount}
                  </strong>{" "}
                  Following
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                {header.websiteUrl && (
                  <a
                    href={header.websiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-accent hover:underline"
                  >
                    Website
                  </a>
                )}
                {header.githubUrl && (
                  <a
                    href={header.githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-accent hover:underline"
                  >
                    GitHub
                  </a>
                )}
                {header.linkedinUrl && (
                  <a
                    href={header.linkedinUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-accent hover:underline"
                  >
                    LinkedIn
                  </a>
                )}
                {header.otherLinks?.map((link) => (
                  <a
                    key={`${link.label}-${link.url}`}
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-accent hover:underline"
                  >
                    {link.label}
                  </a>
                ))}
              </div>
            </div>
          </div>

          <div className="relative flex flex-wrap items-center gap-2">
            {!data.isOwner && (
              <button
                type="button"
                disabled={followBusy}
                onClick={handleToggleFollow}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  header.isFollowing
                    ? "border border-border bg-surface-muted text-foreground"
                    : "bg-accent text-accent-foreground hover:opacity-90"
                }`}
              >
                {header.isFollowing ? "Following" : "Follow"}
              </button>
            )}
            <button
              type="button"
              onClick={handleShareProfile}
              className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs font-medium text-foreground transition hover:border-accent"
            >
              Share Profile
            </button>
            {data.isOwner && (
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-foreground transition hover:opacity-90"
              >
                Edit Profile
              </button>
            )}
            <button
              type="button"
              aria-label="More options"
              onClick={() => setMoreOpen((o) => !o)}
              className="grid size-8 place-items-center rounded-lg border border-border bg-surface-muted text-foreground hover:border-accent"
            >
              <Icon name="more" size={14} />
            </button>
            {moreOpen && (
              <div className="absolute right-0 top-10 z-20 w-44 rounded-xl border border-border bg-surface-solid p-1.5 shadow-lg text-xs">
                <Link
                  href={`/profile/${header.username}`}
                  className="block rounded-lg px-3 py-2 text-foreground hover:bg-surface-muted"
                >
                  View Public URL
                </Link>
                <Link
                  href="/passport"
                  className="block rounded-lg px-3 py-2 text-foreground hover:bg-surface-muted"
                >
                  Skill Passport
                </Link>
                {data.isOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      setDeleteError(null);
                      setDeleteOpen(true);
                    }}
                    className="mt-1 block w-full rounded-lg px-3 py-2 text-left font-medium text-danger hover:bg-danger/10"
                  >
                    Delete Account
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* 8 Coding Statistics Overview */}
      <section aria-label="Coding statistics overview">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {kpis.map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-border bg-surface p-3.5"
            >
              <div className="flex items-center justify-between gap-2 text-muted">
                <span className="text-xs font-medium leading-tight">
                  {item.label}
                </span>
                <Icon name={item.icon} size={13} className="shrink-0" />
              </div>
              <p className="mt-1.5 text-lg font-bold text-foreground">
                {item.value}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Horizontally Scrollable Profile Tabs */}
      <nav
        aria-label="Profile sections"
        className="flex gap-1.5 overflow-x-auto border-b border-border pb-2"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === tab.id
                ? "bg-accent text-accent-foreground"
                : "bg-surface text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Difficulty Distribution */}
            <section className="rounded-xl border border-border bg-surface p-5 lg:col-span-5">
              <h2 className="border-b border-border pb-3 text-sm font-semibold text-foreground">
                Difficulty Distribution
              </h2>
              <div className="mt-4 space-y-4">
                {(data.difficultyDistribution ?? []).map((item) => {
                  const barColor =
                    item.bucket === "Easy"
                      ? "bg-success"
                      : item.bucket === "Medium"
                        ? "bg-warning"
                        : "bg-danger";
                  return (
                    <div key={item.bucket} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-foreground">
                          {item.bucket}
                        </span>
                        <span className="text-muted">
                          <strong className="text-foreground">
                            {item.solved}
                          </strong>{" "}
                          / {item.totalAvailable} ({item.completionPercent}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className={`h-full rounded-full ${barColor}`}
                          style={{
                            width: `${Math.min(100, item.completionPercent)}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Topic-wise Problem Solving */}
            <section className="rounded-xl border border-border bg-surface p-5 lg:col-span-7">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h2 className="text-sm font-semibold text-foreground">
                  Topic-wise Problem Solving
                </h2>
                {(data.topicStats?.length ?? 0) > 8 && (
                  <button
                    type="button"
                    onClick={() => setShowAllTopics((v) => !v)}
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    {showAllTopics ? "Show Less" : "View All Topics"}
                  </button>
                )}
              </div>
              {topicsToShow.length === 0 ? (
                <p className="mt-4 text-xs text-muted">
                  No topic submissions recorded yet.
                </p>
              ) : (
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {topicsToShow.map((t) => (
                    <div
                      key={t.slug}
                      className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-foreground truncate">
                        {t.name}
                      </span>
                      <span className="shrink-0 text-muted">
                        <strong className="text-foreground">{t.solved}</strong>/
                        {t.attempted} ({t.successRate}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* 365-Day Coding Activity Calendar */}
          {data.activityCalendar ? (
            <ProfileHeatmap365 {...data.activityCalendar} />
          ) : (
            <section className="rounded-xl border border-border bg-surface p-5 text-xs text-muted">
              Activity calendar is hidden by the user&apos;s privacy settings.
            </section>
          )}

          {/* Languages + Achievements Preview */}
          <div className="grid gap-5 lg:grid-cols-12">
            <section className="rounded-xl border border-border bg-surface p-5 lg:col-span-5">
              <h2 className="border-b border-border pb-3 text-sm font-semibold text-foreground">
                Programming Languages
              </h2>
              {(data.languages?.length ?? 0) === 0 ? (
                <p className="mt-4 text-xs text-muted">
                  No language submissions yet.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {data.languages?.slice(0, 6).map((lang, idx) => (
                    <div key={lang.language} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-foreground">
                          {lang.language}
                          {idx === 0 && (
                            <span className="ml-2 rounded bg-accent-soft px-1.5 py-0.5 text-[10px] text-accent">
                              Most Used
                            </span>
                          )}
                        </span>
                        <span className="text-muted">
                          {lang.count} subs ({lang.percentage}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${lang.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-border bg-surface p-5 lg:col-span-7">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h2 className="text-sm font-semibold text-foreground">
                  Achievements &amp; Badges
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("achievements")}
                  className="text-xs font-medium text-accent hover:underline"
                >
                  View All
                </button>
              </div>
              {data.achievements === null ? (
                <p className="mt-4 text-xs text-muted">
                  Achievements are hidden by privacy settings.
                </p>
              ) : (
                <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {data.achievements?.slice(0, 4).map((ach) => (
                    <div
                      key={ach.id}
                      className={`flex items-start gap-2.5 rounded-lg border p-3 text-xs ${
                        ach.unlocked
                          ? "border-accent/40 bg-accent-soft/40"
                          : "border-border bg-surface-muted/50 opacity-65"
                      }`}
                    >
                      <Icon
                        name={ach.icon}
                        size={16}
                        className={ach.unlocked ? "text-accent" : "text-muted"}
                      />
                      <div>
                        <p className="font-semibold text-foreground">
                          {ach.name}
                        </p>
                        <p className="text-[11px] text-muted">
                          {ach.unlocked ? "Unlocked" : "Locked"}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: PROBLEMS SOLVED */}
      {activeTab === "problems" && (
        <section className="rounded-xl border border-border bg-surface p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            <h2 className="text-sm font-semibold text-foreground">
              Solved Problems Showcase ({filteredSolved.length})
            </h2>
            <div className="flex gap-1.5">
              {(["All", "Easy", "Medium", "Hard"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    setDifficultyFilter(f);
                    setSolvedLimit(12);
                  }}
                  className={`rounded-lg border px-3 py-1 text-xs font-medium ${
                    difficultyFilter === f
                      ? "border-accent bg-accent text-accent-foreground"
                      : "border-border bg-surface-muted text-muted hover:text-foreground"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {filteredSolved.length === 0 ? (
            <p className="text-xs text-muted">
              No solved problems match this filter yet.
            </p>
          ) : (
            <>
              <div className="space-y-2">
                {filteredSolved.slice(0, solvedLimit).map((prob) => (
                  <Link
                    key={prob.slug}
                    href={`/problems/${prob.slug}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface-muted px-4 py-3 text-xs transition hover:border-accent"
                  >
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {prob.title}
                      </p>
                      <p className="mt-0.5 text-muted">
                        SkillDrillCode • {prob.language} •{" "}
                        {prob.topics.slice(0, 3).join(", ") || "Algorithms"}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${difficultyBadge(
                          prob.bucket,
                        )}`}
                      >
                        {prob.bucket}
                      </span>
                      <span className="text-muted">
                        {new Date(prob.solvedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
              {filteredSolved.length > solvedLimit && (
                <button
                  type="button"
                  onClick={() => setSolvedLimit((l) => l + 12)}
                  className="rounded-lg border border-border bg-surface-muted px-4 py-2 text-xs font-medium text-foreground hover:border-accent"
                >
                  Load More ({filteredSolved.length - solvedLimit} remaining)
                </button>
              )}
            </>
          )}
        </section>
      )}

      {/* TAB 3: CONTEST HISTORY */}
      {activeTab === "contests" && (
        <section className="space-y-5">
          {!data.contestPerformance ? (
            <div className="rounded-xl border border-border bg-surface p-6 text-xs text-muted">
              Contest history is hidden by privacy settings.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded-xl border border-border bg-surface p-4">
                  <p className="text-xs text-muted">Current Rating</p>
                  <p className="mt-1 text-xl font-bold text-foreground">
                    {data.contestPerformance.currentRating ?? "Unrated"}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-surface p-4">
                  <p className="text-xs text-muted">Highest Rating</p>
                  <p className="mt-1 text-xl font-bold text-foreground">
                    {data.contestPerformance.highestRating ?? "Unrated"}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-surface p-4">
                  <p className="text-xs text-muted">Global Rank</p>
                  <p className="mt-1 text-xl font-bold text-foreground">
                    {data.contestPerformance.globalRank
                      ? `#${data.contestPerformance.globalRank}`
                      : "N/A"}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-surface p-4">
                  <p className="text-xs text-muted">Contests Joined</p>
                  <p className="mt-1 text-xl font-bold text-foreground">
                    {data.contestPerformance.totalContests}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-surface p-4">
                  <p className="text-xs text-muted">Top 10 Finishes</p>
                  <p className="mt-1 text-xl font-bold text-foreground">
                    {data.contestPerformance.topTenFinishes}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-surface p-5">
                <ProfileRatingChart
                  points={data.contestPerformance.ratingProgression}
                />
              </div>

              <div className="rounded-xl border border-border bg-surface p-5">
                <h2 className="border-b border-border pb-3 text-sm font-semibold text-foreground">
                  Recent Contests
                </h2>
                {data.contestPerformance.history.length === 0 ? (
                  <p className="mt-4 text-xs text-muted">
                    No contest participation history yet.
                  </p>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {data.contestPerformance.history.map((c) => (
                      <Link
                        key={c.contestId}
                        href={`/contests/${c.slug}`}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface-muted px-4 py-3 text-xs transition hover:border-accent"
                      >
                        <div>
                          <p className="text-sm font-semibold text-foreground">
                            {c.title}
                          </p>
                          <p className="text-muted">
                            {new Date(c.date).toLocaleDateString()} •{" "}
                            {c.problemsSolved} problems solved
                          </p>
                        </div>
                        <span className="font-semibold text-foreground">
                          {c.rank ? `Rank #${c.rank}` : "Rank unavailable"}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      )}

      {/* TAB 4: ACTIVITY */}
      {activeTab === "activity" && (
        <div className="space-y-5">
          {data.activityCalendar ? (
            <ProfileHeatmap365 {...data.activityCalendar} />
          ) : (
            <div className="rounded-xl border border-border bg-surface p-6 text-xs text-muted">
              Activity calendar is hidden by privacy settings.
            </div>
          )}

          <section className="rounded-xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-sm font-semibold text-foreground">
                Recent Activity
              </h2>
              {(data.recentActivity?.length ?? 0) > 10 && (
                <button
                  type="button"
                  onClick={() => setShowAllActivity((v) => !v)}
                  className="text-xs font-medium text-accent hover:underline"
                >
                  {showAllActivity ? "Show 10" : "View All"}
                </button>
              )}
            </div>
            {data.recentActivity === null ? (
              <p className="mt-4 text-xs text-muted">
                Activity feed is hidden by privacy settings.
              </p>
            ) : activitiesToShow.length === 0 ? (
              <p className="mt-4 text-xs text-muted">
                No recent coding activity recorded yet.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {activitiesToShow.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-muted px-4 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-foreground">
                        {act.title}
                      </p>
                      <p className="text-muted">{act.context}</p>
                    </div>
                    <span className="shrink-0 text-muted">
                      {new Date(act.timestamp).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 5: ACHIEVEMENTS */}
      {activeTab === "achievements" && (
        <section className="rounded-xl border border-border bg-surface p-5 space-y-5">
          {data.achievements === null ? (
            <p className="text-xs text-muted">
              Achievements are hidden by privacy settings.
            </p>
          ) : (
            (
              [
                "Problem Solving",
                "Consistency",
                "Competition",
                "Learning",
              ] as const
            ).map((cat) => {
              const items =
                data.achievements?.filter((a) => a.category === cat) ?? [];
              return (
                <div key={cat}>
                  <h2 className="border-b border-border pb-2 text-sm font-semibold text-foreground">
                    {cat}
                  </h2>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {items.map((ach) => (
                      <div
                        key={ach.id}
                        className={`rounded-xl border p-3.5 text-xs ${
                          ach.unlocked
                            ? "border-accent/40 bg-accent-soft/40"
                            : "border-border bg-surface-muted/50 opacity-65"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Icon
                            name={ach.icon}
                            size={16}
                            className={
                              ach.unlocked ? "text-accent" : "text-muted"
                            }
                          />
                          <span
                            className={`text-[10px] font-semibold uppercase ${
                              ach.unlocked ? "text-success" : "text-muted"
                            }`}
                          >
                            {ach.unlocked ? "Unlocked" : "Locked"}
                          </span>
                        </div>
                        <p className="mt-2 font-semibold text-foreground">
                          {ach.name}
                        </p>
                        <p className="mt-1 text-[11px] text-muted">
                          {ach.description}
                        </p>
                        {ach.unlocked && ach.unlockedAt && (
                          <p className="mt-2 text-[10px] text-muted">
                            Unlocked{" "}
                            {new Date(ach.unlockedAt).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}

      {editOpen && data.isOwner && data.privacy && (
        <ProfileEditModal
          header={data.header}
          privacy={data.privacy}
          onClose={() => setEditOpen(false)}
          onSave={handleSaveProfile}
        />
      )}

      {data.isOwner && (
        <section
          aria-label="Account danger zone"
          className="mt-2 rounded-2xl border border-danger/30 bg-danger/5 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-danger">Danger Zone</h2>
              <p className="mt-1 text-xs text-muted">
                Permanently delete your SkillDrillCode account, revoke all active
                sessions, and remove your public profile details.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setDeletePassword("");
                setDeleteConfirmText("");
                setDeleteOpen(true);
              }}
              className="rounded-lg border border-danger/40 bg-danger px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90"
            >
              Delete Account
            </button>
          </div>
        </section>
      )}

      {deleteOpen && data.isOwner && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface-solid p-6 shadow-xl">
            <h2
              id="delete-account-title"
              className="text-base font-bold text-danger"
            >
              Delete your account?
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              This action is permanent and cannot be undone. All your active
              sessions will be signed out and your profile will be removed.
            </p>

            {deleteError && (
              <div className="mt-3 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
                {deleteError}
              </div>
            )}

            <form onSubmit={handleDeleteAccount} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-foreground">
                  Confirm your password
                </label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground">
                  Type <span className="font-mono font-bold">DELETE</span> to
                  confirm
                </label>
                <input
                  type="text"
                  required
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={deleteBusy}
                  onClick={() => setDeleteOpen(false)}
                  className="rounded-lg border border-border bg-surface-muted px-4 py-2 text-xs font-medium text-foreground"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deleteBusy || deleteConfirmText !== "DELETE"}
                  className="rounded-lg bg-danger px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                >
                  {deleteBusy ? "Deleting..." : "Permanently Delete"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
