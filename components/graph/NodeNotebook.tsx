"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import {
  X,
  Send,
  Loader2,
  Sparkles,
  MessageSquare,
  Lightbulb,
  FileText,
  ArrowRight,
  Compass,
  CheckSquare,
  Receipt,
  Users,
  FolderKanban,
  Building2,
  Video,
  CornerDownLeft,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { NodeBrief, NodeRef, SourceItem, Recommendation, RelatedTopic } from "@/lib/node-intelligence";

type Health = NodeBrief["health"];
const HEALTH_COLOR: Record<Health, string> = {
  critical: "#EF4444",
  warning: "#F59E0B",
  healthy: "#10B981",
  idle: "#64748B",
};
const TYPE_COLOR: Record<NodeRef["type"], string> = {
  person: "#6366F1",
  client: "#0EA5E9",
  project: "#8B5CF6",
};
const SOURCE_ICON: Record<SourceItem["kind"], typeof CheckSquare> = {
  commitment: CheckSquare,
  invoice: Receipt,
  client: Building2,
  project: FolderKanban,
  person: Users,
  meeting: Video,
};
const REC_TONE: Record<Recommendation["tone"], string> = {
  danger: "border-l-danger",
  warning: "border-l-warning",
  success: "border-l-success",
  brand: "border-l-brand",
  default: "border-l-border",
};

function initials(name: string): string {
  const p = name.trim().split(/\s+/).filter(Boolean);
  if (!p.length) return "?";
  return (p.length === 1 ? p[0].slice(0, 2) : p[0][0] + p[p.length - 1][0]).toUpperCase();
}

interface Msg {
  role: "user" | "assistant";
  content: string;
}

