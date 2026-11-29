"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface StudyGroupMember {
  userId: string;
  displayName: string;
  role: "OWNER" | "MEMBER";
  points: number;
  completedChallenges: string[];
}

interface StudyGroupChallenge {
  id: string;
  title: string;
  points: number;
  topic: string;
}

interface StudyGroupItem {
  id: string;
  name: string;
  description: string;
  inviteCode: string;
  roadmapJson: string[];
  challengesJson: StudyGroupChallenge[];
  membersJson: StudyGroupMember[];
  leaderboard: StudyGroupMember[];
  isMember: boolean;
}

export function StudyGroupsClient() {
  const [groups, setGroups] = useState<StudyGroupItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [groupName, setGroupName] = useState("");
  const [groupDesc, setGroupDesc] = useState("");
  const [inviteInput, setInviteInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadGroups = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/community/study-groups`, {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(`Sign in to view or join study groups (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      const list: StudyGroupItem[] = Array.isArray(payload?.groups)
        ? payload.groups
        : [];
      setGroups(list);
      if (list.length > 0 && !selectedId) setSelectedId(list[0].id);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load study groups.");
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void loadGroups();
  }, [loadGroups]);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim() || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/community/study-groups`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: groupName, description: groupDesc }),
      });
      if (!res.ok) throw new Error(`Create failed (${res.status})`);
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.group) {
        setSelectedId(payload.group.id);
        setGroupName("");
        setGroupDesc("");
        setNotice(`Created group "${payload.group.name}" (Invite: ${payload.group.inviteCode}).`);
        await loadGroups();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create group.");
    } finally {
      setBusy(false);
    }
  };

  const handleJoinGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteInput.trim() || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/community/study-groups/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ inviteCode: inviteInput.trim() }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.message ?? `Join failed (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.group) {
        setSelectedId(payload.group.id);
        setInviteInput("");
        setNotice(`Joined "${payload.group.name}".`);
        await loadGroups();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to join group.");
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteChallenge = async (groupId: string, challengeId: string) => {
    setBusy(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/community/study-groups/${groupId}/progress`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ challengeId }),
        },
      );
      if (res.ok) {
        setNotice("Progress recorded and leaderboard updated.");
        await loadGroups();
      }
    } finally {
      setBusy(false);
    }
  };

  const activeGroup = groups.find((g) => g.id === selectedId) ?? groups[0] ?? null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Study Groups
          </h1>
          <p className="mt-1 text-sm text-muted">
            Create or join study pods with shared roadmaps, group challenges,
            progress tracking, invite codes, and live leaderboards.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/forums"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            Forums
          </Link>
          <Link
            href="/collaboration"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            Live Collaboration
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-surface p-4 md:grid-cols-2">
        <form onSubmit={handleCreateGroup} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder="New study group name..."
            className="min-w-[160px] flex-1 rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground outline-none focus:border-accent"
          />
          <input
            type="text"
            value={groupDesc}
            onChange={(e) => setGroupDesc(e.target.value)}
            placeholder="Focus topic (optional)"
            className="min-w-[140px] flex-1 rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground outline-none focus:border-accent"
          />
          <button
            type="submit"
            disabled={busy || !groupName.trim()}
            className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
          >
            Create Group
          </button>
        </form>

        <form onSubmit={handleJoinGroup} className="flex gap-2">
          <input
            type="text"
            value={inviteInput}
            onChange={(e) => setInviteInput(e.target.value)}
            placeholder="Enter Invite Code (e.g. SG-A1B2C3)"
            className="flex-1 rounded-lg border border-border bg-surface-muted px-3 py-2 font-mono text-xs text-foreground outline-none focus:border-accent"
          />
          <button
            type="submit"
            disabled={busy || !inviteInput.trim()}
            className="rounded-lg border border-border bg-surface-muted px-4 py-2 text-xs font-medium text-foreground hover:bg-surface disabled:opacity-50"
          >
            Join by Invite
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

      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
          Loading study groups...
        </div>
      ) : !activeGroup ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">
          No study groups yet. Create one above or join with an invite code.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <aside className="flex flex-col gap-3 lg:col-span-4">
            <div className="rounded-xl border border-border bg-surface p-4">
              <h2 className="text-sm font-semibold text-foreground">
                Your & Public Groups ({groups.length})
              </h2>
              <div className="mt-3 flex flex-col gap-2">
                {groups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedId(g.id)}
                    className={`flex flex-col gap-1 rounded-lg border p-3 text-left transition ${
                      g.id === activeGroup.id
                        ? "border-accent bg-surface-muted"
                        : "border-border bg-surface hover:bg-surface-muted"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {g.name}
                      </span>
                      <span className="font-mono text-[11px] text-muted">
                        {g.inviteCode}
                      </span>
                    </div>
                    <span className="text-xs text-muted tabular-nums">
                      {g.membersJson.length} member(s)
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-surface p-4">
              <h2 className="text-sm font-semibold text-foreground">
                Group Leaderboard
              </h2>
              <div className="mt-3 flex flex-col gap-2">
                {activeGroup.leaderboard.map((m, idx) => (
                  <div
                    key={m.userId}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-foreground">
                      #{idx + 1} {m.displayName} ({m.role})
                    </span>
                    <span className="font-semibold text-foreground tabular-nums">
                      {m.points} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          <section className="flex flex-col gap-4 lg:col-span-8">
            <div className="rounded-xl border border-border bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">
                    {activeGroup.name}
                  </h2>
                  <p className="mt-0.5 text-sm text-muted">
                    {activeGroup.description}
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 font-mono text-xs text-foreground">
                  Invite: {activeGroup.inviteCode}
                </div>
              </div>

              <div className="mt-4">
                <h3 className="text-xs font-semibold text-foreground">
                  Shared Group Roadmap
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-muted">
                  {activeGroup.roadmapJson.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-surface p-5">
              <h3 className="text-base font-semibold text-foreground">
                Group Challenges
              </h3>
              <div className="mt-3 flex flex-col gap-2.5">
                {activeGroup.challengesJson.map((ch) => (
                  <div
                    key={ch.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-muted p-3"
                  >
                    <div>
                      <div className="text-sm font-medium text-foreground">
                        {ch.title}
                      </div>
                      <div className="text-xs text-muted tabular-nums">
                        {ch.topic} · {ch.points} pts
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleCompleteChallenge(activeGroup.id, ch.id)
                      }
                      className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                    >
                      Mark Completed
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
