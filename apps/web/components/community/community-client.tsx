"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

interface CommunityAuthor {
  id: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
}

interface CommunityPostItem {
  id: string;
  postType: string;
  title: string;
  content: string;
  topicCategory: string;
  tags: string[];
  difficulty: string | null;
  problemSlug: string | null;
  codeSnippet: string | null;
  codeLanguage: string | null;
  bruteApproach: string | null;
  optimizedApproach: string | null;
  timeComplexity: string | null;
  spaceComplexity: string | null;
  edgeCases: string | null;
  likesCount: number;
  commentsCount: number;
  likedByMe: boolean;
  isOwner: boolean;
  createdAt: string;
  author: CommunityAuthor;
}

interface CommunityCommentItem {
  id: string;
  postId: string;
  parentId: string | null;
  content: string;
  isAccepted: boolean;
  likesCount: number;
  likedByMe: boolean;
  isOwner: boolean;
  createdAt: string;
  author: CommunityAuthor;
}

interface NetworkUser {
  id: string;
  displayName: string;
  username: string;
  avatarUrl?: string | null;
  headlineRole?: string | null;
  isFollowing?: boolean;
}

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  (process.env.NODE_ENV === "development"
    ? "http://localhost:4000/api/v1"
    : "")
).replace(/\/+$/, "");

const TOPICS = [
  "All",
  "Data Structures",
  "Algorithms",
  "Dynamic Programming",
  "Graphs",
  "Competitive Programming",
  "Interview Preparation",
  "C++",
  "Python",
  "Java",
  "System Design",
  "Career and Placement",
];

