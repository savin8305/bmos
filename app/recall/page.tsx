"use client";

import { useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import {
  Search,
  Loader2,
  Sparkles,
  CheckSquare,
  Video,
  Users,
  FolderKanban,
  Receipt,
  Mail,
  MessageSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { relativeTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { RecallResult, RecallHit, RecallType } from "@/lib/recall";

const TYPE_META: Record<RecallType, { label: string; icon: typeof CheckSquare; color: string }> = {
  commitment: { label: "Commitment", icon: CheckSquare, color: "text-brand" },
  meeting: { label: "Meeting", icon: Video, color: "text-violet-500" },
  client: { label: "Client", icon: Users, color: "text-sky-500" },
  project: { label: "Project", icon: FolderKanban, color: "text-emerald-500" },
  invoice: { label: "Invoice", icon: Receipt, color: "text-amber-500" },
  email: { label: "Email", icon: Mail, color: "text-rose-500" },
  slack: { label: "Slack", icon: MessageSquare, color: "text-fuchsia-500" },
};

const SUGGESTIONS = [
  "What did we promise Acme?",
  "Anything overdue about payments?",
  "Recent decisions about the website project",
  "Who mentioned the budget?",
];

export default function RecallPage() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<RecallResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(q: string) {
    const trimmed = q.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/recall", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed }),
      });
      const b = await res.json();
      if (!res.ok) throw new Error(b.error || "Recall failed.");
      setResult(b);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Recall failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-full">
      <PageHeader
        title="Recall"
        subtitle="Ask anything across every meeting, commitment, client, invoice and message."
      />

      <div className="mx-auto max-w-3xl space-y-5 p-6 md:p-8">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(query);
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your business memory…"
              className="pl-9"
              autoFocus
            />
          </div>
          <Button type="submit" disabled={loading || !query.trim()}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : "Recall"}
          </Button>
        </form>

        {!result && !loading && (
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setQuery(s);
                  run(s);
                }}
                className="rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-brand/40 hover:text-foreground"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-2 text-sm text-danger">
            {error}
          </div>
        )}

        {result && (
          <>
            {result.answer && (
              <SectionCard
                title="Answer"
                action={<Sparkles className="size-4 text-brand" />}
                bodyClassName="prose-chat max-w-none text-sm text-foreground/90"
              >
                <ReactMarkdown>{result.answer}</ReactMarkdown>
              </SectionCard>
            )}

            {!result.answer && result.hasLLM === false && result.hits.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Connect an AI provider to get a synthesized answer. Showing matching records below.
              </p>
            )}

            {result.hits.length === 0 ? (
              <EmptyState
                icon={<Search className="size-6" />}
                title="Nothing matched"
                description={`No records mention "${result.query}". Try different words, or ingest more data.`}
              />
            ) : (
              <SectionCard
                title={`${result.totalHits} match${result.totalHits === 1 ? "" : "es"}`}
                subtitle={`Showing top ${result.hits.length}`}
                bodyClassName="space-y-2"
              >
                {result.hits.map((h) => (
                  <HitRow key={`${h.type}:${h.id}`} hit={h} />
                ))}
              </SectionCard>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function HitRow({ hit: h }: { hit: RecallHit }) {
  const meta = TYPE_META[h.type];
  const Icon = meta.icon;
  const inner = (
    <div className="flex items-start gap-3 rounded-lg border border-border p-3 transition-colors hover:border-brand/40">
      <Icon className={cn("mt-0.5 size-4 shrink-0", meta.color)} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-medium">{h.title}</p>
          <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            {meta.label}
          </span>
        </div>
        {h.snippet && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{h.snippet}</p>}
        {h.date && <p className="mt-1 text-[10px] text-muted-foreground/70">{relativeTime(h.date)}</p>}
      </div>
    </div>
  );
  return h.link ? (
    <Link href={h.link} className="block">
      {inner}
    </Link>
  ) : (
    inner
  );
}
