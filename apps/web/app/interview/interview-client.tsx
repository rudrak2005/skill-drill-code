"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MarkdownRenderer } from "../../components/markdown-renderer";
import { VideoCallPanel } from "../../components/video/video-call-panel";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

type InterviewPhase =
  | "OPENING"
  | "CLARIFICATION"
  | "FOLLOW_UP"
  | "PUSHBACK"
  | "TRADE_OFFS"
  | "CLOSING";

interface InterviewTurnMessage {
  id: string;
  role: "interviewer" | "candidate";
  phase: InterviewPhase;
  content: string;
  createdAt: string;
}

interface InterviewFinalReport {
  overallScore: number;
  hireSignal: "STRONG_HIRE" | "HIRE" | "LEAN_HIRE" | "NO_HIRE";
  communicationScore: number;
  problemSolvingScore: number;
  tradeOffsScore: number;
  strengths: string[];
  areasToImprove: string[];
  summary: string;
  providerUsed: string;
}

interface InterviewSessionSummary {
  id: string;
  topic: string;
  interviewType: string;
  difficulty: string;
  status: string;
  currentTurn: number;
  reportJson: InterviewFinalReport | null;
  updatedAt: string;
}

interface InterviewSessionDetail extends InterviewSessionSummary {
  messagesJson: InterviewTurnMessage[];
}

const PRESET_TOPICS = [
  "Distributed Rate Limiter",
  "URL Shortener at 100M DAU",
  "Real-Time Notification Fanout",
  "LRU Cache & Concurrency",
  "Distributed Task Scheduler",
];

const PHASE_LABELS: Record<InterviewPhase, string> = {
  OPENING: "Opening",
  CLARIFICATION: "Clarification",
  FOLLOW_UP: "Follow-up",
  PUSHBACK: "Pushback",
  TRADE_OFFS: "Trade-offs",
  CLOSING: "Closing",
};

