"use client";

import useSWR from "swr";
import Link from "next/link";
import { useMemo } from "react";
import {
  Bot,
  Settings,
  Inbox,
  CheckCircle2,
  Send,
  Clock,
  XCircle,
  ArrowRight,
  Gavel,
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
import type { AgentActivityItem } from "@/lib/types";

type Kind = AgentActivityItem["kind"];

const KIND_META: Record<Kind, { icon: typeof Send; color: string; verb: string; ring: RingStatus }> = {
  proposed: { icon: Clock, color: "text-warning", verb: "proposed", ring: "warning" },
  approved: { icon: CheckCircle2, color: "text-brand", verb: "approved", ring: "info" },
  executed: { icon: Send, color: "text-success", verb: "did", ring: "healthy" },
  rejected: { icon: XCircle, color: "text-danger", verb: "was rejected", ring: "critical" },
};

export default function AgentsActivityPage() {
  const { data, isLoading } = useSWR<{ activity: AgentActivityItem[] }>("/api/agents/activity", {
    refreshInterval: 30_000,
  });
  const activity = useMemo(() => data?.activity ?? [], [data]);

  const counts = useMemo(() => {
    const c = { proposed: 0, approved: 0, executed: 0, rejected: 0 };
    for (const a of activity) c[a.kind]++;
    return c;
  }, [activity]);

  return (
    <div>
      <PageHeader
        title="AI Agents"
        subtitle="What your AI agents have proposed and done — updates every 30 seconds."
        actions={
          <>
            <Link href="/approvals">
              <Button variant="outline">
                <Inbox className="size-4" /> Approvals
              </Button>
            </Link>
            <Link href="/settings/agents">
              <Button variant="outline">
                <Settings className="size-4" /> Configure
              </Button>
            </Link>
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
              <MetricCard label="Pending" value={counts.proposed} tone="warning" icon={<Clock className="size-5" />} />
              <MetricCard label="Executed" value={counts.executed} tone="success" icon={<Send className="size-5" />} />
              <MetricCard label="Approved" value={counts.approved} tone="brand" icon={<CheckCircle2 className="size-5" />} />
              <MetricCard label="Rejected" value={counts.rejected} tone="danger" icon={<XCircle className="size-5" />} />
            </>
          )}
        </div>

        {/* Pending decisions banner */}
        {counts.proposed > 0 && (
          <Link
            href="/approvals"
            className="flex items-center gap-3 rounded-lg border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning transition-colors hover:bg-warning/15"
          >
            <Gavel className="size-5 shrink-0" />
            <span>
              <strong>{counts.proposed}</strong> action{counts.proposed === 1 ? "" : "s"} waiting for your
              decision.
            </span>
            <span className="ml-auto inline-flex items-center gap-1 font-medium">
              Review <ArrowRight className="size-4" />
            </span>
          </Link>
        )}

        {/* Activity timeline */}
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : activity.length === 0 ? (
          <EmptyState
            icon={<Bot className="size-7" />}
            title="No agent activity yet"
            description="Enable an agent in settings and hit “Run now”, or wait for its schedule."
            action={
              <Link href="/settings/agents">
                <Button>
                  <Settings className="size-4" /> Configure agents
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {activity.map((a) => {
              const meta = KIND_META[a.kind];
              const Icon = meta.icon;
              const pending = a.kind === "proposed";
              return (
                <Link
                  key={a.id}
                  href={pending ? "/approvals" : `/settings/audit-log?search=${a.approvalId ?? ""}`}
                  className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40"
                >
                  <Avatar name={a.agentName} size="md" status={meta.ring} pulse={pending} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">
                      <span className="font-semibold">{a.agentName}</span>{" "}
                      <span className="text-muted-foreground">{meta.verb}</span> {a.summary}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                      <Icon className={cn("size-3.5", meta.color)} />
                      {relativeTime(a.createdAt)}
                    </p>
                  </div>
                  {pending && (
                    <Badge variant="amber" className="shrink-0">
                      awaiting approval
                    </Badge>
                  )}
                  <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
