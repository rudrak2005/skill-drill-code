"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon } from "../ui/icons";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const STARTER_PROMPTS = [
  "Explain B-Tree vs Hash Index",
  "How to scale a URL Shortener?",
  "Tips for SQL JOIN optimization",
  "How to prepare for Tier-1 SDE?",
];

export function AssistantWidget({
  variant = "navbar",
}: {
  variant?: "floating" | "navbar";
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Hi! I am your SkillDrillCode AI Assistant. Ask me about DSA, SQL queries, DBMS concepts, System Design, or your Roadmap.",
    },
  ]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = { role: "user", content: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setSending(true);

    try {
      const res = await fetch(`${API_BASE_URL}/ai/assistant/chat`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          page: pathname,
          history: nextHistory.slice(-6),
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
      const reply = payload?.reply || "I could not generate a response right now.";

      setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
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
          className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-accent/20 bg-accent px-3 text-xs font-semibold text-white shadow-2xs transition hover:brightness-110"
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
              ? "fixed right-4 top-[72px] z-50 flex h-[460px] w-[350px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-border bg-surface-solid shadow-xl sm:absolute sm:right-0 sm:top-11"
              : "flex h-[460px] w-[350px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-border bg-surface-solid shadow-xl"
          }
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border bg-surface px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded-lg bg-accent-soft text-accent">
                <Icon name="bot" className="size-4" />
              </span>
              <div>
                <p className="text-xs font-semibold text-foreground">AI Assistant</p>
                <p className="text-[11px] text-muted">DSA · SQL · DBMS · System Design</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setMessages([
                    {
                      role: "assistant",
                      content: "Conversation cleared. How can I help you next?",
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

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "bg-accent text-white"
                      : "border border-border bg-surface-muted text-foreground"
                  }`}
                >
                  {msg.content}
                </div>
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
              placeholder="Ask anything..."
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
