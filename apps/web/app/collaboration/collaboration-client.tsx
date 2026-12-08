"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { VideoCallPanel } from "../../components/video/video-call-panel";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface CollaborationParticipant {
  userId: string;
  displayName: string;
  role: "HOST" | "EDITOR" | "VIEWER";
  cursorLine: number;
  cursorCol: number;
  activeFilePath: string;
  lastSeenAt: string;
}

interface CollaborationHistoryEntry {
  revision: number;
  author: string;
  summary: string;
  contentSnapshot: string;
  createdAt: string;
}

interface CollaborationComment {
  id: string;
  line: number;
  author: string;
  body: string;
  resolved: boolean;
  createdAt: string;
}

interface CollaborationSession {
  id: string;
  workspaceId: string;
  hostUserId: string;
  roomCode: string;
  activeFilePath: string;
  sharedContent: string;
  revision: number;
  participantsJson: CollaborationParticipant[];
  historyJson?: CollaborationHistoryEntry[] | null;
  commentsJson?: CollaborationComment[] | null;
  status: string;
}

interface WorkspaceSummary {
  id: string;
  name: string;
}

export function CollaborationClient() {
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [selectedWsId, setSelectedWsId] = useState("");
  const [roomInput, setRoomInput] = useState("");
  const [session, setSession] = useState<CollaborationSession | null>(null);
  const [content, setContent] = useState("");
  const [baseRevision, setBaseRevision] = useState(1);
  const [cursorLine, setCursorLine] = useState(1);
  const [cursorCol, setCursorCol] = useState(1);
  const [autoSync, setAutoSync] = useState(true);
  const [connState, setConnState] = useState<"CONNECTED" | "RECONNECTING">("CONNECTED");
  const [conflictState, setConflictState] = useState<{
    reason: string;
    serverRevision: number;
    serverContent: string;
  } | null>(null);
  const [sideTab, setSideTab] = useState<"presence" | "history" | "comments">(
    "presence",
  );
  const [commentLine, setCommentLine] = useState(1);
  const [commentBody, setCommentBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const dirtyRef = useRef(false);

  const loadWorkspaces = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/workspaces`, {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(
          `Sign in to start or join a live collaboration room (${res.status})`,
        );
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      const list: WorkspaceSummary[] = Array.isArray(payload?.workspaces)
        ? payload.workspaces
        : [];
      setWorkspaces(list);
      if (list.length > 0) setSelectedWsId(list[0].id);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load workspaces.");
    }
  }, []);

  useEffect(() => {
    void loadWorkspaces();
  }, [loadWorkspaces]);

  // Auto-poll state & detect disconnects
  useEffect(() => {
    if (!session || session.status !== "ACTIVE" || !autoSync) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/collaboration/sessions/${session.id}`,
          { credentials: "include" },
        );
        if (!res.ok) {
          setConnState("RECONNECTING");
          return;
        }
        setConnState("CONNECTED");
        const raw = await res.json();
        const payload = raw?.data ?? raw;
        const remote: CollaborationSession | undefined = payload?.session;
        if (remote) {
          setSession(remote);
          if (!dirtyRef.current && remote.revision > session.revision) {
            setContent(remote.sharedContent);
            setBaseRevision(remote.revision);
          }
        }
      } catch {
        setConnState("RECONNECTING");
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [session, autoSync]);

  const applyLoadedSession = (s: CollaborationSession) => {
    setSession(s);
    setContent(s.sharedContent);
    setBaseRevision(s.revision);
    dirtyRef.current = false;
    setConflictState(null);
    setConnState("CONNECTED");
  };

  const handleStartSession = async () => {
    if (!selectedWsId || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/collaboration/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ workspaceId: selectedWsId }),
      });
      if (!res.ok) throw new Error(`Failed to start room (${res.status})`);
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.session) {
        applyLoadedSession(payload.session);
        setNotice(`Live room ${payload.session.roomCode} ready.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start room.");
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomInput.trim() || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/collaboration/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ roomCode: roomInput.trim() }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.message ?? `Could not join room (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.session) {
        applyLoadedSession(payload.session);
        setNotice(`Joined room ${payload.session.roomCode} as ${payload.role}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to join room.");
    } finally {
      setBusy(false);
    }
  };

  const handleSyncNow = async (
    conflictStrategy: "REJECT_ON_CONFLICT" | "FORCE_OVERWRITE" | "KEEP_REMOTE" = "REJECT_ON_CONFLICT",
  ) => {
    if (!session || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/collaboration/sessions/${session.id}/sync`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            content,
            cursorLine,
            cursorCol,
            activeFilePath: session.activeFilePath,
            baseRevision,
            conflictStrategy,
          }),
        },
      );
      if (!res.ok) throw new Error(`Sync failed (${res.status})`);
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.conflict) {
        setConflictState({
          reason: payload.conflictReason ?? "Remote edits conflict with local draft.",
          serverRevision: payload.serverRevision,
          serverContent: payload.serverContent,
        });
        if (payload.session) setSession(payload.session);
        return;
      }
      if (payload?.session) {
        applyLoadedSession(payload.session);
        setNotice(
          `Synced Rev #${payload.session.revision} (Ln ${cursorLine}, Col ${cursorCol}).`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sync failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleReconnect = async () => {
    if (!session || busy) return;
    setBusy(true);
    setConnState("RECONNECTING");
    try {
      const res = await fetch(
        `${API_BASE_URL}/collaboration/sessions/${session.id}/reconnect`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ lastKnownRevision: baseRevision }),
        },
      );
      if (!res.ok) throw new Error(`Reconnect failed (${res.status})`);
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.session) {
        applyLoadedSession(payload.session);
        setNotice(`Reconnected and resynced at Rev #${payload.session.revision}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reconnect failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !commentBody.trim() || busy) return;
    setBusy(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/collaboration/sessions/${session.id}/comments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ line: commentLine, body: commentBody }),
        },
      );
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.session) setSession(payload.session);
      setCommentBody("");
      setSideTab("comments");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleResolve = async (commentId: string) => {
    if (!session) return;
    const res = await fetch(
      `${API_BASE_URL}/collaboration/sessions/${session.id}/comments/${commentId}/resolve`,
      { method: "POST", credentials: "include" },
    );
    const raw = await res.json();
    const payload = raw?.data ?? raw;
    if (payload?.session) setSession(payload.session);
  };

  const updateCursorFromTextarea = (el: HTMLTextAreaElement) => {
    const pos = el.selectionStart ?? 0;
    const before = el.value.slice(0, pos);
    const lines = before.split("\n");
    setCursorLine(lines.length);
    setCursorCol((lines[lines.length - 1]?.length ?? 0) + 1);
    setCommentLine(lines.length);
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Live Collaboration Room
          </h1>
          <p className="mt-1 text-sm text-muted">
            Shared editor with live presence, cursors, reconnect recovery,
            conflict resolution, revision history, and inline comments.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/workspace"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            Workspace IDE
          </Link>
        </div>
      </header>

      {/* Start or Join Room */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-surface p-4 md:grid-cols-2">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedWsId}
            onChange={(e) => setSelectedWsId(e.target.value)}
            className="min-w-[180px] flex-1 rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground"
          >
            {workspaces.length === 0 ? (
              <option value="">No workspaces found (create one in Workspace IDE)</option>
            ) : (
              workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))
            )}
          </select>
          <button
            type="button"
            disabled={!selectedWsId || busy}
            onClick={() => void handleStartSession()}
            className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
          >
            Start / Resume Room
          </button>
        </div>

        <form onSubmit={handleJoinRoom} className="flex items-center gap-2">
          <input
            type="text"
            value={roomInput}
            onChange={(e) => setRoomInput(e.target.value)}
            placeholder="Enter Room Code (e.g. AA-7F3K9B)"
            className="flex-1 rounded-lg border border-border bg-surface-muted px-3 py-2 font-mono text-xs text-foreground outline-none focus:border-accent"
          />
          <button
            type="submit"
            disabled={busy || !roomInput.trim()}
            className="rounded-lg border border-border bg-surface-muted px-4 py-2 text-xs font-medium text-foreground hover:bg-surface disabled:opacity-50"
          >
            Join Room
          </button>
        </form>
      </div>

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

      {conflictState && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500 bg-surface-muted p-4 text-xs">
          <div>
            <div className="font-semibold text-foreground">
              Revision Conflict Detected (Server Rev #{conflictState.serverRevision})
            </div>
            <p className="mt-0.5 text-muted">{conflictState.reason}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSyncNow("KEEP_REMOTE")}
              className="rounded-lg border border-border bg-surface px-3 py-1.5 font-medium text-foreground"
            >
              Accept Remote
            </button>
            <button
              type="button"
              onClick={() => void handleSyncNow("FORCE_OVERWRITE")}
              className="rounded-lg bg-accent px-3 py-1.5 font-medium text-white"
            >
              Force Keep Mine
            </button>
          </div>
        </div>
      )}

      {!session ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center">
          <h2 className="text-base font-semibold text-foreground">
            Start or join a live collaboration session
          </h2>
          <p className="mt-1 text-sm text-muted">
            Select a workspace above to create a Room Code, or join with a
            teammate&apos;s Room Code.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <VideoCallPanel
            roomId={`collab-${session.roomCode}`}
            title={`Room ${session.roomCode} — Live Video & Audio`}
          />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Sidebar: Presence, Revision History & Comments */}
          <aside className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 lg:col-span-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <div className="text-xs text-muted">Room {session.roomCode}</div>
                <div className="text-xs font-medium text-foreground">
                  Status: {connState} · Rev #{session.revision}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleReconnect()}
                className="rounded border border-border bg-surface-muted px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface"
              >
                Reconnect
              </button>
            </div>

            <div className="flex gap-1.5">
              {(
                [
                  { key: "presence", label: "Presence" },
                  { key: "history", label: "History" },
                  { key: "comments", label: "Comments" },
                ] as const
              ).map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setSideTab(t.key)}
                  className={`flex-1 rounded-lg border py-1.5 text-xs font-medium transition ${
                    sideTab === t.key
                      ? "border-accent bg-accent text-white"
                      : "border-border bg-surface-muted text-muted hover:text-foreground"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {sideTab === "presence" && (
              <div className="flex flex-col gap-2">
                <label className="flex items-center gap-1.5 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={autoSync}
                    onChange={(e) => setAutoSync(e.target.checked)}
                  />
                  Auto-poll peers every 2s
                </label>
                {(session.participantsJson ?? []).map((p) => (
                  <div
                    key={p.userId}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-medium text-foreground">
                        {p.displayName}
                      </div>
                      <div className="text-[11px] text-muted">{p.role}</div>
                    </div>
                    <span className="rounded border border-border bg-surface px-2 py-0.5 font-mono text-[11px] text-foreground tabular-nums">
                      Ln {p.cursorLine}, Col {p.cursorCol}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {sideTab === "history" && (
              <div className="flex max-h-72 flex-col gap-2 overflow-y-auto">
                {(session.historyJson ?? []).length === 0 ? (
                  <span className="text-xs text-muted">
                    Sync changes to build revision history.
                  </span>
                ) : (
                  session.historyJson!.map((h) => (
                    <div
                      key={h.revision}
                      className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="font-medium text-foreground">
                          Rev #{h.revision} · {h.author}
                        </div>
                        <div className="text-[11px] text-muted">{h.summary}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setContent(h.contentSnapshot);
                          dirtyRef.current = true;
                          setNotice(`Loaded Rev #${h.revision} into editor.`);
                        }}
                        className="rounded border border-border bg-surface px-2 py-1 text-[11px] font-medium text-foreground"
                      >
                        Load
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {sideTab === "comments" && (
              <div className="flex flex-col gap-3">
                <form onSubmit={handleAddComment} className="flex flex-col gap-2">
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      value={commentLine}
                      onChange={(e) => setCommentLine(Number(e.target.value) || 1)}
                      className="w-16 rounded-lg border border-border bg-surface-muted px-2 py-1 text-xs text-foreground tabular-nums"
                    />
                    <input
                      type="text"
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      placeholder="Comment on line..."
                      className="flex-1 rounded-lg border border-border bg-surface-muted px-2.5 py-1 text-xs text-foreground"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy || !commentBody.trim()}
                    className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                  >
                    Add Line Comment
                  </button>
                </form>

                <div className="flex max-h-56 flex-col gap-2 overflow-y-auto">
                  {(session.commentsJson ?? []).map((c) => (
                    <div
                      key={c.id}
                      className="rounded-lg border border-border bg-surface-muted p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between text-[11px] text-muted">
                        <span>
                          Ln {c.line} · {c.author}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleToggleResolve(c.id)}
                          className="underline hover:text-foreground"
                        >
                          {c.resolved ? "Resolved" : "Resolve"}
                        </button>
                      </div>
                      <p
                        className={`mt-1 text-foreground ${
                          c.resolved ? "line-through opacity-60" : ""
                        }`}
                      >
                        {c.body}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>

          {/* Shared Editor */}
          <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-mono font-semibold text-foreground">
                  {session.activeFilePath}
                </span>
                <span className="text-muted tabular-nums">
                  Base Rev #{baseRevision} · Ln {cursorLine}, Col {cursorCol}
                </span>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSyncNow("REJECT_ON_CONFLICT")}
                className="rounded-lg bg-accent px-4 py-1.5 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-50"
              >
                {busy ? "Syncing..." : "Sync & Broadcast"}
              </button>
            </div>

            <textarea
              rows={16}
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                dirtyRef.current = true;
                updateCursorFromTextarea(e.target);
              }}
              onClick={(e) => updateCursorFromTextarea(e.currentTarget)}
              onKeyUp={(e) => updateCursorFromTextarea(e.currentTarget)}
              spellCheck={false}
              className="w-full rounded-lg border border-border bg-surface-muted p-3 font-mono text-xs leading-relaxed text-foreground outline-none focus:border-accent"
            />
          </section>
        </div>
        </div>
      )}
    </div>
  );
}
