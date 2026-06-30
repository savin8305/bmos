"use client";

import { useState } from "react";
import useSWR from "swr";
import {
  Waves,
  TrendingUp,
  TrendingDown,
  Minus,
  CheckCircle2,
  AlertTriangle,
  CircleDot,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { relativeTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { PulseData, MetricDelta, ChangeItem, Momentum } from "@/lib/pulse";

const MOMENTUM_META: Record<
  Momentum,
  { label: string; text: string; grad: string; icon: typeof TrendingUp }
> = {
  accelerating: {
    label: "Accelerating",
    text: "text-success",
    grad: "from-success/15 to-transparent",
    icon: TrendingUp,
  },
  steady: {
    label: "Steady",
    text: "text-brand",
    grad: "from-brand/10 to-transparent",
    icon: Minus,
  },
  slowing: {
    label: "Slowing",
    text: "text-warning",
    grad: "from-warning/15 to-transparent",
    icon: TrendingDown,
  },
};

const compactINR = (n: number) => {
  const abs = Math.abs(n);
  if (abs >= 1e7) return `₹${(n / 1e7).toFixed(1)}Cr`;
  if (abs >= 1e5) return `₹${(n / 1e5).toFixed(1)}L`;
  if (abs >= 1e3) return `₹${(n / 1e3).toFixed(0)}k`;
  return `₹${n}`;
};

const WINDOWS = [7, 14, 30];

export default function PulsePage() {
  const [days, setDays] = useState(7);
  const { data, error, isLoading } = useSWR<PulseData>(`/api/pulse/data?days=${days}`);

  const momentum = data ? MOMENTUM_META[data.momentum] : null;
  const MomentumIcon = momentum?.icon ?? Minus;

  return (
    <div className="min-h-full">
      <PageHeader
        title="Pulse"
        subtitle="What actually changed — this period versus the one before."
        actions={
          <div className="flex items-center gap-1 rounded-lg border border-border p-0.5">
            {WINDOWS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setDays(w)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  days === w ? "bg-brand text-white" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {w}d
              </button>
            ))}
          </div>
        }
      />

      <div className="space-y-5 p-6 md:p-8">
        {error && !isLoading && (
          <EmptyState
            icon={<Waves className="size-6" />}
            title="Couldn't compute pulse"
            description={error instanceof Error ? error.message : "Unknown error."}
          />
        )}

        {isLoading && (
          <div className="space-y-4">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        )}

        {data && (
          <>
            {/* Momentum hero */}
            {momentum && (
              <div
                className={cn(
                  "flex items-center gap-4 rounded-2xl border border-border bg-gradient-to-r p-5",
                  momentum.grad,
                )}
              >
                <div
                  className={cn(
                    "flex size-12 shrink-0 items-center justify-center rounded-xl bg-card",
                    momentum.text,
                  )}
                >
                  <MomentumIcon className="size-6" />
                </div>
                <div className="min-w-0">
                  <p className={cn("text-sm font-semibold", momentum.text)}>{momentum.label}</p>
                  <p className="text-sm text-foreground/85">{data.summary}</p>
                </div>
              </div>
            )}

            {/* Delta metrics */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {data.metrics.map((m) => (
                <DeltaCard key={m.key} metric={m} days={data.windowDays} />
              ))}
            </div>

            {/* Wins & concerns */}
            <div className="grid gap-5 lg:grid-cols-2">
              <SectionCard
                title="Wins"
                subtitle={`${data.wins.length} positive change${data.wins.length === 1 ? "" : "s"}`}
                bodyClassName="space-y-2"
              >
                {data.wins.length === 0 ? (
                  <p className="py-4 text-center text-sm text-muted-foreground">
                    No notable wins this period.
                  </p>
                ) : (
                  data.wins.map((c) => <ChangeRow key={c.id} item={c} />)
                )}
              </SectionCard>

              <SectionCard
                title="Concerns"
                subtitle={`${data.concerns.length} thing${data.concerns.length === 1 ? "" : "s"} that slipped`}
                bodyClassName="space-y-2"
              >
                {data.concerns.length === 0 ? (
                  <p className="flex items-center justify-center gap-2 py-4 text-center text-sm text-muted-foreground">
                    <Sparkles className="size-4 text-success" /> Nothing slipped — clean period.
                  </p>
                ) : (
                  data.concerns.map((c) => <ChangeRow key={c.id} item={c} />)
                )}
              </SectionCard>
            </div>

            {/* Full feed */}
            {data.feed.length > 0 && (
              <SectionCard title="Change timeline" bodyClassName="space-y-2">
                {data.feed.map((c) => (
                  <ChangeRow key={`feed-${c.id}`} item={c} />
                ))}
              </SectionCard>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function DeltaCard({ metric: m, days }: { metric: MetricDelta; days: number }) {
  const value = m.isCurrency ? compactINR(m.current) : m.current;
  const deltaStr = m.isCurrency
    ? `${m.delta >= 0 ? "+" : "−"}${compactINR(Math.abs(m.delta))} vs prior ${days}d`
    : `${m.delta >= 0 ? "+" : ""}${m.delta} vs prior ${days}d`;
  return (
    <MetricCard
      label={m.label}
      value={value}
      change={deltaStr}
      trend={m.trend}
      invertTrend={m.invert}
      tone={m.positive ? "success" : m.delta === 0 ? "default" : "danger"}
      icon={m.invert ? <AlertTriangle className="size-4" /> : <Waves className="size-4" />}
    />
  );
}

function ChangeRow({ item }: { item: ChangeItem }) {
  const meta =
    item.direction === "positive"
      ? { icon: CheckCircle2, color: "text-success", border: "border-l-success" }
      : item.direction === "negative"
        ? { icon: AlertTriangle, color: "text-danger", border: "border-l-danger" }
        : { icon: CircleDot, color: "text-muted-foreground", border: "border-l-border" };
  const Icon = meta.icon;
  return (
    <div className={cn("flex items-start gap-3 rounded-lg border border-l-4 border-border p-2.5", meta.border)}>
      <Icon className={cn("mt-0.5 size-4 shrink-0", meta.color)} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{item.title}</p>
        <p className="truncate text-xs text-muted-foreground">{item.detail}</p>
      </div>
      {item.date && (
        <span className="shrink-0 text-[10px] text-muted-foreground/70">{relativeTime(item.date)}</span>
      )}
    </div>
  );
}