export function CommunityClient() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [mainView, setMainView] = useState<"feed" | "network">("feed");
  const [feedTab, setFeedTab] = useState<
    "latest" | "trending" | "following" | "problem_discussion" | "contest"
  >("latest");
  const [topic, setTopic] = useState("All");
  const [search, setSearch] = useState("");
  const [posts, setPosts] = useState<CommunityPostItem[]>([]);

  // Create Post form
  const [composerOpen, setComposerOpen] = useState(false);
  const [postType, setPostType] = useState("TEXT");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [postTopic, setPostTopic] = useState("Algorithms");
  const [problemSlug, setProblemSlug] = useState("");
  const [codeSnippet, setCodeSnippet] = useState("");
  const [timeComplexity, setTimeComplexity] = useState("");
  const [spaceComplexity, setSpaceComplexity] = useState("");

  // Comments Drawer
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(
    null,
  );
  const [comments, setComments] = useState<CommunityCommentItem[]>([]);
  const [commentText, setCommentText] = useState("");
  const [replyToId, setReplyToId] = useState<string | null>(null);

  // Network
  const [network, setNetwork] = useState<{
    following: NetworkUser[];
    followers: NetworkUser[];
    discover: NetworkUser[];
  } | null>(null);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        tab: feedTab,
        topic,
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      const res = await fetch(`${API_BASE}/community-hub/feed?${params}`, {
        credentials: "include",
        cache: "no-store",
      });
      const raw = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          raw?.error?.message ||
            raw?.message ||
            "Please sign in to access the Community.",
        );
      }
      const payload = raw?.data ?? raw;
      setPosts(Array.isArray(payload.posts) ? payload.posts : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load community feed.",
      );
    } finally {
      setLoading(false);
    }
  }, [feedTab, topic, search]);

  const loadNetwork = useCallback(async () => {
    const res = await fetch(`${API_BASE}/community-hub/network`, {
      credentials: "include",
    });
    if (res.ok) {
      const raw = await res.json();
      setNetwork(raw?.data ?? raw);
    }
  }, []);

  useEffect(() => {
    void loadFeed();
    void loadNetwork();
  }, [loadFeed, loadNetwork]);

  const loadCommentsFor = async (postId: string) => {
    setOpenCommentsPostId(postId);
    const res = await fetch(
      `${API_BASE}/community-hub/posts/${postId}/comments`,
      { credentials: "include" },
    );
    if (res.ok) {
      const raw = await res.json();
      setComments(Array.isArray(raw?.data ?? raw) ? raw?.data ?? raw : []);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/community-hub/posts`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postType,
          title,
          content,
          topicCategory: postTopic,
          problemSlug: problemSlug || undefined,
          codeSnippet: codeSnippet || undefined,
          timeComplexity: timeComplexity || undefined,
          spaceComplexity: spaceComplexity || undefined,
        }),
      });
      const raw = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(raw?.error?.message || raw?.message || "Post failed.");
      }
      setComposerOpen(false);
      setTitle("");
      setContent("");
      setCodeSnippet("");
      setNotice("Post published to Community!");
      await loadFeed();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create post.");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleLike = async (postId: string) => {
    const res = await fetch(`${API_BASE}/community-hub/posts/${postId}/like`, {
      method: "POST",
      credentials: "include",
    });
    if (res.ok) {
      await loadFeed();
    }
  };

  const handleAddComment = async (postId: string) => {
    if (!commentText.trim()) return;
    const res = await fetch(
      `${API_BASE}/community-hub/posts/${postId}/comments`,
      {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: commentText,
          parentId: replyToId || undefined,
        }),
      },
    );
    if (res.ok) {
      setCommentText("");
      setReplyToId(null);
      await loadCommentsFor(postId);
      await loadFeed();
    }
  };

  const handleReportPost = async (postId: string) => {
    const reason = window.prompt("Reason for reporting this post (min 5 chars):");
    if (!reason || reason.trim().length < 5) return;
    const res = await fetch(`${API_BASE}/community-hub/reports`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "POST",
        targetId: postId,
        reason: reason.trim(),
      }),
    });
    if (res.ok) {
      setNotice("Report submitted for moderator review.");
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            SkillDrillCode Community
          </h1>
          <p className="mt-1 text-sm text-muted">
            Share problem-solving approaches, DSA discussions, contest experiences, and connect with peers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/study-groups"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground"
          >
            Study Groups
          </Link>
          <button
            type="button"
            onClick={() => setMainView(mainView === "feed" ? "network" : "feed")}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground"
          >
            {mainView === "feed" ? "Followers & Network" : "Back to Feed"}
          </button>
          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground"
          >
            {composerOpen ? "Close Composer" : "+ Create Post"}
          </button>
        </div>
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

      {composerOpen && (
        <form
          onSubmit={handleCreatePost}
          className="rounded-xl border border-border bg-surface p-5 space-y-3"
        >
          <h2 className="text-sm font-semibold text-foreground">
            Create Community Post
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              value={postType}
              onChange={(e) => setPostType(e.target.value)}
              className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground"
            >
              <option value="TEXT">General Post / Tip</option>
              <option value="DSA_QUESTION">DSA Question</option>
              <option value="PROBLEM_DISCUSSION">Problem Discussion</option>
              <option value="CONTEST_EXPERIENCE">Contest Experience</option>
            </select>
            <select
              value={postTopic}
              onChange={(e) => setPostTopic(e.target.value)}
              className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground"
            >
              {TOPICS.filter((t) => t !== "All").map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Problem slug (optional)"
              value={problemSlug}
              onChange={(e) => setProblemSlug(e.target.value)}
              className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground"
            />
          </div>
          <input
            type="text"
            required
            placeholder="Post title..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
          />
          <textarea
            rows={3}
            required
            placeholder="Share your approach, question, or learning insight..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
          />
          {postType === "PROBLEM_DISCUSSION" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Time Complexity (e.g. O(n log n))"
                value={timeComplexity}
                onChange={(e) => setTimeComplexity(e.target.value)}
                className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground"
              />
              <input
                type="text"
                placeholder="Space Complexity (e.g. O(n))"
                value={spaceComplexity}
                onChange={(e) => setSpaceComplexity(e.target.value)}
                className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground"
              />
            </div>
          )}
          <textarea
            rows={3}
            placeholder="Optional code snippet..."
            value={codeSnippet}
            onChange={(e) => setCodeSnippet(e.target.value)}
            className="w-full rounded-lg border border-border bg-surface-muted p-3 font-mono text-xs text-foreground"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground"
          >
            {busy ? "Publishing..." : "Publish Post"}
          </button>
        </form>
      )}

      {mainView === "network" && network && (
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-xl border border-border bg-surface p-5 space-y-3">
            <h2 className="text-sm font-semibold text-foreground">
              Discover Programmers
            </h2>
            {network.discover.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between rounded-lg border border-border bg-surface-muted p-3 text-xs"
              >
                <Link href={`/profile/${u.username}`} className="hover:underline">
                  <p className="font-semibold text-foreground">
                    {u.displayName}
                  </p>
                  <p className="text-muted">@{u.username}</p>
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    void fetch(`${API_BASE}/community-hub/follow/${u.id}`, {
                      method: "POST",
                      credentials: "include",
                    }).then(() => loadNetwork())
                  }
                  className={`rounded-lg px-3 py-1.5 font-semibold ${
                    u.isFollowing
                      ? "border border-border bg-surface text-foreground"
                      : "bg-accent text-accent-foreground"
                  }`}
                >
                  {u.isFollowing ? "Following" : "Follow"}
                </button>
              </div>
            ))}
          </section>

          <section className="rounded-xl border border-border bg-surface p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Following ({network.following.length})
              </h2>
              <div className="mt-2 space-y-1.5 text-xs">
                {network.following.length === 0 ? (
                  <p className="text-muted">Not following anyone yet.</p>
                ) : (
                  network.following.map((u) => (
                    <Link
                      key={u.id}
                      href={`/profile/${u.username}`}
                      className="block rounded border border-border bg-surface-muted px-3 py-2 text-foreground"
                    >
                      {u.displayName} (@{u.username})
                    </Link>
                  ))
                )}
              </div>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Followers ({network.followers.length})
              </h2>
              <div className="mt-2 space-y-1.5 text-xs">
                {network.followers.length === 0 ? (
                  <p className="text-muted">No followers yet.</p>
                ) : (
                  network.followers.map((u) => (
                    <Link
                      key={u.id}
                      href={`/profile/${u.username}`}
                      className="block rounded border border-border bg-surface-muted px-3 py-2 text-foreground"
                    >
                      {u.displayName} (@{u.username})
                    </Link>
                  ))
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {mainView === "feed" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <aside className="space-y-3 lg:col-span-3">
            <div className="rounded-xl border border-border bg-surface p-4 space-y-2">
              <p className="text-xs font-semibold text-foreground">
                Topic Communities
              </p>
              <div className="flex flex-wrap gap-1.5 lg:flex-col">
                {TOPICS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTopic(t)}
                    className={`rounded-lg px-3 py-1.5 text-left text-xs font-medium ${
                      topic === t
                        ? "bg-accent text-accent-foreground"
                        : "bg-surface-muted text-muted hover:text-foreground"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </aside>

          <main className="space-y-4 lg:col-span-9">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["latest", "Latest"],
                    ["trending", "Trending"],
                    ["following", "Following"],
                    ["problem_discussion", "Problem Discussions"],
                    ["contest", "Contests"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFeedTab(id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      feedTab === id
                        ? "bg-accent text-accent-foreground"
                        : "bg-surface-muted text-muted hover:text-foreground"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <input
                type="search"
                placeholder="Search posts..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground"
              />
            </div>

            {loading ? (
              <div className="h-64 animate-pulse rounded-xl border border-border bg-surface" />
            ) : posts.length === 0 ? (
              <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">
                No posts in this feed yet. Be the first to start a discussion!
              </div>
            ) : (
              <div className="space-y-4">
                {posts.map((post) => (
                  <article
                    key={post.id}
                    className="rounded-xl border border-border bg-surface p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        href={`/profile/${post.author.username}`}
                        className="flex items-center gap-2.5 text-xs"
                      >
                        <div className="grid size-8 place-items-center rounded-full bg-accent-soft font-bold text-accent">
                          {post.author.displayName.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold text-foreground hover:underline">
                            {post.author.displayName}
                          </p>
                          <p className="text-muted">
                            @{post.author.username} •{" "}
                            {new Date(post.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </Link>
                      <span className="rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-[11px] font-medium text-accent">
                        {post.topicCategory}
                      </span>
                    </div>

                    <h3 className="text-base font-semibold text-foreground">
                      {post.title}
                    </h3>
                    <p className="whitespace-pre-wrap text-sm text-muted">
                      {post.content}
                    </p>

                    {(post.timeComplexity || post.spaceComplexity) && (
                      <div className="flex flex-wrap gap-3 text-xs text-foreground">
                        {post.timeComplexity && (
                          <span>Time: {post.timeComplexity}</span>
                        )}
                        {post.spaceComplexity && (
                          <span>Space: {post.spaceComplexity}</span>
                        )}
                      </div>
                    )}

                    {post.codeSnippet && (
                      <pre className="overflow-x-auto rounded-lg border border-border bg-surface-muted p-3 font-mono text-xs text-foreground">
                        {post.codeSnippet}
                      </pre>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-xs">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => void handleToggleLike(post.id)}
                          className={`rounded-lg border px-3 py-1 font-medium ${
                            post.likedByMe
                              ? "border-accent bg-accent-soft text-accent"
                              : "border-border bg-surface-muted text-foreground"
                          }`}
                        >
                          Like ({post.likesCount})
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            openCommentsPostId === post.id
                              ? setOpenCommentsPostId(null)
                              : void loadCommentsFor(post.id)
                          }
                          className="rounded-lg border border-border bg-surface-muted px-3 py-1 font-medium text-foreground"
                        >
                          Comments ({post.commentsCount})
                        </button>
                        {post.problemSlug && (
                          <Link
                            href={`/problems/${post.problemSlug}`}
                            className="text-accent hover:underline"
                          >
                            Open Problem →
                          </Link>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => void handleReportPost(post.id)}
                          className="text-muted hover:text-danger"
                        >
                          Report
                        </button>
                        {post.isOwner && (
                          <button
                            type="button"
                            onClick={() =>
                              void fetch(
                                `${API_BASE}/community-hub/posts/${post.id}`,
                                { method: "DELETE", credentials: "include" },
                              ).then(() => loadFeed())
                            }
                            className="text-danger hover:underline"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>

                    {openCommentsPostId === post.id && (
                      <div className="mt-3 space-y-3 border-t border-border pt-3">
                        <div className="space-y-2">
                          {comments.map((c) => (
                            <div
                              key={c.id}
                              className={`rounded-lg border p-3 text-xs ${
                                c.parentId ? "ml-6" : ""
                              } ${
                                c.isAccepted
                                  ? "border-success/50 bg-success/10"
                                  : "border-border bg-surface-muted"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-foreground">
                                  {c.author.displayName} (@{c.author.username})
                                  {c.isAccepted && (
                                    <span className="ml-2 text-success">
                                      ✓ Accepted
                                    </span>
                                  )}
                                </span>
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setReplyToId(c.id)}
                                    className="text-accent hover:underline"
                                  >
                                    Reply
                                  </button>
                                  {post.isOwner && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void fetch(
                                          `${API_BASE}/community-hub/comments/${c.id}/accept`,
                                          {
                                            method: "POST",
                                            credentials: "include",
                                          },
                                        ).then(() => loadCommentsFor(post.id))
                                      }
                                      className="text-success hover:underline"
                                    >
                                      Accept
                                    </button>
                                  )}
                                  {c.isOwner && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void fetch(
                                          `${API_BASE}/community-hub/comments/${c.id}`,
                                          {
                                            method: "DELETE",
                                            credentials: "include",
                                          },
                                        ).then(() => {
                                          void loadCommentsFor(post.id);
                                          void loadFeed();
                                        })
                                      }
                                      className="text-danger hover:underline"
                                    >
                                      Delete
                                    </button>
                                  )}
                                </div>
                              </div>
                              <p className="mt-1 text-foreground">{c.content}</p>
                            </div>
                          ))}
                        </div>

                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder={
                              replyToId
                                ? "Write a reply..."
                                : "Write a comment..."
                            }
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            className="w-full rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground"
                          />
                          <button
                            type="button"
                            onClick={() => void handleAddComment(post.id)}
                            className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground"
                          >
                            Send
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </main>
        </div>
      )}
    </div>
  );
}
