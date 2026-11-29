"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface AccessibilityFinding {
  id: string;
  rule: string;
  severity: "pass" | "info" | "warning";
  status: string;
  recommendation: string;
}

interface AccessibilityAuditRecord {
  id: string;
  routePath: string;
  score: number;
  voiceRate: number;
  highContrast: boolean;
  screenReaderMode: boolean;
  createdAt: string;
  findingsJson: AccessibilityFinding[];
}

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  (process.env.NEXT_PUBLIC_API_URL
    ? `${process.env.NEXT_PUBLIC_API_URL.replace(/\/api\/v1\/?$/, "")}/api/v1`
    : "http://localhost:4000/api/v1")
).replace(/\/+$/, "");

export function AccessibilityClient() {
  const initialLoadedRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState(
    "Accessibility workspace ready. Use Tab to navigate controls.",
  );

  const [highContrast, setHighContrast] = useState(false);
  const [screenReaderMode, setScreenReaderMode] = useState(true);
  const [keyboardOnlyMode, setKeyboardOnlyMode] = useState(true);
  const [voiceRate, setVoiceRate] = useState(1.0);

  const [topic, setTopic] = useState("Binary Search on Answer");
  const [sourceText, setSourceText] = useState(
    "Given a sorted array of weights and D days, find the minimum ship capacity to ship all packages within D days. Use binary search over the monotonic capacity range.",
  );
  const [voiceScript, setVoiceScript] = useState("");
  const [voiceProvider, setVoiceProvider] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [routePath, setRoutePath] = useState("/accessibility");
  const [audits, setAudits] = useState<AccessibilityAuditRecord[]>([]);
  const [latestFindings, setLatestFindings] = useState<AccessibilityFinding[]>(
    [],
  );
  const [aiAuditSummary, setAiAuditSummary] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!initialLoadedRef.current) {
      setLoading(true);
    }
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/platform-ux/accessibility`, {
        credentials: "include",
      });
      const raw = await res.json();
      if (!res.ok) {
        throw new Error(raw?.message || "Failed to load accessibility workspace.");
      }
      const payload = raw?.data ?? raw;
      const list: AccessibilityAuditRecord[] = Array.isArray(payload.audits)
        ? payload.audits
        : [];
      setAudits(list);
      if (list[0]) {
        setLatestFindings(
          Array.isArray(list[0].findingsJson) ? list[0].findingsJson : [],
        );
      }
      if (payload.currentSettings) {
        setVoiceRate(Number(payload.currentSettings.voiceRate ?? 1.0));
        setHighContrast(Boolean(payload.currentSettings.highContrast));
        setScreenReaderMode(Boolean(payload.currentSettings.screenReaderMode));
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load accessibility settings.",
      );
    } finally {
      initialLoadedRef.current = true;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [loadOverview]);

  const speakText = (textToSpeak: string, rate: number) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setLiveAnnouncement(
        "Web Speech Synthesis is not available in this browser, but the narration script was generated.",
      );
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.rate = rate;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const handleGenerateAndReadAloud = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/platform-ux/accessibility/voice`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          text: sourceText,
          voiceRate,
        }),
      });
      const raw = await res.json();
      if (!res.ok) {
        throw new Error(raw?.message || "Voice narration request failed.");
      }
      const payload = raw?.data ?? raw;
      const script = String(payload.script || sourceText);
      setVoiceScript(script);
      setVoiceProvider(String(payload.provider || "voice-service"));
      setLiveAnnouncement(`Voice script ready at ${voiceRate}x speed.`);
      speakText(script, voiceRate);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate voice script.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRunAudit = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/platform-ux/accessibility/audit`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          routePath,
          highContrast,
          screenReaderMode,
          keyboardOnlyMode,
          voiceRate,
        }),
      });
      const raw = await res.json();
      if (!res.ok) {
        throw new Error(raw?.message || "Accessibility audit failed.");
      }
      const payload = raw?.data ?? raw;
      setLatestFindings(
        Array.isArray(payload.findings) ? payload.findings : [],
      );
      setAiAuditSummary(payload.aiSummary ? String(payload.aiSummary) : null);
      setLiveAnnouncement(
        `Accessibility audit completed with score ${payload.record?.score ?? 100} out of 100.`,
      );
      await loadOverview();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to run accessibility audit.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6 ${
        highContrast ? "contrast-125" : ""
      }`}
    >
      <div className="sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>

      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Day 87 • Accessibility + Voice
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            Keyboard, Screen Reader, Voice Read-Aloud &amp; AI Audit
          </h1>
          <p className="mt-1 text-sm text-muted">
            WCAG-aligned keyboard focus, ARIA live announcements, AI-formatted voice narration with playback speed, and automated audits.
          </p>
        </div>
      </header>

      {loading && (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
          Loading accessibility controls and audit history...
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section
          aria-label="Voice Read-Aloud Controls"
          className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5"
        >
          <div className="border-b border-border pb-3">
            <h2 className="text-base font-semibold text-foreground">
              Voice Read-Aloud &amp; Playback Speed
            </h2>
          </div>

          <div>
            <label
              htmlFor="voice-topic"
              className="block text-xs font-medium text-muted"
            >
              Problem / Lesson Title
            </label>
            <input
              id="voice-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
            />
          </div>

          <div>
            <label
              htmlFor="voice-source"
              className="block text-xs font-medium text-muted"
            >
              Content to Read Aloud
            </label>
            <textarea
              id="voice-source"
              rows={4}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
            />
          </div>

          <div>
            <label
              htmlFor="voice-rate"
              className="flex items-center justify-between text-xs font-medium text-muted"
            >
              <span>Playback Speed</span>
              <span className="font-bold text-accent">{voiceRate}x</span>
            </label>
            <input
              id="voice-rate"
              type="range"
              min={0.75}
              max={2.0}
              step={0.25}
              value={voiceRate}
              onChange={(e) => setVoiceRate(Number(e.target.value))}
              className="mt-2 w-full accent-[var(--accent)]"
            />
            <div className="mt-1 flex justify-between text-[11px] text-muted">
              <span>0.75x</span>
              <span>1.0x</span>
              <span>1.5x</span>
              <span>2.0x</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={handleGenerateAndReadAloud}
              className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground transition hover:opacity-90 disabled:opacity-50"
            >
              {busy ? "Preparing..." : "Generate AI Voice & Read Aloud"}
            </button>
            {isSpeaking && (
              <button
                type="button"
                onClick={stopSpeaking}
                className="rounded-lg border border-border bg-surface-muted px-4 py-2.5 text-sm font-semibold text-danger"
              >
                Stop Voice
              </button>
            )}
          </div>

          {voiceScript && (
            <div className="rounded-lg border border-border bg-accent-soft p-3.5 text-sm text-foreground">
              <p className="text-xs font-semibold uppercase text-accent">
                Spoken Script ({voiceProvider})
              </p>
              <p className="mt-1">{voiceScript}</p>
            </div>
          )}
        </section>

        <section
          aria-label="Keyboard, Screen Reader and Accessibility Audit"
          className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5"
        >
          <div className="border-b border-border pb-3">
            <h2 className="text-base font-semibold text-foreground">
              Keyboard, Screen Reader &amp; AI Audit
            </h2>
          </div>

          <div className="space-y-2.5 text-sm text-foreground">
            <label className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3.5 py-3">
              <span>Keyboard-Only Focus Ring Mode</span>
              <input
                type="checkbox"
                checked={keyboardOnlyMode}
                onChange={(e) => setKeyboardOnlyMode(e.target.checked)}
              />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3.5 py-3">
              <span>Screen Reader ARIA Live Announcements</span>
              <input
                type="checkbox"
                checked={screenReaderMode}
                onChange={(e) => setScreenReaderMode(e.target.checked)}
              />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3.5 py-3">
              <span>High Contrast Mode</span>
              <input
                type="checkbox"
                checked={highContrast}
                onChange={(e) => setHighContrast(e.target.checked)}
              />
            </label>
          </div>

          <div>
            <label
              htmlFor="audit-route"
              className="block text-xs font-medium text-muted"
            >
              Target Route to Audit
            </label>
            <input
              id="audit-route"
              type="text"
              value={routePath}
              onChange={(e) => setRoutePath(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
            />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleRunAudit}
            className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            {busy ? "Auditing..." : "Run AI Accessibility Audit"}
          </button>

          {aiAuditSummary && (
            <div className="rounded-lg border border-border bg-accent-soft p-3.5 text-sm text-foreground">
              {aiAuditSummary}
            </div>
          )}

          {latestFindings.length > 0 && (
            <div className="space-y-2">
              {latestFindings.map((finding) => (
                <div
                  key={finding.id}
                  className="rounded-lg border border-border bg-surface-muted p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground">
                      {finding.rule}
                    </span>
                    <span className="font-semibold uppercase text-success">
                      {finding.severity}
                    </span>
                  </div>
                  <p className="mt-1 text-muted">{finding.status}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="border-b border-border pb-3">
          <h2 className="text-base font-semibold text-foreground">
            Saved Accessibility Audits ({audits.length})
          </h2>
        </div>
        <div className="mt-4 space-y-2.5">
          {audits.length === 0 ? (
            <p className="text-sm text-muted">No audits saved yet.</p>
          ) : (
            audits.map((audit) => (
              <div
                key={audit.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-muted p-3 text-sm"
              >
                <div>
                  <span className="font-medium text-foreground">
                    {audit.routePath}
                  </span>
                  <span className="ml-3 text-xs text-muted">
                    Voice: {audit.voiceRate}x • Screen Reader:{" "}
                    {audit.screenReaderMode ? "On" : "Off"} • High Contrast:{" "}
                    {audit.highContrast ? "On" : "Off"}
                  </span>
                </div>
                <span className="rounded-full border border-border bg-surface px-3 py-0.5 text-xs font-bold text-success">
                  Score {audit.score}/100
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
