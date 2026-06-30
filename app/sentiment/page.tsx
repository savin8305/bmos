"use client";

import Link from "next/link";
import useSWR from "swr";
import {
  Radar,
  Smile,
  Meh,
  Frown,
  Angry,
  TrendingUp,
  TrendingDown,
  Minus,
  Zap,
  Mail,
  MessageSquare,
  Video,
  CheckSquare,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { relativeTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type {
  SentimentData,
  Mood,
  ToneTrend,
  CommSource,
  ClientToneCard,
  ConcerningMessage,
} from "@/lib/sentiment";

const MOOD_META: Record<Mood, { label: string; text: string; bg: string; icon: typeof Smile }> = {
  positive: { label: "Positive", text: "text-success", bg: "bg-success/15 text-success", icon: Smile },
  neutral: { label: "Neutral", text: "text-muted-foreground", bg: "bg-muted text-muted-foreground", icon: Meh },
  concerned: { label: "Concerned", text: "text-warning", bg: "bg-warning/15 text-warning", icon: Frown },
  frustrated: { label: "Frustrated", text: "text-danger", bg: "bg-danger/15 text-danger", icon: Angry },
};

const SOURCE_META: Record<CommSource, { icon: typeof Mail; label: string }> = {
  email: { icon: Mail, label: "Email" },
  slack: { icon: MessageSquare, label: "Slack" },
  meeting: { icon: Video, label: "Meeting" },
  commitment: { icon: CheckSquare, label: "Commitment" },
};

function TrendIcon({ trend }: { trend: ToneTrend }) {
  if (trend === "improving") return <TrendingUp className="size-3.5 text-success" />;
  if (trend === "worsening") return <TrendingDown className="size-3.5 text-danger" />;
  return <Minus className="size-3.5 text-muted-foreground" />;
}

export default function SentimentPage() {
  const { data, error, isLoading } = useSWR<SentimentData>("/api/sentiment/data");
  const clients = data?.clients ?? [];
  const watch = clients.filter((c) => c.mood === "concerned" || c.mood === "frustrated");

  return (
    <div className="min-h-full">
      <PageHeader
        title="Tone Radar"
        subtitle="The emotional layer in your communications — who's frustrated before the numbers show it."
      />

      <div className="space-y-5 p-6 md:p-8">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="Overall tone"
            value={data ? `${data.overallTone > 0 ? "+" : ""}${data.overallTone}` : "—"}
            tone={
              data ? (data.overallTone >= 25 ? "success" : data.overallTone < -15 ? "danger" : "default") : "default"
            }
            icon={<Radar className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Need attention"
            value={data?.watchClients ?? "—"}
            tone="warning"
            icon={<Frown className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Negative signals"
            value={data?.negativeCount ?? "—"}
            tone="danger"
            icon={<TrendingDown className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Urgent messages"
            value={data?.urgentCount ?? "—"}
            tone="brand"
            icon={<Zap className="size-4" />}
            loading={isLoading}
          />
        </div>

        {error && !isLoading && (
          <EmptyState
            icon={<Radar className="size-6" />}
            title="Couldn't compute tone"
            description={error instanceof Error ? error.message : "Unknown error."}
          />
        )}

        {!error && !isLoading && data && data.analyzedCount === 0 && (
          <EmptyState
            icon={<Radar className="size-6" />}
            title="No communications to analyze yet"
            description="Tone is read from emails, Slack, meeting summaries and commitment source quotes. Ingest or connect a channel to populate this."
            action={
              <Link href="/ingest" className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white">
                Go to Ingest
              </Link>
            }
          />
        )}

        {isLoading && (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        )}

        {data && data.analyzedCount > 0 && (
          <>
            {!data.hasLLM && (
              <p className="text-xs text-muted-foreground">
                Tone scoring is running on the built-in lexicon. Connect an AI provider for
                per-client concern summaries.
              </p>
            )}

            {/* Escalation alerts */}
            {watch.length > 0 && (
              <SectionCard
                title="Escalation watch"
                subtitle="Clients trending concerned or frustrated"
                bodyClassName="grid gap-3 sm:grid-cols-2"
              >
                {watch.slice(0, 6).map((c) => (
                  <ClientCard key={c.name} card={c} />
                ))}
              </SectionCard>
            )}

            <div className="grid gap-5 lg:grid-cols-2">
              {/* All clients */}
              <SectionCard
                title="Tone by client"
                subtitle="Most concerning first"
                bodyClassName="space-y-2"
              >
                {clients.length === 0 ? (
                  <p className="py-4 text-center text-sm text-muted-foreground">
                    No client-attributed communications yet.
                  </p>
                ) : (
                  clients.map((c) => <ClientRow key={c.name} card={c} />)
                )}
              </SectionCard>

              {/* Concerning feed */}
              <SectionCard
                title="Signals feed"
                subtitle="Most negative & urgent messages"
                bodyClassName="space-y-2"
              >
                {data.feed.length === 0 ? (
                  <p className="py-4 text-center text-sm text-muted-foreground">
                    No negative or urgent signals detected. 🎉
                  </p>
                ) : (
                  data.feed.map((m) => <FeedRow key={`${m.source}:${m.id}`} message={m} />)
                )}
              </SectionCard>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ClientCard({ card: c }: { card: ClientToneCard }) {
  const meta = MOOD_META[c.mood];
  const MoodIcon = meta.icon;
  return (
    <div className="rounded-xl border border-border p-3">
      <div className="flex items-center gap-2">
        <MoodIcon className={cn("size-4", meta.text)} />
        <span className="truncate text-sm font-semibold">{c.name}</span>
        <TrendIcon trend={c.trend} />
        <span className={cn("ml-auto font-mono text-xs font-semibold", meta.text)}>
          {c.toneScore > 0 ? "+" : ""}
          {c.toneScore}
        </span>
      </div>
      {c.concern && (
        <p className="mt-2 flex items-start gap-1.5 text-xs text-foreground/85">
          <Sparkles className="mt-0.5 size-3 shrink-0 text-brand" />
          {c.concern}
        </p>
      )}
      {c.sampleQuote && (
        <p className="mt-2 line-clamp-2 border-l-2 border-border pl-2 text-xs italic text-muted-foreground">
          “{c.sampleQuote}”
        </p>
      )}
    </div>
  );
}

function ClientRow({ card: c }: { card: ClientToneCard }) {
  const meta = MOOD_META[c.mood];
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border px-3 py-2">
      <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", meta.bg)}>
        {meta.label}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.name}</span>
      <TrendIcon trend={c.trend} />
      <span className="text-[11px] text-muted-foreground">{c.messageCount} msg</span>
      <span className={cn("w-10 text-right font-mono text-xs font-semibold", meta.text)}>
        {c.toneScore > 0 ? "+" : ""}
        {c.toneScore}
      </span>
    </div>
  );
}

function FeedRow({ message: m }: { message: ConcerningMessage }) {
  const meta = MOOD_META[m.mood];
  const SourceIcon = SOURCE_META[m.source].icon;
  return (
    <div className="rounded-lg border border-border p-2.5">
      <div className="mb-1 flex items-center gap-2 text-[11px] text-muted-foreground">
        <SourceIcon className="size-3.5" />
        <span>{SOURCE_META[m.source].label}</span>
        {m.client && <span className="font-medium text-foreground/80">· {m.client}</span>}
        {m.urgent && (
          <span className="inline-flex items-center gap-0.5 rounded-full bg-brand/15 px-1.5 py-0.5 font-semibold text-brand">
            <Zap className="size-2.5" /> urgent
          </span>
        )}
        <span className="ml-auto">{m.date ? relativeTime(m.date) : ""}</span>
      </div>
      <p className="text-xs text-foreground/85">{m.excerpt}</p>
      {m.signals.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {m.signals.slice(0, 4).map((s, i) => (
            <span key={i} className={cn("rounded px-1.5 py-0.5 text-[10px]", meta.bg)}>
              {s}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
