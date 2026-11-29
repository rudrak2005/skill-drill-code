"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface AchievementItem {
  key: string;
  title: string;
  unlocked: boolean;
}

interface GamificationProfile {
  xp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  badgesJson: string[];
  achievementsJson: AchievementItem[];
}

interface ActivityBreakdown {
  problemsSolved: number;
  sqlSolved: number;
  dbmsAttempts: number;
  assessmentsDone: number;
  systemDesigns: number;
  interviewsDone: number;
  projectsCreated: number;
  communityPosts: number;
}

interface CertificateItem {
  id: string;
  recipientName: string;
  title: string;
  verificationCode: string;
  issuedAt: string;
}

export function GamificationClient() {
  const [profile, setProfile] = useState<GamificationProfile | null>(null);
  const [breakdown, setBreakdown] = useState<ActivityBreakdown | null>(null);
  const [claimedToday, setClaimedToday] = useState(false);
  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [certTitle, setCertTitle] = useState("Full-Stack DSA & System Design Track");
  const [recipientName, setRecipientName] = useState("");
  const [verifyCode, setVerifyCode] = useState("");
  const [verifyResult, setVerifyResult] = useState<CertificateItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const initialLoadedRef = useRef(false);

  const loadState = useCallback(async () => {
    if (!initialLoadedRef.current) {
      setLoading(true);
    }
    try {
      const res = await fetch(
        `${API_BASE_URL}/social-gamification/gamification`,
        { credentials: "include" },
      );
      if (!res.ok) {
        throw new Error(`Sign in to view XP, badges & certificates (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      setProfile(payload?.profile ?? null);
      setBreakdown(payload?.breakdown ?? null);
      setClaimedToday(Boolean(payload?.claimedToday));
      setCertificates(
        Array.isArray(payload?.certificates) ? payload.certificates : [],
      );
      setError(null);
      initialLoadedRef.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load gamification.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const handleClaimDailyCheckIn = async () => {
    if (busy || claimedToday) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/social-gamification/xp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ amount: 50 }),
      });
      if (res.ok) {
        const raw = await res.json();
        const payload = raw?.data ?? raw;
        if (payload?.alreadyClaimedToday) {
          setClaimedToday(true);
          setNotice("Today's daily check-in XP was already claimed.");
        } else {
          setClaimedToday(true);
          if (payload?.profile) setProfile(payload.profile);
          setNotice("Daily check-in claimed (+50 XP) and streak updated!");
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleIssueCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/social-gamification/certificates`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ title: certTitle, recipientName }),
        },
      );
      if (res.ok) {
        setNotice("Certificate issued from your verified progress!");
        await loadState();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyCode.trim()) return;
    setVerifyResult(null);
    setError(null);
    const res = await fetch(
      `${API_BASE_URL}/social-gamification/certificates/verify/${encodeURIComponent(
        verifyCode.trim(),
      )}`,
    );
    if (!res.ok) {
      setError(`Certificate "${verifyCode.trim()}" is not valid.`);
      return;
    }
    const raw = await res.json();
    const payload = raw?.data ?? raw;
    if (payload?.certificate) setVerifyResult(payload.certificate);
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Gamification & Certificates
          </h1>
          <p className="mt-1 text-sm text-muted">
            Live XP, levels, streaks, badges, and certificates computed from your
            real SkillDrillCode activity.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/social"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            Social Feed
          </Link>
          <button
            type="button"
            disabled={busy || claimedToday}
            onClick={() => void handleClaimDailyCheckIn()}
            className="rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {claimedToday ? "Daily Check-in Claimed" : "Daily Check-in (+50 XP)"}
          </button>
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

      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
          Loading gamification profile...
        </div>
      ) : profile ? (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="rounded-xl border border-border bg-surface p-4">
              <div className="text-xs text-muted">Total XP (Real Activity)</div>
              <div className="mt-1 text-2xl font-semibold text-foreground tabular-nums">
                {profile.xp}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4">
              <div className="text-xs text-muted">Level</div>
              <div className="mt-1 text-2xl font-semibold text-foreground tabular-nums">
                {profile.level}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4">
              <div className="text-xs text-muted">Current Streak</div>
              <div className="mt-1 text-2xl font-semibold text-foreground tabular-nums">
                {profile.currentStreak} day(s)
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4">
              <div className="text-xs text-muted">Longest Streak</div>
              <div className="mt-1 text-2xl font-semibold text-foreground tabular-nums">
                {profile.longestStreak} day(s)
              </div>
            </div>
          </div>

          {breakdown && (
            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="text-base font-semibold text-foreground">
                Your Real Activity XP Breakdown
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "DSA Solved (25 XP ea)", count: breakdown.problemsSolved },
                  { label: "SQL Solved (20 XP ea)", count: breakdown.sqlSolved },
                  { label: "DBMS Labs (15 XP ea)", count: breakdown.dbmsAttempts },
                  { label: "Assessments (40 XP ea)", count: breakdown.assessmentsDone },
                  { label: "System Designs (35 XP ea)", count: breakdown.systemDesigns },
                  { label: "AI Interviews (50 XP ea)", count: breakdown.interviewsDone },
                  { label: "DSA Projects (30 XP ea)", count: breakdown.projectsCreated },
                  { label: "Forum Posts (15 XP ea)", count: breakdown.communityPosts },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-lg border border-border bg-surface-muted p-3 text-xs"
                  >
                    <div className="text-muted">{item.label}</div>
                    <div className="mt-1 text-lg font-semibold text-foreground tabular-nums">
                      {item.count}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="text-base font-semibold text-foreground">
                Earned Badges
              </h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {(profile.badgesJson ?? []).map((b) => (
                  <span
                    key={b}
                    className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground"
                  >
                    {b}
                  </span>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="text-base font-semibold text-foreground">
                Achievements
              </h2>
              <div className="mt-3 flex flex-col gap-2">
                {(profile.achievementsJson ?? []).map((a) => (
                  <div
                    key={a.key}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs"
                  >
                    <span className="text-foreground">{a.title}</span>
                    <span className="font-medium text-muted">
                      {a.unlocked ? "Unlocked" : "Locked"}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      ) : null}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-border bg-surface p-5">
          <h2 className="text-base font-semibold text-foreground">
            Issue & View Certificates
          </h2>
          <form onSubmit={handleIssueCertificate} className="mt-3 flex flex-col gap-2.5">
            <input
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="Recipient Name (optional)"
              className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground outline-none focus:border-accent"
            />
            <input
              type="text"
              value={certTitle}
              onChange={(e) => setCertTitle(e.target.value)}
              placeholder="Certificate Track Title"
              className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-foreground outline-none focus:border-accent"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
            >
              Issue Verifiable Certificate
            </button>
          </form>

          <div className="mt-4 flex flex-col gap-2">
            {certificates.map((c) => (
              <div
                key={c.id}
                className="rounded-lg border border-border bg-surface-muted p-3 text-xs"
              >
                <div className="font-semibold text-foreground">{c.title}</div>
                <div className="mt-0.5 text-muted">
                  Recipient: {c.recipientName}
                </div>
                <div className="mt-1 font-mono text-foreground">
                  Code: {c.verificationCode}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-border bg-surface p-5">
          <h2 className="text-base font-semibold text-foreground">
            Verify Certificate
          </h2>
          <form onSubmit={handleVerifyCode} className="mt-3 flex gap-2">
            <input
              type="text"
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value)}
              placeholder="AA-CERT-XXXXXXXX"
              className="flex-1 rounded-lg border border-border bg-surface-muted px-3 py-2 font-mono text-xs text-foreground outline-none focus:border-accent"
            />
            <button
              type="submit"
              className="rounded-lg border border-border bg-surface-muted px-4 py-2 text-xs font-medium text-foreground"
            >
              Verify
            </button>
          </form>

          {verifyResult && (
            <div className="mt-4 rounded-lg border border-emerald-600 bg-surface-muted p-4 text-xs">
              <div className="font-semibold text-foreground">
                Verified Authentic Certificate
              </div>
              <div className="mt-1 text-foreground">{verifyResult.title}</div>
              <div className="mt-0.5 text-muted">
                Issued to {verifyResult.recipientName}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
