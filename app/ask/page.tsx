"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  Send,
  Loader2,
  Sparkles,
  AlertTriangle,
  Users,
  CalendarClock,
  Handshake,
} from "lucide-react";
import { cn } from "@/lib/utils";

const SUGGESTED: { icon: typeof AlertTriangle; q: string }[] = [
  { icon: AlertTriangle, q: "What is overdue right now?" },
  { icon: Users, q: "Who has the most open commitments?" },
  { icon: CalendarClock, q: "What's due in the next 3 days?" },
  { icon: Handshake, q: "What did we promise clients this week?" },
];

const FOLLOW_UPS = [
  "Which clients are at risk?",
  "Summarize this week",
  "What should I focus on today?",
];

interface Message {
  role: "user" | "assistant";
  content: string;
}

export default function AskPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  async function ask(question: string) {
    const q = question.trim();
    if (!q || streaming) return;
    setInput("");
    setStreaming(true);
    setMessages((m) => [...m, { role: "user", content: q }, { role: "assistant", content: "" }]);

    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });

      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => ({}));
        appendToLast(`\n\n_${body.error || "The request failed. Please try again."}_`);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        appendToLast(decoder.decode(value, { stream: true }));
      }
    } catch {
      appendToLast("\n\n_Connection error. Please try again._");
    } finally {
      setStreaming(false);
    }
  }

  function appendToLast(chunk: string) {
    setMessages((m) => {
      const next = [...m];
      const last = next[next.length - 1];
      if (last && last.role === "assistant") {
        next[next.length - 1] = { ...last, content: last.content + chunk };
      }
      return next;
    });
  }

  const empty = messages.length === 0;
  const lastAssistantDone =
    !streaming && messages.length > 0 && messages[messages.length - 1].role === "assistant";

  return (
    <div className="relative flex h-[calc(100vh-3.5rem)] flex-col">
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 pb-40 pt-6 md:px-8">
        {empty ? (
          <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center text-center">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-brand/15 text-brand">
              <Sparkles className="size-8" />
            </div>
            <h1 className="mt-5 text-2xl font-bold tracking-tight">Ask anything about your business</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Commitments, deadlines, workload, client risk — answered from your data.
            </p>
            <div className="mt-8 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
              {SUGGESTED.map(({ icon: Icon, q }) => (
                <button
                  key={q}
                  onClick={() => ask(q)}
                  className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground transition-colors group-hover:bg-brand/15 group-hover:text-brand">
                    <Icon className="size-[18px]" />
                  </span>
                  <span className="text-sm font-medium">{q}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-2xl space-y-5">
            {messages.map((msg, i) => (
              <MessageBubble
                key={i}
                msg={msg}
                streaming={streaming && i === messages.length - 1 && msg.role === "assistant"}
              />
            ))}
            {lastAssistantDone && (
              <div className="flex flex-wrap gap-2 pl-11">
                {FOLLOW_UPS.map((f) => (
                  <button
                    key={f}
                    onClick={() => ask(f)}
                    className="rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-brand/40 hover:text-foreground"
                  >
                    {f}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating composer */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-background via-background/90 to-transparent px-4 pb-5 pt-8 md:px-8">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(input);
          }}
          className="pointer-events-auto mx-auto flex max-w-2xl items-center gap-2 rounded-full border border-border bg-card p-1.5 pl-4 shadow-lg"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your commitments…"
            disabled={streaming}
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <button
            type="submit"
            disabled={streaming || !input.trim()}
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-brand-foreground transition-opacity disabled:opacity-40"
            aria-label="Send"
          >
            {streaming ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          </button>
        </form>
        <p className="pointer-events-none mt-2 text-center text-[11px] text-muted-foreground/70">
          Powered by Claude · answers are generated from your data
        </p>
      </div>
    </div>
  );
}

function MessageBubble({ msg, streaming }: { msg: Message; streaming: boolean }) {
  if (msg.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-brand/10 px-4 py-2.5 text-sm text-foreground">
          {msg.content}
        </div>
      </div>
    );
  }
  return (
    <div className="flex justify-start gap-3">
      <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand/15 text-brand">
        <Sparkles className="size-4" />
      </div>
      <div className="max-w-[85%] rounded-2xl rounded-bl-md border border-border bg-card px-4 py-2.5 text-sm text-foreground">
        {msg.content ? (
          <div className="prose-chat max-w-none">
            <ReactMarkdown>{msg.content}</ReactMarkdown>
          </div>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <span className="flex gap-1">
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.3s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.15s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60" />
            </span>
          </span>
        )}
        {streaming && msg.content && (
          <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-foreground/40 align-middle" />
        )}
      </div>
    </div>
  );
}
