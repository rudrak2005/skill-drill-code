"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { MarkdownRenderer } from "../markdown-renderer";
import { Icon } from "../ui/icons";

type PreferredProvider = "auto" | "openrouter" | "groq" | "gemini" | "mistral";

interface ProposedAction {
  id: string;
  type: "navigate" | "search" | "set_theme" | "scroll";
  label: string;
  path?: string;
  query?: string;
  theme?: "light" | "dark";
  target?: "top" | "bottom";
  status?: "pending" | "allowed" | "denied";
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  provider?: string;
  autoSwitched?: boolean;
  proposedActions?: ProposedAction[];
}

const STARTER_PROMPTS = [
  "Explain what's on this page",
  "Open Simulation Arena",
  "Switch to dark theme",
  "How to optimize this approach?",
];

function collectPageContext(pathname: string) {
  if (typeof document === "undefined") {
    return { path: pathname };
  }
  const heading =
    document.querySelector("main h1")?.textContent?.trim() ||
    document.querySelector("h1")?.textContent?.trim() ||
    "";
  const mainText = (
    document.querySelector("main")?.innerText ||
    document.body?.innerText ||
    ""
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1600);
  const theme =
    document.documentElement.dataset.theme === "dark" ? "dark" : "light";

  return {
    path: pathname,
    title: document.title,
    heading,
    excerpt: mainText,
    theme: theme as "light" | "dark",
  };
}

