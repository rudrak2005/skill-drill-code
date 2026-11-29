"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface ForumReply {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  mentions: string[];
  createdAt: string;
}

interface ForumPostItem {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  body: string;
  tagsJson: string[];
  reactionsJson: { like: string[]; helpful: string[] };
  repliesJson: ForumReply[];
  acceptedReplyId: string | null;
  moderationStatus: string;
  createdAt: string;
}

export function ForumsClient() {
  const [posts, setPosts] = useState<ForumPostItem[]>([]);
  const [tagFilter, setTagFilter] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tagsInput, setTagsInput] = useState("dsa, system-design");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const initialLoadedRef = useRef(false);

  const loadPosts = useCallback(async () => {
    if (!initialLoadedRef.current) {
      setLoading(true);
    }
    try {
      const qs = tagFilter ? `?tag=${encodeURIComponent(tagFilter)}` : "";
      const res = await fetch(`${API_BASE_URL}/community/forums${qs}`, {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(`Sign in to view or post in forums (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      setPosts(Array.isArray(payload?.posts) ? payload.posts : []);
      setError(null);
      initialLoadedRef.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load forums.");
    } finally {
      setLoading(false);
    }
  }, [tagFilter]);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim() || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const tags = tagsInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await fetch(`${API_BASE_URL}/community/forums`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ title, body, tags }),
      });
      if (!res.ok) throw new Error(`Create post failed (${res.status})`);
      setTitle("");
      setBody("");
      setNotice("Discussion published.");
      await loadPosts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create post.");
    } finally {
      setBusy(false);
    }
  };

  const handleReply = async (postId: string) => {
    const text = replyDrafts[postId]?.trim();
    if (!text || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE_URL}/community/forums/${postId}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ body: text }),
      });
      if (res.ok) {
        const raw = await res.json();
        const payload = raw?.data ?? raw;
        if (payload?.post) {
          setPosts((prev) => prev.map((p) => (p.id === postId ? payload.post : p)));
        }
        setReplyDrafts((prev) => ({ ...prev, [postId]: "" }));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleReact = async (postId: string, type: "like" | "helpful") => {
    const res = await fetch(`${API_BASE_URL}/community/forums/${postId}/react`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ type }),
    });
    if (res.ok) {
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.post) {
        setPosts((prev) => prev.map((p) => (p.id === postId ? payload.post : p)));
      }
    }
  };

  const handleAcceptReply = async (postId: string, replyId: string) => {
    const res = await fetch(
      `${API_BASE_URL}/community/forums/${postId}/accept/${replyId}`,
      { method: "POST", credentials: "include" },
    );
    if (res.ok) {
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.post) {
        setPosts((prev) => prev.map((p) => (p.id === postId ? payload.post : p)));
      }
      setNotice("Marked accepted answer.");
    }
  };

  const handleReport = async (postId: string) => {
    const res = await fetch(`${API_BASE_URL}/community/forums/${postId}/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ reason: "Community guideline review" }),
    });
    if (res.ok) {
      setNotice("Post reported for moderation.");
      await loadPosts();
    }
  };

  const handleBlockAuthor = async (authorId: string) => {
    const res = await fetch(`${API_BASE_URL}/community/users/block`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ blockedUserId: authorId }),
    });
    if (res.ok) {
      setNotice("User blocked. Their posts and replies are hidden.");
      await loadPosts();
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Community Forums
          </h1>
          <p className="mt-1 text-sm text-muted">
            Ask questions, reply with @mentions, react, accept best answers,
            report content, or block users.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/study-groups"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            Study Groups
          </Link>
        </div>
      </header>

      <form
        onSubmit={handleCreatePost}
        className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4"
      >
        <h2 className="text-sm font-semibold text-foreground">
          Start a Discussion
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Discussion title..."
            className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent md:col-span-2"
          />
          <input
            type="text"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="Tags (comma-separated)"
            className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
          />
        </div>
        <textarea
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Describe your question or architectural trade-off..."
          className="w-full rounded-lg border border-border bg-surface-muted p-3 text-sm text-foreground outline-none focus:border-accent"
        />
        <div className="flex items-center justify-between gap-2">
          <input
            type="text"
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            placeholder="Filter by tag..."
            className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground outline-none focus:border-accent"
          />
          <button
            type="submit"
            disabled={busy || !title.trim() || !body.trim()}
            className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
          >
            Post Discussion
          </button>
        </div>
      </form>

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

      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
          Loading discussions...
        </div>
      ) : posts.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">
          No discussions match yet. Start the first thread above!
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {posts.map((post) => (
            <article
              key={post.id}
              className="rounded-xl border border-border bg-surface p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-foreground">
                    {post.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-muted">
                    by {post.authorName} · {post.moderationStatus}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {post.tagsJson.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setTagFilter(tag)}
                      className="rounded border border-border bg-surface-muted px-2 py-0.5 text-xs text-muted hover:text-foreground"
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              </div>

              <p className="mt-3 whitespace-pre-wrap text-sm text-foreground">
                {post.body}
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleReact(post.id, "like")}
                    className="rounded border border-border bg-surface-muted px-2.5 py-1 text-foreground tabular-nums"
                  >
                    Like ({post.reactionsJson?.like?.length ?? 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleReact(post.id, "helpful")}
                    className="rounded border border-border bg-surface-muted px-2.5 py-1 text-foreground tabular-nums"
                  >
                    Helpful ({post.reactionsJson?.helpful?.length ?? 0})
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleReport(post.id)}
                    className="text-muted hover:text-foreground"
                  >
                    Report
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleBlockAuthor(post.authorId)}
                    className="text-muted hover:text-foreground"
                  >
                    Block User
                  </button>
                </div>
              </div>

              {/* Replies */}
              <div className="mt-4 flex flex-col gap-2">
                {post.repliesJson.map((rep) => {
                  const isAccepted = post.acceptedReplyId === rep.id;
                  return (
                    <div
                      key={rep.id}
                      className={`rounded-lg border p-3 text-xs ${
                        isAccepted
                          ? "border-emerald-600 bg-surface-muted"
                          : "border-border bg-surface-muted"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-foreground">
                          {rep.authorName}
                          {isAccepted ? " · Accepted Answer" : ""}
                        </span>
                        {!isAccepted && (
                          <button
                            type="button"
                            onClick={() => void handleAcceptReply(post.id, rep.id)}
                            className="underline text-muted hover:text-foreground"
                          >
                            Accept Answer
                          </button>
                        )}
                      </div>
                      <p className="mt-1 text-foreground">{rep.body}</p>
                      {rep.mentions.length > 0 && (
                        <div className="mt-1 text-[11px] text-muted">
                          Mentions: {rep.mentions.map((m) => `@${m}`).join(", ")}
                        </div>
                      )}
                    </div>
                  );
                })}

                <div className="mt-1 flex gap-2">
                  <input
                    type="text"
                    value={replyDrafts[post.id] ?? ""}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({
                        ...prev,
                        [post.id]: e.target.value,
                      }))
                    }
                    placeholder="Write a reply (use @username to mention)..."
                    className="flex-1 rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground outline-none focus:border-accent"
                  />
                  <button
                    type="button"
                    disabled={busy || !replyDrafts[post.id]?.trim()}
                    onClick={() => void handleReply(post.id)}
                    className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                  >
                    Reply
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
