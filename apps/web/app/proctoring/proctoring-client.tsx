"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

interface ProctoringPreset {
  id: "standard_practice" | "timed_contest" | "strict_assessment";
  label: string;
  requireFullscreen: boolean;
  trackFocus: boolean;
  maxBlurWarnings: number;
  autoFlagThreshold: number;
  transparencyNotice: string;
}

interface PolicyEvaluation {
  presetId: string;
  presetLabel: string;
  blurCount: number;
  fullscreenExits: number;
  totalAlerts: number;
  maxBlurWarnings: number;
  autoFlagThreshold: number;
  policyStatus: "compliant" | "warning" | "flagged";
  recommendations: string[];
}

interface ProctoringSession {
  id: string;
  assessmentRef: string;
  consentGiven: boolean;
  requireFullscreen: boolean;
  trackFocus: boolean;
  transparencyNotice: string;
  focusEventsJson: Array<{ type: string; at: string; detail?: string }>;
  status: string;
  createdAt: string;
  updatedAt: string;
  policyEvaluation?: PolicyEvaluation;
}

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  (process.env.NEXT_PUBLIC_API_URL
    ? `${process.env.NEXT_PUBLIC_API_URL.replace(/\/api\/v1\/?$/, "")}/api/v1`
    : "http://localhost:4000/api/v1")
).replace(/\/+$/, "");

