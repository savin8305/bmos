"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  Scale,
  Flame,
  Users,
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  CalendarClock,
  Activity,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Avatar } from "@/components/ui/Avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { relativeTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { RingStatus } from "@/components/ui/StatusRing";
import type { WorkloadData, WorkloadOwner, LoadStatus, BurnoutRisk } from "@/lib/workload";

const STATUS_META: Record<
  LoadStatus,
  { label: string; text: string; bar: string; ring: RingStatus }
> = {
  overloaded: { label: "Overloaded", text: "text-danger", bar: "bg-danger", ring: "critical" },
  busy: { label: "Busy", text: "text-warning", bar: "bg-warning", ring: "warning" },
  balanced: { label: "Balanced", text: "text-success", bar: "bg-success", ring: "healthy" },
  light: { label: "Light", text: "text-muted-foreground", bar: "bg-muted-foreground/50", ring: "idle" },
};

const BURNOUT_META: Record<BurnoutRisk, { label: string; cls: string } | null> = {
  high: { label: "Burnout risk", cls: "bg-danger/15 text-danger" },
  medium: { label: "Watch", cls: "bg-warning/15 text-warning" },
  none: null,
};

const PRIORITY_CLS: Record<string, string> = {
  high: "bg-danger/15 text-danger",
  medium: "bg-warning/15 text-warning",
  low: "bg-muted text-muted-foreground",
};

export default function WorkloadPage() {
  const { data, error, isLoading } = useSWR<WorkloadData>("/api/workload/data");
  const owners = data?.owners ?? [];

  return (
    <div className="min-h-full">
      <PageHeader
        title="Team Load"
        subtitle="Who's overloaded, where the deadline crunch is, and how to rebalance the work."
      />

      <div className="space-y-5 p-6 md:p-8">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="Team load"
            value={data ? `${data.teamLoadPct}%` : "—"}
            tone={data && data.teamLoadPct >= 100 ? "danger" : "brand"}
            icon={<Activity className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Overloaded"
            value={data?.overloadedCount ?? "—"}
            tone="danger"
            icon={<Flame className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Open commitments"
            value={data?.totalOpen ?? "—"}
            tone="brand"
            icon={<Users className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Balance index"
            value={data ? data.balanceIndex : "—"}
            tone={data && data.balanceIndex >= 70 ? "success" : "warning"}
            icon={<Scale className="size-4" />}
            loading={isLoading}
          />
        </div>

        {error && !isLoading && (
          <EmptyState
            icon={<Scale className="size-6" />}
            title="Couldn't compute workload"
            description={error instanceof Error ? error.message : "Unknown error."}
          />
        )}

        {!error && !isLoading && owners.length === 0 && (
          <EmptyState
            icon={<Users className="size-6" />}
            title="No open work to balance"
            description="Workload is computed from open commitments grouped by owner. Once there are open items, this fills in."
            action={
              <Link href="/dashboard" className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white">
                Go to Dashboard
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

        {/* Rebalancing suggestions */}
        {data && data.suggestions.length > 0 && (
          <SectionCard
            title="Suggested rebalancing"
            subtitle="Move work from overloaded owners to those with capacity"
            bodyClassName="space-y-2"
          >
            {data.suggestions.map((s, i) => (
              <div
                key={i}
                className="flex items-start gap-3 rounded-lg border border-border bg-brand/5 p-3"
              >
                <div className="flex shrink-0 items-center gap-1.5 pt-0.5 text-xs font-medium">
                  <span className="text-danger">{s.from}</span>
                  <ArrowRight className="size-3.5 text-muted-foreground" />
                  <span className="text-success">{s.to}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{s.task}</p>
                  <p className="text-xs text-muted-foreground">{s.reason}</p>
                </div>
              </div>
            ))}
          </SectionCard>
        )}

        {/* Owner load */}
        {owners.length > 0 && (
          <SectionCard
            title="Load by owner"
            subtitle={`Capacity model: ${data?.capacity} weighted items = 100%`}
            bodyClassName="space-y-2"
          >
            {owners.map((o) => (
              <OwnerRow key={o.name} owner={o} />
            ))}
          </SectionCard>
        )}
      </div>
    </div>
  );
}

function OwnerRow({ owner: o }: { owner: WorkloadOwner }) {
  const [open, setOpen] = useState(false);
  const meta = STATUS_META[o.status];
  const burnout = BURNOUT_META[o.burnout];

  return (
    <div className="rounded-xl border border-border">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-4 p-3 text-left"
      >
        <Avatar name={o.name} status={meta.ring} pulse={o.status === "overloaded"} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold">{o.name}</p>
            {o.role && <span className="text-xs text-muted-foreground">· {o.role}</span>}
            {burnout && (
              <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold", burnout.cls)}>
                <Flame className="size-3" />
                {burnout.label}
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {o.open} open
            {o.overdue > 0 ? <span className="text-danger"> · {o.overdue} overdue</span> : ""}
            {o.dueThisWeek > 0 ? ` · ${o.dueThisWeek} due this week` : ""}
            {o.clients > 0 ? ` · ${o.clients} client${o.clients === 1 ? "" : "s"}` : ""}
          </p>
        </div>
        <div className="hidden w-44 shrink-0 sm:block">
          <div className="flex items-center justify-between text-[10px] text-muted-foreground">
            <span>{meta.label}</span>
            <span className={cn("font-mono font-semibold", meta.text)}>{o.loadPct}%</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className={cn("h-full rounded-full", meta.bar)}
              style={{ width: `${Math.min(100, o.loadPct)}%` }}
            />
          </div>
        </div>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="border-t border-border px-3 py-3">
          {o.crunch && (
            <p className="mb-3 flex items-center gap-2 text-xs font-medium text-warning">
              <CalendarClock className="size-3.5" />
              {o.crunch}
            </p>
          )}
          <div className="space-y-1.5">
            {o.topItems.map((it) => (
              <div
                key={it.id}
                className="flex items-center justify-between gap-3 rounded-lg bg-muted/40 px-3 py-1.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{it.task}</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {it.client ?? "No client"}
                    {it.deadline ? ` · ${relativeTime(it.deadline)}` : " · no deadline"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {it.status === "overdue" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-danger/15 px-2 py-0.5 text-[10px] font-semibold text-danger">
                      <AlertTriangle className="size-3" /> overdue
                    </span>
                  )}
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", PRIORITY_CLS[it.priority] ?? PRIORITY_CLS.medium)}>
                    {it.priority}
                  </span>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span>High priority: <span className="font-mono text-foreground">{o.highPriority}</span></span>
            <span>Undated: <span className="font-mono text-foreground">{o.undated}</span></span>
            <Link href="/dashboard" className="text-brand hover:underline">
              View on dashboard →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