export function AssistantWidget({
  variant = "navbar",
}: {
  variant?: "floating" | "navbar";
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [preferredProvider, setPreferredProvider] =
    useState<PreferredProvider>("auto");
  const [autoAllowActions, setAutoAllowActions] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Hi! I can read your current page, help with DSA/SQL/System Design, auto-switch AI models, and take website actions with your permission.",
    },
  ]);

  const executeWebsiteAction = (action: ProposedAction) => {
    if (action.type === "navigate" && action.path) {
      router.push(action.path);
    } else if (action.type === "search" && action.query) {
      router.push(`/problems?search=${encodeURIComponent(action.query)}`);
    } else if (action.type === "set_theme" && action.theme) {
      document.documentElement.dataset.theme = action.theme;
      try {
        localStorage.setItem("algoarena-theme", action.theme);
      } catch {
        // Ignore storage errors.
      }
    } else if (action.type === "scroll") {
      window.scrollTo({
        top: action.target === "bottom" ? document.body.scrollHeight : 0,
        behavior: "smooth",
      });
    }
  };

  const handleActionDecision = (
    msgIdx: number,
    actionId: string,
    decision: "allowed" | "denied",
  ) => {
    let targetAction: ProposedAction | undefined;
    setMessages((prev) =>
      prev.map((m, idx) => {
        if (idx !== msgIdx || !m.proposedActions) return m;
        return {
          ...m,
          proposedActions: m.proposedActions.map((act) => {
            if (act.id !== actionId) return act;
            targetAction = act;
            return { ...act, status: decision };
          }),
        };
      }),
    );

    if (decision === "allowed" && targetAction) {
      executeWebsiteAction(targetAction);
    }
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = { role: "user", content: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/v1/ai/assistant/chat", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          page: pathname,
          pageContext: collectPageContext(pathname),
          preferredProvider,
          history: nextHistory
            .slice(-6)
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!res.ok) {
        if (res.status === 401) {
          throw new Error("Please log in to chat with the AI Assistant.");
        }
        throw new Error("Assistant is temporarily unavailable.");
      }

      const raw = await res.json();
      const payload = raw?.data ?? raw;
      const reply =
        payload?.reply || "I could not generate a response right now.";
      const rawActions = Array.isArray(payload?.proposedActions)
        ? (payload.proposedActions as ProposedAction[])
        : [];

      const proposedActions: ProposedAction[] = rawActions.map((act) => ({
        ...act,
        status: autoAllowActions ? "allowed" : "pending",
      }));

      if (autoAllowActions) {
        for (const act of proposedActions) {
          executeWebsiteAction(act);
        }
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: reply,
          provider: payload?.provider,
          autoSwitched: Boolean(payload?.autoSwitched),
          proposedActions,
        },
      ]);
    } catch (err: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            err instanceof Error
              ? err.message
              : "Unable to reach the AI Assistant right now.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const isNavbar = variant === "navbar";

  return (
    <div
      className={
        isNavbar
          ? "relative shrink-0"
          : "fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3"
      }
    >
      {isNavbar && (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Toggle AI Assistant"
          aria-expanded={open}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-transparent px-3 text-xs font-semibold text-accent transition hover:border-accent/50 hover:bg-accent-soft"
        >
          <Icon name="bot" className="size-4 shrink-0" />
          <span className="hidden xl:inline">
            {open ? "Close AI" : "AI Assistant"}
          </span>
          <span className="hidden sm:inline xl:hidden">
            {open ? "Close" : "AI"}
          </span>
        </button>
      )}

      {open && (
        <section
          aria-label="SkillDrillCode AI Assistant"
          className={
            isNavbar
              ? "fixed right-4 top-[72px] z-50 flex h-[500px] w-[380px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-border bg-surface-solid shadow-lg sm:absolute sm:right-0 sm:top-11"
              : "flex h-[500px] w-[380px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-border bg-surface-solid shadow-lg"
          }
        >
          {/* Header */}
          <div className="border-b border-border bg-surface px-4 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-lg bg-accent-soft text-accent">
                  <Icon name="bot" className="size-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Website AI Agent
                  </p>
                  <p className="text-[10px] text-muted">
                    Page-aware · Permission-gated
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setMessages([
                      {
                        role: "assistant",
                        content:
                          "Conversation cleared. How can I help you on this page?",
                      },
                    ])
                  }
                  className="text-[11px] font-medium text-muted hover:text-foreground"
                >
                  Clear
                </button>
                <button
                  type="button"
                  aria-label="Close assistant"
                  onClick={() => setOpen(false)}
                  className="rounded-lg p-1 text-muted hover:bg-surface-muted hover:text-foreground"
                >
                  <Icon name="x" className="size-4" />
                </button>
              </div>
            </div>

            {/* Model Switcher + Session Permission Toggle */}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2 text-[11px]">
              <label className="flex items-center gap-1.5 text-muted">
                <span>Model:</span>
                <select
                  aria-label="AI Model Provider"
                  value={preferredProvider}
                  onChange={(e) =>
                    setPreferredProvider(e.target.value as PreferredProvider)
                  }
                  className="rounded-md border border-border bg-background px-1.5 py-0.5 text-[11px] font-medium text-foreground outline-none focus:border-accent"
                >
                  <option value="auto">Auto (Fallback)</option>
                  <option value="openrouter">OpenRouter</option>
                  <option value="groq">Groq</option>
                  <option value="gemini">Gemini</option>
                  <option value="mistral">Mistral</option>
                </select>
              </label>

              <label className="flex cursor-pointer items-center gap-1.5 text-muted">
                <input
                  type="checkbox"
                  checked={autoAllowActions}
                  onChange={(e) => setAutoAllowActions(e.target.checked)}
                  className="size-3.5 rounded border-border accent-accent"
                />
                <span>Auto-allow actions</span>
              </label>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                    msg.role === "user"
                      ? "whitespace-pre-wrap bg-accent text-white"
                      : "border border-border bg-surface-muted text-foreground"
                  }`}
                >
                  {msg.role === "user" ? (
                    msg.content
                  ) : (
                    <MarkdownRenderer content={msg.content} className="space-y-2 text-xs leading-relaxed text-foreground" />
                  )}

                  {msg.proposedActions && msg.proposedActions.length > 0 && (
                    <div className="mt-2.5 space-y-1.5 border-t border-border/70 pt-2">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                        Permission Required
                      </p>
                      {msg.proposedActions.map((act) => (
                        <div
                          key={act.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-2.5 py-1.5"
                        >
                          <span className="truncate text-[11px] font-medium text-foreground">
                            {act.label}
                          </span>
                          {act.status === "pending" ? (
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  handleActionDecision(idx, act.id, "allowed")
                                }
                                className="rounded bg-accent px-2 py-0.5 text-[10px] font-semibold text-white hover:brightness-110"
                              >
                                Allow
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleActionDecision(idx, act.id, "denied")
                                }
                                className="rounded border border-border bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-muted hover:text-foreground"
                              >
                                Deny
                              </button>
                            </div>
                          ) : (
                            <span
                              className={`shrink-0 text-[10px] font-semibold ${
                                act.status === "allowed"
                                  ? "text-success"
                                  : "text-muted"
                              }`}
                            >
                              {act.status === "allowed" ? "Allowed" : "Denied"}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {msg.role === "assistant" && msg.provider && (
                  <span className="mt-1 px-1 text-[10px] text-muted">
                    {msg.autoSwitched ? "Auto-switched · " : ""}
                    {msg.provider}
                  </span>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-border bg-surface-muted px-3.5 py-2 text-muted">
                  Thinking…
                </div>
              </div>
            )}

            {messages.length === 1 && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] text-muted transition hover:border-accent/40 hover:text-foreground"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-border bg-surface p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about this page or request an action..."
              className="h-9 flex-1 rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-accent"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              aria-label="Send message"
              className="grid size-9 place-items-center rounded-xl bg-accent text-white transition hover:brightness-110 disabled:opacity-50"
            >
              <Icon name="send" className="size-4" />
            </button>
          </form>
        </section>
      )}

      {!isNavbar && (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Toggle AI Assistant"
          className="flex items-center gap-2 rounded-full border border-border bg-accent px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition hover:brightness-110"
        >
          <Icon name="bot" className="size-4" />
          <span>{open ? "Close AI" : "AI Assistant"}</span>
        </button>
      )}
    </div>
  );
}