export function ProctoringClient() {
  const initialLoadedRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [presets, setPresets] = useState<ProctoringPreset[]>([]);
  const [sessions, setSessions] = useState<ProctoringSession[]>([]);

  const [selectedPresetId, setSelectedPresetId] =
    useState<ProctoringPreset["id"]>("standard_practice");
  const [assessmentRef, setAssessmentRef] = useState("Mock Technical Assessment #1");
  const [consentChecked, setConsentChecked] = useState(true);
  const [requireFullscreen, setRequireFullscreen] = useState(false);
  const [trackFocus, setTrackFocus] = useState(true);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    if (!initialLoadedRef.current) {
      setLoading(true);
    }
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/platform-ux/proctoring`, {
        credentials: "include",
      });
      const raw = await res.json();
      if (!res.ok) {
        throw new Error(raw?.message || "Failed to load proctoring overview.");
      }
      const payload = raw?.data ?? raw;
      setPresets(Array.isArray(payload.presets) ? payload.presets : []);
      const list: ProctoringSession[] = Array.isArray(payload.sessions)
        ? payload.sessions
        : [];
      setSessions(list);
      const running = list.find(
        (item) =>
          item.status === "active" ||
          item.status === "warning" ||
          item.status === "flagged",
      );
      setActiveSessionId(running ? running.id : null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load proctoring state.",
      );
    } finally {
      initialLoadedRef.current = true;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;

  const postFocusEvent = useCallback(
    async (sessionId: string, type: string, detail: string) => {
      try {
        await fetch(
          `${API_BASE}/platform-ux/proctoring/sessions/${sessionId}/events`,
          {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type,
              detail,
              presetId: selectedPresetId,
            }),
          },
        );
        await loadOverview();
      } catch {
        // Non-blocking focus telemetry
      }
    },
    [loadOverview, selectedPresetId],
  );

  useEffect(() => {
    if (!activeSession || !activeSession.trackFocus) return;

    const handleVisibility = () => {
      if (document.hidden) {
        void postFocusEvent(
          activeSession.id,
          "tab_hidden",
          "Browser tab became hidden during active session",
        );
      }
    };
    const handleBlur = () => {
      void postFocusEvent(
        activeSession.id,
        "window_blur",
        "Browser window lost focus",
      );
    };
    const handleFullscreenChange = () => {
      const fsActive = Boolean(document.fullscreenElement);
      setIsFullscreen(fsActive);
      if (!fsActive && activeSession.requireFullscreen) {
        void postFocusEvent(
          activeSession.id,
          "fullscreen_exit",
          "Exited fullscreen while fullscreen policy was enabled",
        );
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleBlur);
    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, [activeSession, postFocusEvent]);

  const handlePresetChange = (presetId: ProctoringPreset["id"]) => {
    setSelectedPresetId(presetId);
    const match = presets.find((item) => item.id === presetId);
    if (match) {
      setRequireFullscreen(match.requireFullscreen);
      setTrackFocus(match.trackFocus);
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setStatusMessage(
        "Browser blocked fullscreen toggle or fullscreen is unsupported here.",
      );
    }
  };

  const handleStartSession = async () => {
    setBusy(true);
    setError(null);
    setStatusMessage(null);
    try {
      if (requireFullscreen && !document.fullscreenElement) {
        try {
          await document.documentElement.requestFullscreen();
          setIsFullscreen(true);
        } catch {
          // Optional fallback when browser denies programmatic fullscreen
        }
      }

      const res = await fetch(`${API_BASE}/platform-ux/proctoring/sessions`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assessmentRef,
          consentGiven: consentChecked,
          requireFullscreen,
          trackFocus,
          presetId: selectedPresetId,
        }),
      });
      const raw = await res.json();
      if (!res.ok) {
        throw new Error(raw?.message || "Could not start proctoring session.");
      }
      setStatusMessage("Proctoring session started with explicit consent.");
      await loadOverview();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to start proctoring session.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleEndSession = async (sessionId: string) => {
    setBusy(true);
    setStatusMessage(null);
    try {
      const res = await fetch(
        `${API_BASE}/platform-ux/proctoring/sessions/${sessionId}/end`,
        {
          method: "POST",
          credentials: "include",
        },
      );
      if (res.ok) {
        setStatusMessage("Proctoring session ended cleanly.");
        if (document.fullscreenElement) {
          await document.exitFullscreen().catch(() => undefined);
          setIsFullscreen(false);
        }
        await loadOverview();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Day 85 • Advanced Proctoring
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            Transparent Proctoring &amp; Policy Engine
          </h1>
          <p className="mt-1 text-sm text-muted">
            Opt-in fullscreen support, live tab/window focus tracking, and transparent policy status.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/integrity"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            Integrity &amp; Anti-Cheat
          </Link>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            {isFullscreen ? "Exit Fullscreen" : "Test Fullscreen"}
          </button>
        </div>
      </header>

      <div className="rounded-xl border border-border bg-accent-soft px-4 py-3 text-xs text-foreground">
        <span className="font-semibold text-accent">Transparency Guarantee:</span>{" "}
        SkillDrillCode logs only focus-switch timestamps and fullscreen transitions when you give explicit consent. No webcam, microphone, or hidden background capture is performed.
      </div>

      {loading && (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
          Loading proctoring policies and session history...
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
              Configure &amp; Consent
            </h2>
          </div>

          <div>
            <label className="block text-xs font-medium text-muted">
              Assessment / Contest Name
            </label>
            <input
              type="text"
              value={assessmentRef}
              onChange={(e) => setAssessmentRef(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-muted">
              Policy Engine Preset
            </label>
            <select
              value={selectedPresetId}
              onChange={(e) =>
                handlePresetChange(e.target.value as ProctoringPreset["id"])
              }
              className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
            >
              {presets.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label} (warn: {preset.maxBlurWarnings}, flag:{" "}
                  {preset.autoFlagThreshold})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5 text-sm text-foreground">
            <label className="flex items-center gap-2.5 rounded-lg border border-border bg-surface-muted px-3 py-2.5">
              <input
                type="checkbox"
                checked={requireFullscreen}
                onChange={(e) => setRequireFullscreen(e.target.checked)}
              />
              <span>Require Fullscreen (where browser supports Fullscreen API)</span>
            </label>
            <label className="flex items-center gap-2.5 rounded-lg border border-border bg-surface-muted px-3 py-2.5">
              <input
                type="checkbox"
                checked={trackFocus}
                onChange={(e) => setTrackFocus(e.target.checked)}
              />
              <span>Track window blur &amp; tab visibility changes</span>
            </label>
            <label className="flex items-center gap-2.5 rounded-lg border border-border bg-surface-muted px-3 py-2.5 font-medium">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
              />
              <span>I consent to transparent focus &amp; fullscreen policy logging</span>
            </label>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleStartSession}
            className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            {busy ? "Starting..." : "Start Monitored Session"}
          </button>
        </section>

        <section className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5">
          <div className="border-b border-border pb-3">
            <h2 className="text-base font-semibold text-foreground">
              Active Session &amp; Live Policy Monitor
            </h2>
          </div>

          {activeSession ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border border-border bg-surface-muted p-3.5">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {activeSession.assessmentRef}
                  </p>
                  <p className="text-xs text-muted">
                    Status:{" "}
                    <span className="font-semibold uppercase text-success">
                      {activeSession.status}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleEndSession(activeSession.id)}
                  className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-danger transition hover:bg-surface-muted"
                >
                  End Session
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-lg border border-border bg-surface-muted p-3">
                  <p className="text-xs text-muted">Focus Blurs</p>
                  <p className="mt-1 text-xl font-bold text-foreground">
                    {activeSession.policyEvaluation?.blurCount ?? 0}
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-surface-muted p-3">
                  <p className="text-xs text-muted">Fullscreen Exits</p>
                  <p className="mt-1 text-xl font-bold text-foreground">
                    {activeSession.policyEvaluation?.fullscreenExits ?? 0}
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-surface-muted p-3">
                  <p className="text-xs text-muted">Policy</p>
                  <p className="mt-1 text-sm font-bold uppercase text-success">
                    {activeSession.policyEvaluation?.policyStatus ?? "compliant"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  void postFocusEvent(
                    activeSession.id,
                    "window_blur",
                    "Manual focus-check simulation",
                  )
                }
                className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs font-medium text-foreground transition hover:bg-surface"
              >
                Simulate Focus Switch Event
              </button>
            </div>
          ) : (
            <p className="text-sm text-muted">
              No active proctoring session. Give consent on the left and start a session to test live focus tracking.
            </p>
          )}
        </section>
      </div>

      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="border-b border-border pb-3">
          <h2 className="text-base font-semibold text-foreground">
            Session Audit Log ({sessions.length})
          </h2>
        </div>
        <div className="mt-4 space-y-3">
          {sessions.length === 0 ? (
            <p className="text-sm text-muted">No proctoring sessions recorded yet.</p>
          ) : (
            sessions.map((session) => (
              <div
                key={session.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface-muted p-3 text-sm"
              >
                <div>
                  <p className="font-medium text-foreground">
                    {session.assessmentRef}
                  </p>
                  <p className="text-xs text-muted">
                    Events:{" "}
                    {Array.isArray(session.focusEventsJson)
                      ? session.focusEventsJson.length
                      : 0}{" "}
                    • Fullscreen: {session.requireFullscreen ? "Yes" : "Optional"} •
                    Focus Tracking: {session.trackFocus ? "On" : "Off"}
                  </p>
                </div>
                <span className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold uppercase text-foreground">
                  {session.status}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