export function NodeNotebook({
  nodeRef,
  onClose,
  onExplore,
}: {
  nodeRef: NodeRef | null;
  onClose: () => void;
  onExplore: (ref: { type: NodeRef["type"]; entityId: string; label: string }) => void;
}) {
  const open = !!nodeRef;
  const [tab, setTab] = useState<"chat" | "insights">("chat");
  const [brief, setBrief] = useState<NodeBrief | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Reset + fetch the brief whenever the selected node changes.
  useEffect(() => {
    if (!nodeRef) return;
    setMessages([]);
    setInput("");
    setError(null);
    setTab("chat");
    setBrief(null);
    setBriefLoading(true);
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/graph/node", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(nodeRef),
        });
        const b = await res.json();
        if (!cancelled) setBrief(res.ok ? b : null);
      } catch {
        if (!cancelled) setBrief(null);
      } finally {
        if (!cancelled) setBriefLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [nodeRef?.type, nodeRef?.entityId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, streaming]);

  async function send(question: string) {
    const q = question.trim();
    if (!q || streaming || !nodeRef) return;
    setError(null);
    setTab("chat");
    const history = messages.slice(-6);
    setMessages((m) => [...m, { role: "user", content: q }, { role: "assistant", content: "" }]);
    setInput("");
    setStreaming(true);
    try {
      const res = await fetch("/api/graph/node/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...nodeRef, question: q, history }),
      });
      if (!res.ok || !res.body) {
        const b = await res.json().catch(() => ({}));
        throw new Error(b.error || "The AI request failed.");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages((m) => {
          const copy = [...m];
          copy[copy.length - 1] = { role: "assistant", content: acc };
          return copy;
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "The AI request failed.";
      setError(msg);
      setMessages((m) => {
        const copy = [...m];
        if (copy.length && copy[copy.length - 1].role === "assistant" && !copy[copy.length - 1].content) {
          copy.pop();
        }
        return copy;
      });
    } finally {
      setStreaming(false);
    }
  }

  const ringColor = brief ? HEALTH_COLOR[brief.health] : HEALTH_COLOR.idle;
  const typeColor = nodeRef ? TYPE_COLOR[nodeRef.type] : "#64748b";

  return (
    <aside
      className={cn(
        "absolute right-0 top-0 z-20 flex h-full w-full max-w-md flex-col border-l border-border bg-card shadow-2xl transition-transform duration-200 ease-out",
        open ? "translate-x-0" : "pointer-events-none translate-x-full",
      )}
      aria-hidden={!open}
    >
      {nodeRef && (
        <>
          {/* Header */}
          <div className="flex items-start justify-between gap-2 border-b border-border p-4">
            <div className="flex min-w-0 items-center gap-3">
              <div
                className="flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white"
                style={{ backgroundColor: typeColor, boxShadow: `0 0 0 3px ${ringColor}` }}
              >
                {initials(nodeRef.label)}
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  {nodeRef.type}
                </p>
                <h2 className="truncate text-lg font-semibold leading-tight">{nodeRef.label}</h2>
              </div>
            </div>
            <button
              onClick={onClose}
              aria-label="Close"
              className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 border-b border-border px-3 py-2">
            <TabButton active={tab === "chat"} onClick={() => setTab("chat")} icon={<MessageSquare className="size-3.5" />} label="Chat" />
            <TabButton
              active={tab === "insights"}
              onClick={() => setTab("insights")}
              icon={<Lightbulb className="size-3.5" />}
              label="Insights"
              badge={brief ? brief.recommendations.length : undefined}
            />
          </div>

          {tab === "chat" ? (
            <ChatTab
              scrollRef={scrollRef}
              brief={brief}
              briefLoading={briefLoading}
              messages={messages}
              streaming={streaming}
              error={error}
              onAsk={send}
            />
          ) : (
            <InsightsTab brief={brief} loading={briefLoading} onExplore={onExplore} />
          )}

          {/* Composer (chat tab only) */}
          {tab === "chat" && (
            <div className="border-t border-border p-3">
              {brief && messages.length === 0 && brief.suggestedQuestions.length > 0 && (
                <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
                  {brief.suggestedQuestions.slice(0, 5).map((q, i) => (
                    <button
                      key={i}
                      onClick={() => send(q)}
                      className="shrink-0 rounded-full border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-brand/40 hover:text-foreground"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send(input);
                }}
                className="flex items-end gap-2 rounded-xl border border-border bg-background p-1.5 focus-within:ring-2 focus-within:ring-brand/40"
              >
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send(input);
                    }
                  }}
                  rows={1}
                  placeholder={`Ask about ${nodeRef.label}…`}
                  className="max-h-28 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-muted-foreground"
                />
                <button
                  type="submit"
                  disabled={streaming || !input.trim()}
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand text-white disabled:opacity-40"
                  aria-label="Send"
                >
                  {streaming ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                </button>
              </form>
              <p className="mt-1.5 px-1 text-[10px] text-muted-foreground">
                Grounded only in what the OS knows about {nodeRef.label}. <CornerDownLeft className="inline size-2.5" /> to send.
              </p>
            </div>
          )}
        </>
      )}
    </aside>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  badge?: number;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
        active ? "bg-brand/10 text-brand" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {icon}
      {label}
      {badge != null && badge > 0 && (
        <span className="rounded-full bg-brand/20 px-1.5 text-[10px] font-semibold text-brand">{badge}</span>
      )}
    </button>
  );
}

function ChatTab({
  scrollRef,
  brief,
  briefLoading,
  messages,
  streaming,
  error,
  onAsk,
}: {
  scrollRef: React.RefObject<HTMLDivElement>;
  brief: NodeBrief | null;
  briefLoading: boolean;
  messages: Msg[];
  streaming: boolean;
  error: string | null;
  onAsk: (q: string) => void;
}) {
  return (
    <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
      {/* Grounded summary */}
      {briefLoading ? (
        <div className="h-16 animate-pulse rounded-lg bg-muted" />
      ) : brief ? (
        <div className="rounded-xl border border-border bg-muted/30 p-3">
          <p className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            <Sparkles className="size-3 text-brand" /> Overview
          </p>
          <p className="text-sm text-foreground/90">{brief.summary}</p>
          {brief.sources.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {brief.sources.map((s, i) => {
                const Icon = SOURCE_ICON[s.kind];
                return (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1 rounded-md bg-background px-1.5 py-0.5 text-[10px] text-muted-foreground"
                  >
                    <Icon className="size-3" />
                    {s.label}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {messages.length === 0 && !briefLoading && (
        <p className="px-1 pt-2 text-xs text-muted-foreground">
          Ask anything about this {brief?.ref.type ?? "node"} — pick a suggestion below or type your own.
        </p>
      )}

      {messages.map((m, i) => (
        <div key={i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
          <div
            className={cn(
              "max-w-[88%] rounded-2xl px-3 py-2 text-sm",
              m.role === "user"
                ? "bg-brand/10 text-foreground"
                : "border border-border bg-card",
            )}
          >
            {m.role === "assistant" ? (
              m.content ? (
                <div className="prose-chat max-w-none text-sm text-foreground/90">
                  <ReactMarkdown>{m.content}</ReactMarkdown>
                </div>
              ) : (
                <span className="inline-flex gap-1 py-1">
                  <Dot /> <Dot delay="150ms" /> <Dot delay="300ms" />
                </span>
              )
            ) : (
              m.content
            )}
          </div>
        </div>
      ))}

      {error && (
        <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
          {error}
        </div>
      )}
    </div>
  );
}

function Dot({ delay }: { delay?: string }) {
  return (
    <span
      className="inline-block size-1.5 animate-bounce rounded-full bg-muted-foreground"
      style={{ animationDelay: delay }}
    />
  );
}

function InsightsTab({
  brief,
  loading,
  onExplore,
}: {
  brief: NodeBrief | null;
  loading: boolean;
  onExplore: (ref: { type: NodeRef["type"]; entityId: string; label: string }) => void;
}) {
  if (loading) {
    return (
      <div className="flex-1 space-y-3 p-4">
        <div className="h-20 animate-pulse rounded-lg bg-muted" />
        <div className="h-24 animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }
  if (!brief) {
    return <div className="flex-1 p-4 text-sm text-muted-foreground">No insights available.</div>;
  }

  return (
    <div className="flex-1 space-y-5 overflow-y-auto p-4">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-2">
        {brief.stats.map((s, i) => (
          <div key={i} className="rounded-lg border border-border p-2.5">
            <div className={cn("font-mono text-lg font-bold", s.accent && "text-danger")}>{s.value}</div>
            <div className="text-[11px] text-muted-foreground">{s.label}</div>
          </div>
        ))}
      </div>

      {/* How I can help */}
      <Section icon={<Lightbulb className="size-3.5 text-warning" />} title="How I can help">
        <div className="space-y-2">
          {brief.recommendations.map((r, i) => (
            <RecRow key={i} rec={r} />
          ))}
        </div>
      </Section>

      {/* Explore next */}
      {brief.relatedTopics.length > 0 && (
        <Section icon={<Compass className="size-3.5 text-brand" />} title="Explore next">
          <div className="space-y-1.5">
            {brief.relatedTopics.map((t, i) => (
              <TopicRow key={i} topic={t} onExplore={onExplore} />
            ))}
          </div>
        </Section>
      )}

      {/* Sources */}
      {brief.sources.length > 0 && (
        <Section icon={<FileText className="size-3.5 text-muted-foreground" />} title="Sources">
          <div className="flex flex-wrap gap-1.5">
            {brief.sources.map((s, i) => {
              const Icon = SOURCE_ICON[s.kind];
              return (
                <span
                  key={i}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs text-muted-foreground"
                >
                  <Icon className="size-3" />
                  {s.label}
                </span>
              );
            })}
          </div>
        </Section>
      )}
    </div>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {icon}
        {title}
      </p>
      {children}
    </div>
  );
}

function RecRow({ rec }: { rec: Recommendation }) {
  return (
    <Link
      href={rec.link}
      className={cn(
        "block rounded-lg border border-l-4 border-border p-2.5 transition-colors hover:bg-muted/40",
        REC_TONE[rec.tone],
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">{rec.title}</p>
        <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-brand">
          {rec.cta} <ArrowRight className="size-3" />
        </span>
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">{rec.detail}</p>
    </Link>
  );
}

const TOPIC_ICON: Record<NodeRef["type"], typeof Users> = {
  person: Users,
  client: Building2,
  project: FolderKanban,
};

function TopicRow({
  topic,
  onExplore,
}: {
  topic: RelatedTopic;
  onExplore: (ref: { type: NodeRef["type"]; entityId: string; label: string }) => void;
}) {
  const Icon = TOPIC_ICON[topic.type];
  return (
    <button
      onClick={() => onExplore({ type: topic.type, entityId: topic.entityId, label: topic.label })}
      className="flex w-full items-center gap-2.5 rounded-lg border border-border px-2.5 py-2 text-left transition-colors hover:border-brand/40 hover:bg-muted/40"
    >
      <Icon className="size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{topic.label}</p>
        <p className="truncate text-[11px] text-muted-foreground">{topic.reason}</p>
      </div>
      <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
    </button>
  );
}
