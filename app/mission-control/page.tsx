"use client";

import Link from "next/link";
import useSWR from "swr";
import {
  Gauge,
  AlertOctagon,
  AlertTriangle,
  Info,
  ArrowUpRight,
  CircleDot,
  Database,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type {
  MissionControlData,
  ModuleStatus,
  Severity,
  MissionInsight,
} from "@/lib/mission-control";

const STATUS_DOT: Record<ModuleStatus, string> = {
  active: "bg-success",
  attention: "bg-warning",
  empty: "bg-muted-foreground/40",
};

const SEVERITY_META: Record<
  Severity,
  { icon: typeof Info; chip: string; border: string }
> = {
  critical: { icon: AlertOctagon, chip: "text-danger", border: "border-l-danger" },
  high: { icon: AlertTriangle, chip: "text-warning", border: "border-l-warning" },
  medium: { icon: Info, chip: "text-brand", border: "border-l-brand" },
  info: { icon: Info, chip: "text-muted-foreground", border: "border-l-border" },
};

function healthColor(score: number): string {
  if (score >= 75) return "hsl(var(--success))";
  if (score >= 55) return "hsl(var(--brand))";
  if (score >= 35) return "hsl(var(--warning))";
  return "hsl(var(--danger))";
}

function HealthGauge({ score, label }: { score: number; label: string }) {
  const r = 54;
  const c = 2 * Math.PI * r;
  const dash = (score / 100) * c;
  const color = healthColor(score);
  return (
    <div className="relative flex size-36 items-center justify-center">
      <svg viewBox="0 0 128 128" className="size-36 -rotate-90">
        <circle cx="64" cy="64" r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth="10" />
        <circle
          cx="64"
          cy="64"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-3xl font-bold" style={{ color }}>
          {score}
        </span>
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
      </div>
    </div>
  );
}

export default function MissionControlPage() {
  const { data, error, isLoading } = useSWR<MissionControlData>("/api/mission-control/data", {
    refreshInterval: 60_000,
  });

  return (
    <div className="min-h-full">
      <PageHeader
        title="Mission Control"
        subtitle="One pane fusing every intelligence module — health, what needs attention, and where your data has gaps."
      />

      <div className="space-y-5 p-6 md:p-8">
        {error && !isLoading && (
          <EmptyState
            icon={<Gauge className="size-6" />}
            title="Couldn't load Mission Control"
            description={error instanceof Error ? error.message : "Unknown error."}
          />
        )}

        {isLoading && (
          <div className="space-y-4">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        )}

        {data && (
          <>
            {/* Hero */}
            <SectionCard>
              <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
                <HealthGauge score={data.osHealth} label={data.osLabel} />
                <div className="min-w-0 flex-1 text-center sm:text-left">
                  <p className="text-lg font-semibold">{data.headline}</p>
                  {data.pillars.length > 0 && (
                    <div className="mt-4 space-y-2">
                      {data.pillars.map((p) => (
                        <div key={p.label}>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">{p.label}</span>
                            <span className="font-mono font-semibold">{p.value}</span>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-brand"
                              style={{ width: `${Math.max(0, Math.min(100, p.value))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </SectionCard>

            <div className="grid gap-5 lg:grid-cols-3">
              {/* Insight feed */}
              <div className="lg:col-span-2">
                <SectionCard
                  title="What needs attention"
                  subtitle={`${data.insights.length} cross-cutting signal${data.insights.length === 1 ? "" : "s"}`}
                  bodyClassName="space-y-2"
                >
                  {data.insights.length === 0 ? (
                    <p className="flex items-center gap-2 py-6 text-center text-sm text-muted-foreground">
                      <Sparkles className="size-4 text-success" /> Nothing pressing — the OS is calm.
                    </p>
                  ) : (
                    data.insights.map((ins) => <InsightRow key={ins.id} insight={ins} />)
                  )}
                </SectionCard>
              </div>

              {/* Coverage diagnostics */}
              <div className="space-y-5">
                <SectionCard title="Data coverage" action={<Database className="size-4 text-muted-foreground" />}>
                  <div className="space-y-1.5">
                    {data.coverage.map((c) => (
                      <Link
                        key={c.label}
                        href={c.link}
                        className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-muted"
                      >
                        <span className="text-muted-foreground">{c.label}</span>
                        <span
                          className={cn(
                            "font-mono font-semibold",
                            c.count === 0 && "text-muted-foreground/50",
                          )}
                        >
                          {c.count}
                        </span>
                      </Link>
                    ))}
                  </div>
                </SectionCard>

                {data.gaps.length > 0 && (
                  <SectionCard title="Gaps to close">
                    <ul className="space-y-2">
                      {data.gaps.map((g, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                          <CircleDot className="mt-0.5 size-3 shrink-0 text-warning" />
                          {g}
                        </li>
                      ))}
                    </ul>
                  </SectionCard>
                )}
              </div>
            </div>

            {/* Module board */}
            <SectionCard title="Intelligence modules">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {data.modules.map((m) => (
                  <Link
                    key={m.key}
                    href={m.link}
                    className="group flex items-center gap-3 rounded-xl border border-border p-3 transition-colors hover:border-brand/40 hover:bg-muted/40"
                  >
                    <span className={cn("size-2.5 shrink-0 rounded-full", STATUS_DOT[m.status])} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{m.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{m.headline}</p>
                    </div>
                    <ArrowUpRight className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                  </Link>
                ))}
              </div>
            </SectionCard>
          </>
        )}
      </div>
    </div>
  );
}

function InsightRow({ insight }: { insight: MissionInsight }) {
  const meta = SEVERITY_META[insight.severity];
  const Icon = meta.icon;
  return (
    <Link
      href={insight.link}
      className={cn(
        "flex items-start gap-3 rounded-lg border border-l-4 border-border bg-card px-3 py-2.5 transition-colors hover:bg-muted/40",
        meta.border,
      )}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", meta.chip)} />
      <div className="min-w-0 flex-1">
        <p className="text-sm">{insight.text}</p>
        <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          {insight.source}
        </p>
      </div>
      <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground" />
    </Link>
  );
}
