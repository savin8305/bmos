"use client";

import useSWR from "swr";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Users,
  RefreshCw,
  Loader2,
  LayoutGrid,
  List as ListIcon,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Avatar } from "@/components/ui/Avatar";
import type { RingStatus } from "@/components/ui/StatusRing";
import { relativeTime } from "@/lib/dates";
import { cn } from "@/lib/utils";

interface ClientRow {
  id: string;
  name: string;
  status: string;
  riskScore: number;
  openCommitments: number;
  overdueCommitments: number;
  projectCount: number;
  lastActivity: string | null;
}

function ringOf(c: ClientRow): RingStatus {
  if (c.status === "churned") return "idle";
  if (c.riskScore >= 60 || c.status === "at-risk") return "critical";
  if (c.riskScore >= 30) return "warning";
  return "healthy";
}

function riskBarColor(score: number): string {
  if (score >= 60) return "bg-danger";
  if (score >= 30) return "bg-warning";
  return "bg-success";
}

function statusVariant(status: string): "red" | "green" | "gray" | "amber" {
  if (status === "at-risk") return "red";
  if (status === "churned") return "gray";
  return "green";
}

export default function ClientsPage() {
  const { data, error, isLoading, mutate } = useSWR<{ clients: ClientRow[] }>("/api/clients");
  const clients = useMemo(() => data?.clients ?? [], [data]);
  const [building, setBuilding] = useState(false);
  const [view, setView] = useState<"list" | "grid">("list");

  const stats = useMemo(() => {
    let healthy = 0,
      watch = 0,
      highRisk = 0;
    for (const c of clients) {
      if (c.riskScore >= 60 || c.status === "at-risk") highRisk++;
      else if (c.riskScore >= 30) watch++;
      else healthy++;
    }
    return { total: clients.length, healthy, watch, highRisk };
  }, [clients]);

  async function buildGraph() {
    setBuilding(true);
    try {
      await fetch("/api/knowledge-graph/build", { method: "POST" });
      await mutate();
    } finally {
      setBuilding(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Clients"
        subtitle="Risk scores derived from open and overdue commitments."
        actions={
          <>
            <div className="hidden items-center gap-0.5 rounded-lg border border-border p-0.5 sm:flex">
              <ViewBtn active={view === "list"} onClick={() => setView("list")} label="List view">
                <ListIcon className="size-4" />
              </ViewBtn>
              <ViewBtn active={view === "grid"} onClick={() => setView("grid")} label="Grid view">
                <LayoutGrid className="size-4" />
              </ViewBtn>
            </div>
            <Button variant="outline" size="sm" onClick={buildGraph} disabled={building}>
              <RefreshCw className={cn("size-4", building && "animate-spin")} />
              Rebuild
            </Button>
          </>
        }
      />

      <div className="space-y-6 px-6 py-6 md:px-8">
        {/* Metrics */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => <MetricCard key={i} loading label="" value="" />)
          ) : (
            <>
              <MetricCard label="Total Clients" value={stats.total} tone="brand" icon={<Users className="size-5" />} />
              <MetricCard label="Healthy" value={stats.healthy} tone="success" icon={<CheckCircle2 className="size-5" />} />
              <MetricCard label="Needs Attention" value={stats.watch} tone="warning" icon={<ShieldAlert className="size-5" />} />
              <MetricCard label="High Risk" value={stats.highRisk} tone="danger" icon={<AlertTriangle className="size-5" />} />
            </>
          )}
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : error ? (
          <EmptyState
            icon={<AlertTriangle className="size-7" />}
            title="Couldn't load clients"
            description="Something went wrong fetching client data."
            action={<Button variant="outline" onClick={() => mutate()}>Retry</Button>}
          />
        ) : clients.length === 0 ? (
          <EmptyState
            icon={<Users className="size-7" />}
            title="No clients yet"
            description="Clients are derived from your commitments. Build the knowledge graph to populate them."
            action={
              <Button onClick={buildGraph} disabled={building}>
                {building ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
                Build graph
              </Button>
            }
          />
        ) : view === "grid" ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {clients.map((c) => (
              <ClientCard key={c.id} c={c} />
            ))}
          </div>
        ) : (
          <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {clients.map((c) => (
              <ClientRowItem key={c.id} c={c} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ViewBtn({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "flex size-7 items-center justify-center rounded-md transition-colors",
        active ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function RiskBar({ score }: { score: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-24 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full", riskBarColor(score))} style={{ width: `${score}%` }} />
      </div>
      <span className="font-mono text-xs tabular-nums text-muted-foreground">{score}</span>
    </div>
  );
}

function ClientRowItem({ c }: { c: ClientRow }) {
  const ring = ringOf(c);
  return (
    <Link href={`/clients/${c.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40">
      <Avatar name={c.name} size="md" status={ring} pulse={c.riskScore >= 75} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium">{c.name}</span>
          <Badge variant={statusVariant(c.status)} className="capitalize">{c.status}</Badge>
        </div>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          <span className="font-mono text-foreground/80">{c.openCommitments}</span> open ·{" "}
          <span className={cn("font-mono", c.overdueCommitments > 0 ? "text-danger" : "text-foreground/80")}>
            {c.overdueCommitments}
          </span>{" "}
          overdue · <span className="font-mono text-foreground/80">{c.projectCount}</span> projects
        </p>
      </div>
      <div className="hidden sm:block">
        <RiskBar score={c.riskScore} />
      </div>
      <span className="hidden w-20 shrink-0 text-right font-mono text-[11px] text-muted-foreground md:block">
        {c.lastActivity ? relativeTime(c.lastActivity) : "—"}
      </span>
      <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

function ClientCard({ c }: { c: ClientRow }) {
  const ring = ringOf(c);
  const topBorder =
    c.riskScore >= 60 ? "border-t-danger" : c.riskScore >= 30 ? "border-t-warning" : "border-t-success";
  return (
    <Link
      href={`/clients/${c.id}`}
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-border border-t-2 bg-card p-4 transition-shadow hover:shadow-md",
        topBorder,
      )}
    >
      <div className="flex items-center gap-3">
        <Avatar name={c.name} size="lg" status={ring} pulse={c.riskScore >= 75} />
        <div className="min-w-0">
          <p className="truncate font-medium">{c.name}</p>
          <Badge variant={statusVariant(c.status)} className="mt-0.5 capitalize">{c.status}</Badge>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <MiniStat label="Open" value={c.openCommitments} />
        <MiniStat label="Overdue" value={c.overdueCommitments} danger={c.overdueCommitments > 0} />
        <MiniStat label="Projects" value={c.projectCount} />
      </div>
      <RiskBar score={c.riskScore} />
    </Link>
  );
}

function MiniStat({ label, value, danger }: { label: string; value: number; danger?: boolean }) {
  return (
    <div className="rounded-lg bg-muted/50 py-2">
      <div className={cn("font-mono text-lg font-bold leading-none", danger && "text-danger")}>{value}</div>
      <div className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
    </div>
  );
}
