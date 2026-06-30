"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  HeartPulse,
  Flame,
  Snowflake,
  ThermometerSun,
  TrendingDown,
  TrendingUp,
  Minus,
  ArrowRight,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Avatar } from "@/components/ui/Avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { formatINR } from "@/lib/invoices";
import { relativeTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { RingStatus } from "@/components/ui/StatusRing";
import type { RelationshipData, AccountCard, Temperature, Trend } from "@/lib/relationships";

const TEMP_META: Record<
  Temperature,
  { label: string; text: string; bar: string; chip: string; ring: RingStatus }
> = {
  warm: {
    label: "Warm",
    text: "text-success",
    bar: "bg-success",
    chip: "bg-success/15 text-success",
    ring: "healthy",
  },
  cooling: {
    label: "Cooling",
    text: "text-warning",
    bar: "bg-warning",
    chip: "bg-warning/15 text-warning",
    ring: "warning",
  },
  cold: {
    label: "Cold",
    text: "text-danger",
    bar: "bg-danger",
    chip: "bg-danger/15 text-danger",
    ring: "critical",
  },
};

function TrendIcon({ trend }: { trend: Trend }) {
  if (trend === "up") return <TrendingUp className="size-3.5 text-success" />;
  if (trend === "down") return <TrendingDown className="size-3.5 text-danger" />;
  return <Minus className="size-3.5 text-muted-foreground" />;
}

export default function RelationshipsPage() {
  const { data, error, isLoading } = useSWR<RelationshipData>("/api/relationships/data");
  const [filter, setFilter] = useState<Temperature | "all">("all");

  const accounts = data?.accounts ?? [];
  const shown = filter === "all" ? accounts : accounts.filter((a) => a.temperature === filter);

  return (
    <div className="min-h-full">
      <PageHeader
        title="Relationship Intelligence"
        subtitle="Which accounts are warming, cooling, or going cold — before they churn."
      />

      <div className="space-y-5 p-6 md:p-8">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="Avg. warmth"
            value={data ? `${data.overallWarmth}` : "—"}
            tone="brand"
            icon={<ThermometerSun className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Warm accounts"
            value={data?.warm ?? "—"}
            tone="success"
            icon={<Flame className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Cooling"
            value={data?.cooling ?? "—"}
            tone="warning"
            icon={<TrendingDown className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Cold / churned"
            value={data?.cold ?? "—"}
            tone="danger"
            icon={<Snowflake className="size-4" />}
            loading={isLoading}
          />
        </div>

        {error && !isLoading && (
          <EmptyState
            icon={<HeartPulse className="size-6" />}
            title="Couldn't compute relationships"
            description={error instanceof Error ? error.message : "Unknown error."}
          />
        )}

        {!error && !isLoading && accounts.length === 0 && (
          <EmptyState
            icon={<Users className="size-6" />}
            title="No client accounts yet"
            description="Add clients and track commitments against them — relationship temperature is computed from that activity."
            action={
              <Link
                href="/clients"
                className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white"
              >
                Go to Clients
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

        {accounts.length > 0 && (
          <>
            {/* Filter pills */}
            <div className="flex flex-wrap items-center gap-2">
              {(["all", "warm", "cooling", "cold"] as const).map((f) => {
                const active = filter === f;
                const count =
                  f === "all"
                    ? accounts.length
                    : accounts.filter((a) => a.temperature === f).length;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors",
                      active
                        ? "bg-brand text-white"
                        : "bg-muted text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {f} ({count})
                  </button>
                );
              })}
            </div>

            <SectionCard
              title="Accounts by relationship health"
              subtitle="Coldest first — these need attention"
              bodyClassName="space-y-2"
            >
              {shown.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No {filter} accounts.
                </p>
              ) : (
                shown.map((a) => <AccountRow key={a.clientId} account={a} />)
              )}
            </SectionCard>
          </>
        )}
      </div>
    </div>
  );
}

function AccountRow({ account: a }: { account: AccountCard }) {
  const [open, setOpen] = useState(false);
  const meta = TEMP_META[a.temperature];

  return (
    <div className="rounded-xl border border-border">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-4 p-3 text-left"
      >
        <Avatar name={a.name} status={meta.ring} pulse={a.temperature === "cold"} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-semibold">{a.name}</p>
            <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", meta.chip)}>
              {meta.label}
            </span>
            <TrendIcon trend={a.trend} />
          </div>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {a.lastTouch ? `Last touch ${relativeTime(a.lastTouch)}` : "No tracked contact"}
            {a.interactions90d > 0 ? ` · ${a.interactions90d} touches / 90d` : ""}
            {a.unpaidBalance > 0 ? ` · ${formatINR(a.unpaidBalance)} outstanding` : ""}
          </p>
        </div>
        <div className="hidden w-40 shrink-0 sm:block">
          <div className="flex items-center justify-between text-[10px] text-muted-foreground">
            <span>Warmth</span>
            <span className={cn("font-mono font-semibold", meta.text)}>{a.warmth}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className={cn("h-full rounded-full", meta.bar)} style={{ width: `${a.warmth}%` }} />
          </div>
        </div>
      </button>

      {open && (
        <div className="border-t border-border px-3 py-3">
          {a.signals.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {a.signals.map((s, i) => (
                <span
                  key={i}
                  className="rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                >
                  {s}
                </span>
              ))}
            </div>
          )}
          <div className="flex items-start gap-2 rounded-lg bg-brand/5 p-3 text-sm">
            <ArrowRight className="mt-0.5 size-4 shrink-0 text-brand" />
            <p>
              <span className="font-medium text-brand">Next step: </span>
              {a.nextStep}
            </p>
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span>Open: <span className="font-mono text-foreground">{a.openCommitments}</span></span>
            <span>Overdue: <span className="font-mono text-foreground">{a.overdueCommitments}</span></span>
            <Link href="/clients" className="text-brand hover:underline">
              View client →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
