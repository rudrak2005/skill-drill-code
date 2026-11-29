"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

interface BookmarkItem {
  id: string;
  problemId: string;
  problemSlug: string;
  problemTitle: string;
  difficulty: string;
  topics: Array<{ slug: string; name: string }>;
  platform: string;
  note: string;
  revisionStatus: "TO_SOLVE" | "IN_PROGRESS" | "NEEDS_REVISION" | "COMPLETED";
  actualStatus: "Solved" | "Attempted" | "Unsolved";
  lastAttemptedAt: string | null;
  collectionIds: string[];
  createdAt: string;
  updatedAt: string;
}

interface CollectionItem {
  id: string;
  name: string;
  description: string;
  isPublic: boolean;
  itemsCount: number;
  updatedAt: string;
}

interface BookmarksDashboard {
  summary: {
    totalBookmarked: number;
    solvedCount: number;
    attemptedCount: number;
    unsolvedCount: number;
    collectionsCount: number;
  };
  collections: CollectionItem[];
  bookmarks: BookmarkItem[];
}

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  (process.env.NODE_ENV === "development"
    ? "http://localhost:4000/api/v1"
    : "")
).replace(/\/+$/, "");

export function BookmarksClient() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [data, setData] = useState<BookmarksDashboard | null>(null);

  const [quickSlug, setQuickSlug] = useState("");
  const [newColName, setNewColName] = useState("");
  const [newColDesc, setNewColDesc] = useState("");
  const [newColPublic, setNewColPublic] = useState(false);
  const [renamingColId, setRenamingColId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const [search, setSearch] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("All");
  const [topicFilter, setTopicFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [collectionFilter, setCollectionFilter] = useState("All");
  const [sortBy, setSortBy] = useState<
    "recent" | "difficulty" | "alpha" | "attempted"
  >("recent");
  const [visibleCount, setVisibleCount] = useState(12);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/bookmarks`, {
        credentials: "include",
        cache: "no-store",
      });
      const raw = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          raw?.error?.message ||
            raw?.message ||
            "Please sign in to access your Bookmarks.",
        );
      }
      setData((raw?.data ?? raw) as BookmarksDashboard);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load bookmarks.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const allTopics = useMemo(() => {
    const names = new Set<string>();
    for (const bm of data?.bookmarks ?? []) {
      for (const t of bm.topics) names.add(t.name);
    }
    return ["All", ...Array.from(names).sort()];
  }, [data?.bookmarks]);

  const filteredBookmarks = useMemo(() => {
    const list = (data?.bookmarks ?? []).filter((bm) => {
      if (
        search.trim() &&
        !bm.problemTitle.toLowerCase().includes(search.trim().toLowerCase())
      ) {
        return false;
      }
      if (difficultyFilter !== "All" && bm.difficulty !== difficultyFilter) {
        return false;
      }
      if (
        topicFilter !== "All" &&
        !bm.topics.some((t) => t.name === topicFilter)
      ) {
        return false;
      }
      if (statusFilter !== "All" && bm.actualStatus !== statusFilter) {
        return false;
      }
      if (
        collectionFilter !== "All" &&
        !bm.collectionIds.includes(collectionFilter)
      ) {
        return false;
      }
      return true;
    });

    const diffOrder: Record<string, number> = {
      ROOKIE: 1,
      CORE: 2,
      ELITE: 3,
      APEX: 4,
      QUANTUM: 5,
      MINDBEND: 6,
    };

    return [...list].sort((a, b) => {
      if (sortBy === "alpha") {
        return a.problemTitle.localeCompare(b.problemTitle);
      }
      if (sortBy === "difficulty") {
        return (
          (diffOrder[a.difficulty] ?? 99) - (diffOrder[b.difficulty] ?? 99)
        );
      }
      if (sortBy === "attempted") {
        const ta = a.lastAttemptedAt ? new Date(a.lastAttemptedAt).getTime() : 0;
        const tb = b.lastAttemptedAt ? new Date(b.lastAttemptedAt).getTime() : 0;
        return tb - ta;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [
    data?.bookmarks,
    search,
    difficultyFilter,
    topicFilter,
    statusFilter,
    collectionFilter,
    sortBy,
  ]);

  const apiAction = async (
    url: string,
    method: string,
    body?: unknown,
    msg?: string,
  ) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE}${url}`, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
      const raw = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          raw?.error?.message || raw?.message || "Bookmark action failed.",
        );
      }
      if (msg) setNotice(msg);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-6">
        <div className="h-24 animate-pulse rounded-xl border border-border bg-surface" />
        <div className="h-80 animate-pulse rounded-xl border border-border bg-surface" />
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
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Bookmarks &amp; Revision Collections
          </h1>
          <p className="mt-1 text-sm text-muted">
            Organize saved problems into collections, attach private notes, and track real solving status.
          </p>
        </div>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!quickSlug.trim()) return;
            void apiAction(
              "/bookmarks",
              "POST",
              { problemSlug: quickSlug.trim() },
              "Problem bookmarked.",
            ).then(() => setQuickSlug(""));
          }}
        >
          <input
            type="text"
            value={quickSlug}
            onChange={(e) => setQuickSlug(e.target.value)}
            placeholder="Problem slug (e.g. sum-two-values)"
            className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground outline-none focus:border-accent"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-foreground"
          >
            + Bookmark
          </button>
        </form>
      </header>

      {error && (
        <div className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-2.5 text-xs text-danger">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-success/40 bg-success/10 px-4 py-2.5 text-xs text-success">
          {notice}
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-border bg-surface p-3.5">
          <p className="text-xs text-muted">Total Bookmarked</p>
          <p className="mt-1 text-xl font-bold text-foreground">
            {data.summary.totalBookmarked}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-3.5">
          <p className="text-xs text-muted">Solved</p>
          <p className="mt-1 text-xl font-bold text-success">
            {data.summary.solvedCount}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-3.5">
          <p className="text-xs text-muted">Attempted</p>
          <p className="mt-1 text-xl font-bold text-warning">
            {data.summary.attemptedCount}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-3.5">
          <p className="text-xs text-muted">Unsolved</p>
          <p className="mt-1 text-xl font-bold text-foreground">
            {data.summary.unsolvedCount}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-3.5">
          <p className="text-xs text-muted">Collections</p>
          <p className="mt-1 text-xl font-bold text-accent">
            {data.summary.collectionsCount}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Collections Sidebar */}
        <aside className="space-y-4 lg:col-span-4">
          <section className="rounded-xl border border-border bg-surface p-4 space-y-3">
            <h2 className="text-sm font-semibold text-foreground">
              Collections
            </h2>
            <button
              type="button"
              onClick={() => setCollectionFilter("All")}
              className={`w-full rounded-lg border px-3 py-2 text-left text-xs font-medium ${
                collectionFilter === "All"
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-border bg-surface-muted text-foreground"
              }`}
            >
              All Bookmarks ({data.summary.totalBookmarked})
            </button>

            <div className="space-y-2">
              {data.collections.map((col) => (
                <div
                  key={col.id}
                  className={`rounded-lg border p-2.5 text-xs ${
                    collectionFilter === col.id
                      ? "border-accent bg-accent-soft/40"
                      : "border-border bg-surface-muted"
                  }`}
                >
                  {renamingColId === col.id ? (
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        className="w-full rounded border border-border bg-surface px-2 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void apiAction(
                            `/bookmarks/collections/${col.id}`,
                            "PATCH",
                            { name: renameText },
                            "Collection renamed.",
                          ).then(() => setRenamingColId(null))
                        }
                        className="rounded bg-accent px-2 text-accent-foreground"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setCollectionFilter(col.id)}
                        className="text-left"
                      >
                        <p className="font-semibold text-foreground">
                          {col.name} ({col.itemsCount})
                        </p>
                        {col.description && (
                          <p className="text-[11px] text-muted">
                            {col.description}
                          </p>
                        )}
                      </button>
                      <div className="flex gap-1.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingColId(col.id);
                            setRenameText(col.name);
                          }}
                          className="text-accent hover:underline"
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void apiAction(
                              `/bookmarks/collections/${col.id}`,
                              "DELETE",
                              undefined,
                              "Collection deleted.",
                            )
                          }
                          className="text-danger hover:underline"
                        >
                          Del
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <form
              className="space-y-2 border-t border-border pt-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newColName.trim()) return;
                void apiAction(
                  "/bookmarks/collections",
                  "POST",
                  {
                    name: newColName,
                    description: newColDesc,
                    isPublic: newColPublic,
                  },
                  "Collection created.",
                ).then(() => {
                  setNewColName("");
                  setNewColDesc("");
                });
              }}
            >
              <p className="text-xs font-semibold text-foreground">
                New Collection
              </p>
              <input
                type="text"
                placeholder="e.g. Interview Preparation"
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground"
              />
              <input
                type="text"
                placeholder="Description (optional)"
                value={newColDesc}
                onChange={(e) => setNewColDesc(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground"
              />
              <label className="flex items-center gap-2 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={newColPublic}
                  onChange={(e) => setNewColPublic(e.target.checked)}
                />
                Public collection
              </label>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-accent-foreground"
              >
                Create Collection
              </button>
            </form>
          </section>
        </aside>

        {/* Bookmarked Problems List */}
        <main className="space-y-4 lg:col-span-8">
          <div className="grid gap-2.5 rounded-xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-5">
            <input
              type="search"
              placeholder="Search title..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground lg:col-span-2"
            />
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 text-xs text-foreground"
            >
              <option value="All">All Difficulties</option>
              <option value="ROOKIE">ROOKIE</option>
              <option value="CORE">CORE</option>
              <option value="ELITE">ELITE</option>
              <option value="APEX">APEX</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 text-xs text-foreground"
            >
              <option value="All">All Statuses</option>
              <option value="Solved">Solved</option>
              <option value="Attempted">Attempted</option>
              <option value="Unsolved">Unsolved</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 text-xs text-foreground"
            >
              <option value="recent">Recent</option>
              <option value="difficulty">Difficulty</option>
              <option value="alpha">A–Z</option>
              <option value="attempted">Last Attempted</option>
            </select>
            <select
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              className="rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 text-xs text-foreground sm:col-span-2 lg:col-span-5"
            >
              {allTopics.map((t) => (
                <option key={t} value={t}>
                  Topic: {t}
                </option>
              ))}
            </select>
          </div>

          {filteredBookmarks.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface p-8 text-center">
              <p className="text-sm font-semibold text-foreground">
                No bookmarked problems found
              </p>
              <p className="mt-1 text-xs text-muted">
                Add a problem slug above or browse Problems to save challenges for revision.
              </p>
              <Link
                href="/problems"
                className="mt-4 inline-block rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground"
              >
                Browse Problems
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredBookmarks.slice(0, visibleCount).map((bm) => (
                <div
                  key={bm.id}
                  className="rounded-xl border border-border bg-surface p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/problems/${bm.problemSlug}`}
                          className="text-base font-semibold text-foreground hover:text-accent"
                        >
                          {bm.problemTitle}
                        </Link>
                        <span className="rounded border border-border bg-surface-muted px-2 py-0.5 text-[10px] font-semibold">
                          {bm.difficulty}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                            bm.actualStatus === "Solved"
                              ? "bg-success/15 text-success"
                              : bm.actualStatus === "Attempted"
                                ? "bg-warning/15 text-warning"
                                : "bg-surface-muted text-muted"
                          }`}
                        >
                          {bm.actualStatus}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        {bm.platform} • Saved{" "}
                        {new Date(bm.createdAt).toLocaleDateString()} •{" "}
                        {bm.topics.map((t) => t.name).join(", ") || "Algorithms"}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Revision label"
                        value={bm.revisionStatus}
                        onChange={(e) =>
                          void apiAction(
                            `/bookmarks/${bm.id}`,
                            "PATCH",
                            { revisionStatus: e.target.value },
                            "Revision status updated.",
                          )
                        }
                        className="rounded-lg border border-border bg-surface-muted px-2 py-1 text-xs text-foreground"
                      >
                        <option value="TO_SOLVE">To Solve</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="NEEDS_REVISION">Needs Revision</option>
                        <option value="COMPLETED">Completed</option>
                      </select>
                      <Link
                        href={`/problems/${bm.problemSlug}`}
                        className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground"
                      >
                        Open
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          void apiAction(
                            `/bookmarks/${bm.problemSlug}`,
                            "DELETE",
                            undefined,
                            "Bookmark removed.",
                          )
                        }
                        className="rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 text-xs text-danger"
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  {/* Collections assignment */}
                  {data.collections.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-muted">Collections:</span>
                      {data.collections.map((col) => {
                        const inCol = bm.collectionIds.includes(col.id);
                        return (
                          <button
                            key={col.id}
                            type="button"
                            onClick={() =>
                              void apiAction(
                                inCol
                                  ? `/bookmarks/collections/${col.id}/items/${bm.id}`
                                  : `/bookmarks/collections/${col.id}/items`,
                                inCol ? "DELETE" : "POST",
                                inCol ? undefined : { bookmarkId: bm.id },
                              )
                            }
                            className={`rounded-full border px-2.5 py-0.5 ${
                              inCol
                                ? "border-accent bg-accent-soft text-accent"
                                : "border-border bg-surface-muted text-muted"
                            }`}
                          >
                            {inCol ? "✓ " : "+ "}
                            {col.name}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Personal Note */}
                  <div className="rounded-lg border border-border bg-surface-muted p-3 text-xs">
                    {editingNoteId === bm.id ? (
                      <div className="space-y-2">
                        <textarea
                          rows={2}
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="Write your private revision note..."
                          className="w-full rounded border border-border bg-surface p-2 text-xs text-foreground"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void apiAction(
                                `/bookmarks/${bm.id}`,
                                "PATCH",
                                { note: noteDraft },
                                "Note saved.",
                              ).then(() => setEditingNoteId(null))
                            }
                            className="rounded bg-accent px-3 py-1 text-accent-foreground"
                          >
                            Save Note
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingNoteId(null)}
                            className="rounded border border-border px-3 py-1"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-muted">
                          <strong className="text-foreground">Note: </strong>
                          {bm.note || "No personal note yet."}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(bm.id);
                            setNoteDraft(bm.note);
                          }}
                          className="shrink-0 text-accent hover:underline"
                        >
                          {bm.note ? "Edit Note" : "Add Note"}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {filteredBookmarks.length > visibleCount && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((v) => v + 12)}
                  className="rounded-lg border border-border bg-surface px-4 py-2 text-xs font-medium text-foreground"
                >
                  Load More ({filteredBookmarks.length - visibleCount} remaining)
                </button>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