const HIRE_SIGNAL_LABELS: Record<InterviewFinalReport["hireSignal"], string> = {
  STRONG_HIRE: "Strong Hire",
  HIRE: "Hire",
  LEAN_HIRE: "Lean Hire",
  NO_HIRE: "No Hire",
};

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function InterviewClient() {
  const [sessions, setSessions] = useState<InterviewSessionSummary[]>([]);
  const [activeSession, setActiveSession] = useState<InterviewSessionDetail | null>(null);
  const [topic, setTopic] = useState("Distributed Rate Limiter");
  const [interviewType, setInterviewType] = useState("SYSTEM_DESIGN");
  const [difficulty, setDifficulty] = useState("CORE");
  const [draftMessage, setDraftMessage] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [starting, setStarting] = useState(false);
  const [sending, setSending] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const loadSessions = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await fetch(`${API_BASE_URL}/interview/sessions`, {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(`Failed to load sessions (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      const list = Array.isArray(payload?.sessions) ? payload.sessions : [];
      setSessions(list);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Sign in to load your saved interview sessions.",
      );
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeSession?.messagesJson?.length]);

  const handleOpenSession = async (id: string) => {
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/interview/sessions/${id}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error(`Could not load session (${res.status})`);
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.session) {
        setActiveSession(payload.session);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to open session.");
    }
  };

  const handleStartSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (starting) return;
    setStarting(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/interview/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ topic, interviewType, difficulty }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.message ?? `Failed to start interview (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.session) {
        setActiveSession(payload.session);
        await loadSessions();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start session.");
    } finally {
      setStarting(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession || sending || activeSession.status === "COMPLETED") return;
    const message = draftMessage.trim();
    if (!message) return;

    setSending(true);
    setError(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/interview/sessions/${activeSession.id}/message`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ message }),
        },
      );
      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.message ?? `Failed to send turn (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.session) {
        setActiveSession(payload.session);
        setDraftMessage("");
        await loadSessions();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setSending(false);
    }
  };

  const handleCompleteInterview = async () => {
    if (!activeSession || completing) return;
    setCompleting(true);
    setError(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/interview/sessions/${activeSession.id}/complete`,
        {
          method: "POST",
          credentials: "include",
        },
      );
      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.message ?? `Failed to generate report (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.session) {
        setActiveSession(payload.session);
        await loadSessions();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to complete interview.");
    } finally {
      setCompleting(false);
    }
  };

  const currentPhase = useMemo<InterviewPhase>(() => {
    const msgs = activeSession?.messagesJson ?? [];
    if (msgs.length === 0) return "OPENING";
    return msgs[msgs.length - 1].phase ?? "OPENING";
  }, [activeSession?.messagesJson]);

  const report = activeSession?.reportJson ?? null;
  const isCompleted = activeSession?.status === "COMPLETED";

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 pb-20 sm:px-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              AI Technical Interviewer
            </h1>
            <p className="mt-1 text-sm text-muted">
              Multi-turn interview practice covering clarification, follow-up depth,
              architectural pushback, trade-offs, and a structured hiring report.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/system-design"
              className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
            >
              System Design Canvas
            </Link>
            <Link
              href="/passport"
              className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
            >
              Skill Passport
            </Link>
          </div>
        </header>

        {error && (
          <div className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm text-foreground">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left column: Launcher & Session History */}
          <aside className="flex flex-col gap-4 lg:col-span-4">
            <form
              onSubmit={handleStartSession}
              className="rounded-xl border border-border bg-surface p-4"
            >
              <h2 className="text-base font-semibold text-foreground">
                Start New Interview
              </h2>
              <div className="mt-3 flex flex-col gap-3">
                <div>
                  <label
                    htmlFor="interview-topic"
                    className="mb-1 block text-xs font-medium text-muted"
                  >
                    Topic
                  </label>
                  <input
                    id="interview-topic"
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g. Distributed Rate Limiter"
                    className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {PRESET_TOPICS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setTopic(preset)}
                        className="rounded-md border border-border bg-surface-muted px-2 py-1 text-xs text-muted transition hover:text-foreground"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="interview-type"
                      className="mb-1 block text-xs font-medium text-muted"
                    >
                      Track
                    </label>
                    <select
                      id="interview-type"
                      value={interviewType}
                      onChange={(e) => setInterviewType(e.target.value)}
                      className="w-full rounded-lg border border-border bg-surface-muted px-2.5 py-2 text-sm text-foreground outline-none focus:border-accent"
                    >
                      <option value="SYSTEM_DESIGN">System Design</option>
                      <option value="DSA">DSA & Algorithms</option>
                      <option value="BACKEND">Backend & DBMS</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="interview-difficulty"
                      className="mb-1 block text-xs font-medium text-muted"
                    >
                      Difficulty
                    </label>
                    <select
                      id="interview-difficulty"
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value)}
                      className="w-full rounded-lg border border-border bg-surface-muted px-2.5 py-2 text-sm text-foreground outline-none focus:border-accent"
                    >
                      <option value="CORE">Core</option>
                      <option value="SENIOR">Senior</option>
                      <option value="STAFF">Staff</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={starting}
                  className="mt-1 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50"
                >
                  {starting ? "Starting..." : "Start Interview Session"}
                </button>
              </div>
            </form>

            <div className="rounded-xl border border-border bg-surface p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-foreground">
                  Recent Sessions
                </h2>
                <span className="text-xs text-muted tabular-nums">
                  {sessions.length}
                </span>
              </div>
              <div className="mt-3 flex flex-col gap-2">
                {loadingList ? (
                  <p className="text-sm text-muted">Loading sessions...</p>
                ) : sessions.length === 0 ? (
                  <p className="text-sm text-muted">
                    No sessions yet. Start an interview above to begin.
                  </p>
                ) : (
                  sessions.map((s) => {
                    const isSelected = activeSession?.id === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => void handleOpenSession(s.id)}
                        className={`flex flex-col gap-1 rounded-lg border px-3 py-2.5 text-left transition ${
                          isSelected
                            ? "border-accent bg-surface-muted"
                            : "border-border bg-surface hover:bg-surface-muted"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-medium text-foreground">
                            {s.topic}
                          </span>
                          <span className="shrink-0 rounded-md border border-border bg-surface px-1.5 py-0.5 text-xs text-muted tabular-nums">
                            {s.status === "COMPLETED" && s.reportJson
                              ? `${s.reportJson.overallScore}/100`
                              : `Turn ${s.currentTurn}`}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs text-muted">
                          <span>
                            {s.interviewType.replace(/_/g, " ")} · {s.difficulty}
                          </span>
                          <span>{s.status === "COMPLETED" ? "Completed" : "Active"}</span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </aside>

          {/* Right column: Active Interview Conversation & Final Report */}
          <section className="flex flex-col gap-4 lg:col-span-8">
            {!activeSession ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center rounded-xl border border-border bg-surface p-8 text-center">
                <h2 className="text-lg font-semibold text-foreground">
                  Ready for your mock technical interview
                </h2>
                <p className="mt-2 max-w-md text-sm text-muted">
                  Choose a topic on the left or start a new session. The interviewer
                  adapts through Clarification, Follow-up, Pushback, and Trade-offs
                  before generating your hire-signal report.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold text-foreground">
                        {activeSession.topic}
                      </h2>
                      <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-xs font-medium text-foreground">
                        {PHASE_LABELS[currentPhase]}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted tabular-nums">
                      {activeSession.interviewType.replace(/_/g, " ")} ·{" "}
                      {activeSession.difficulty} · Turn {activeSession.currentTurn}
                    </p>
                  </div>
                  {!isCompleted && (
                    <button
                      type="button"
                      onClick={() => void handleCompleteInterview()}
                      disabled={completing}
                      className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-sm font-medium text-foreground transition hover:bg-surface disabled:opacity-50"
                    >
                      {completing ? "Generating Report..." : "Finish & Generate Report"}
                    </button>
                  )}
                </div>

                <VideoCallPanel
                  roomId={`interview-${activeSession.id}`}
                  title="Mock Interview Video & Screen Share"
                />

                {/* Transcript */}
                <div className="flex max-h-[460px] flex-col gap-3 overflow-y-auto rounded-xl border border-border bg-surface p-4">
                  {(activeSession.messagesJson ?? []).map((msg) => {
                    const isInterviewer = msg.role === "interviewer";
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col gap-1 rounded-xl border p-3.5 ${
                          isInterviewer
                            ? "border-border bg-surface-muted"
                            : "ml-auto max-w-[85%] border-border bg-surface"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 text-xs text-muted">
                          <span className="font-medium text-foreground">
                            {isInterviewer ? "AI Interviewer" : "You"}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="rounded border border-border px-1.5 py-0.5 text-xs">
                              {PHASE_LABELS[msg.phase] ?? msg.phase}
                            </span>
                            <span className="tabular-nums">
                              {formatTimestamp(msg.createdAt)}
                            </span>
                          </div>
                        </div>
                        {isInterviewer ? (
                          <MarkdownRenderer
                            content={msg.content}
                            className="space-y-2 text-sm leading-relaxed text-foreground"
                          />
                        ) : (
                          <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                            {msg.content}
                          </p>
                        )}
                      </div>
                    );
                  })}
                  <div ref={chatEndRef} />
                </div>

                {/* Candidate Reply Box */}
                {!isCompleted && (
                  <form
                    onSubmit={handleSendMessage}
                    className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4"
                  >
                    <textarea
                      rows={3}
                      value={draftMessage}
                      onChange={(e) => setDraftMessage(e.target.value)}
                      placeholder="Ask clarifying questions, explain your architecture, defend against pushback, or discuss trade-offs..."
                      className="w-full resize-y rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted">
                        Next interviewer stage updates automatically per turn.
                      </span>
                      <button
                        type="submit"
                        disabled={sending || !draftMessage.trim()}
                        className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50"
                      >
                        {sending ? "Thinking..." : "Send Response"}
                      </button>
                    </div>
                  </form>
                )}

                {/* Final Report Card */}
                {report && (
                  <div className="rounded-xl border border-border bg-surface p-5">
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
                      <div>
                        <h3 className="text-base font-semibold text-foreground">
                          Interview Evaluation Report
                        </h3>
                        <p className="mt-1 text-sm text-muted">{report.summary}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-center">
                          <div className="text-xs text-muted">Overall Score</div>
                          <div className="text-xl font-semibold text-foreground tabular-nums">
                            {report.overallScore}/100
                          </div>
                        </div>
                        <div className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-center">
                          <div className="text-xs text-muted">Signal</div>
                          <div className="text-sm font-semibold text-foreground">
                            {HIRE_SIGNAL_LABELS[report.hireSignal] ?? report.hireSignal}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-lg border border-border bg-surface-muted p-3">
                        <div className="text-xs text-muted">Communication</div>
                        <div className="mt-1 text-lg font-semibold text-foreground tabular-nums">
                          {report.communicationScore}/100
                        </div>
                      </div>
                      <div className="rounded-lg border border-border bg-surface-muted p-3">
                        <div className="text-xs text-muted">Problem Solving</div>
                        <div className="mt-1 text-lg font-semibold text-foreground tabular-nums">
                          {report.problemSolvingScore}/100
                        </div>
                      </div>
                      <div className="rounded-lg border border-border bg-surface-muted p-3">
                        <div className="text-xs text-muted">Trade-offs & Depth</div>
                        <div className="mt-1 text-lg font-semibold text-foreground tabular-nums">
                          {report.tradeOffsScore}/100
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <h4 className="text-xs font-semibold text-foreground">
                          Strengths
                        </h4>
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-muted">
                          {report.strengths.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h4 className="text-xs font-semibold text-foreground">
                          Areas to Improve
                        </h4>
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-muted">
                          {report.areasToImprove.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>
  );
}
