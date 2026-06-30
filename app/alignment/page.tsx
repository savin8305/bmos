"use client";

import Link from "next/link";
import useSWR from "swr";
import {
  Target,
  TrendingUp,
  TrendingDown,
  Minus,
  ShieldAlert,
  CheckCircle2,
  Eye,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { formatINR } from "@/lib/invoices";
import { cn } from "@/lib/utils";
import type { AlignmentData, ObjectiveCard, ObjectiveHealth, Momentum } from "@/lib/alignment";

const HEALTH_META: Record<
  ObjectiveHealth,
  { label: string; text: string; bar: string; chip: string; icon: typeof CheckCircle2 }
> = {
  on_track: { label: "On track", text: "text-success", bar: "bg-success", chip: "bg-success/15 text-success", icon: CheckCircle2 },
  watch: { label: "Watch", text: "text-warning", bar: "bg-warning", chip: "bg-warning/15 text-warning", icon: Eye },
  at_risk: { label: "At risk", text: "text-danger", bar: "bg-danger", chip: "bg-danger/15 text-danger", icon: ShieldAlert },
};

function MomentumIcon({ m }: { m: Momentum }) {
  if (m === "up") return <TrendingUp className="size-3.5 text-success" />;
  if (m === "down") return <TrendingDown className="size-3.5 text-danger" />;
  return <Minus className="size-3.5 text-muted-foreground" />;
}

export default function AlignmentPage() {
  const { data, error, isLoading } = useSWR<AlignmentData>("/api/alignment/data");
  const objectives = data?.objectives ?? [];

  return (
    <div className="min-h-full">
      <PageHeader
        title="Strategic Alignment"
        subtitle="Your active objectives, ranked by risk — is the work moving the things that matter?"
      />

      <div className="space-y-5 p-6 md:p-8">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="Avg. progress"
            value={data ? `${data.avgProgress}%` : "—"}
            tone="brand"
            icon={<Target className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="On track"
            value={data?.onTrack ?? "—"}
            tone="success"
            icon={<CheckCircle2 className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="At risk"
            value={data?.atRisk ?? "—"}
            tone="danger"
            icon={<ShieldAlert className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Revenue tied"
            value={data ? formatINR(data.revenueTied) : "—"}
            tone="warning"
            icon={<TrendingUp className="size-4" />}
            loading={isLoading}
          />
        </div>

        {error && !isLoading && (
          <EmptyState
            icon={<Target className="size-6" />}
            title="Couldn't compute alignment"
            description={error instanceof Error ? error.message : "Unknown error."}
          />
        )}

        {!error && !isLoading && objectives.length === 0 && (
          <EmptyState
            icon={<Target className="size-6" />}
            title="No active objectives"
            description="Objectives are derived from your active projects. Create a project and link commitments to it to track strategic progress."
            action={
              <Link
                href="/graph"
                className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white"
              >
                Open Knowledge Graph
              </Link>
            }
          />
        )}

        {isLoading && (
          <div className="grid gap-3 md:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-44 w-full" />
            ))}
          </div>
        )}

        {objectives.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {objectives.map((o) => (
              <ObjectiveCardView key={o.projectId} objective={o} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ObjectiveCardView({ objective: o }: { objective: ObjectiveCard }) {
  const meta = HEALTH_META[o.health];
  const HealthIcon = meta.icon;
  return (
    <SectionCard className="flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold">{o.name}</h2>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {o.client ?? "No client"} · {o.projectStatus}
          </p>
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
            meta.chip,
          )}
        >
          <HealthIcon className="size-3" />
          {meta.label}
        </span>
      </div>

      {/* Progress */}
      <div className="mt-4">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Progress</span>
          <span className={cn("font-mono font-semibold", meta.text)}>{o.progress}%</span>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
          <div className={cn("h-full rounded-full", meta.bar)} style={{ width: `${o.progress}%` }} />
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          {o.doneCommitments} done · {o.openCommitments} open
          {o.overdueCommitments > 0 ? (
            <span className="text-danger"> · {o.overdueCommitments} overdue</span>
          ) : null}{" "}
          of {o.totalCommitments}
        </p>
      </div>

      <p className="mt-3 text-sm text-foreground/85">{o.insight}</p>

      <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Users className="size-3.5" />
          {o.owners.length} owner{o.owners.length === 1 ? "" : "s"}
        </span>
        <span className="inline-flex items-center gap-1">
          <MomentumIcon m={o.momentum} />
          {o.momentum === "up" ? "Building" : o.momentum === "down" ? "Slowing" : "Steady"}
        </span>
        {o.revenueTied > 0 && (
          <span className="font-mono text-foreground">{formatINR(o.revenueTied)}</span>
        )}
      </div>
    </SectionCard>
  );
}
