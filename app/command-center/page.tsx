"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import { isWithinInterval, startOfWeek, endOfWeek, format } from "date-fns";
import {
  CheckCircle2,
  AlertTriangle,
  CalendarClock,
  CircleDot,
  Plus,
  ClipboardPaste,
  MessageCircleQuestion,
  BarChart3,
  Gavel,
  ArrowRight,
  Info,
  Clock,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SectionCard } from "@/components/ui/SectionCard";
import { Avatar } from "@/components/ui/Avatar";
import { MorningBriefing } from "@/components/MorningBriefing";
import { GettingStarted } from "@/components/activation/GettingStarted";
import { useActivation } from "@/components/activation/useActivation";
import { effectiveStatus } from "@/components/CommitmentTable";
import { ringStatusOf } from "@/components/CommitmentList";
import { isDueToday, relativeTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { Commitment, AgentActivityItem } from "@/lib/types";

interface NotificationRow {
  id: string;
  type: string;
  title: string;
  linkTo: string | null;
  createdAt: string;
}

const NOTIF_ICON: Record<string, typeof Info> = {
  critical: AlertTriangle,
  warning: Clock,
  ai: Sparkles,
  info: Info,
  success: CheckCircle2,
};
const NOTIF_COLOR: Record<string, string> = {
  critical: "text-danger",
  warning: "text-warning",
  ai: "text-brand",
  info: "text-brand",
  success: "text-success",
};

export default function CommandCenterPage() {
  const { data: cData, isLoading } = useSWR<{ commitments: Commitment[] }>("/api/commitments");
  const commitments = useMemo(() => cData?.commitments ?? [], [cData]);
  const { data: notif } = useSWR<{ notifications: NotificationRow[] }>("/api/notifications", {
    refreshInterval: 30000,
  });
  const { data: agents } = useSWR<{ activity: AgentActivityItem[] }>("/api/agents/activity", {
    refreshInterval: 30000,
  });
  const { activation } = useActivation();
  const fresh = activation?.unlockedTier === 0;

  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);
  const greeting = !now
    ? ""
    : now.getHours() < 12
      ? "Good morning"
      : now.getHours() < 17
        ? "Good afternoon"
        : "Good evening";

  const stats = useMemo(() => {
    const wkStart = startOfWeek(new Date(), { weekStartsOn: 1 });
    const wkEnd = endOfWeek(new Date(), { weekStartsOn: 1 });
    let open = 0,
      overdue = 0,
      dueToday = 0,
      doneThisWeek = 0;
    for (const c of commitments) {
      const eff = effectiveStatus(c);
      if (eff === "open") open++;
      if (eff === "overdue") overdue++;
      if (eff !== "done" && eff !== "cancelled" && isDueToday(c.deadline)) dueToday++;
      if (c.status === "done" && isWithinInterval(new Date(c.updatedAt), { start: wkStart, end: wkEnd }))
        doneThisWeek++;
    }
    return { open, overdue, dueToday, doneThisWeek };
  }, [commitments]);

  const priorities = useMemo(() => {
    return commitments
      .filter((c) => {
        const eff = effectiveStatus(c);
        return eff === "overdue" || (eff !== "done" && eff !== "cancelled" && isDueToday(c.deadline));
      })
      .sort((a, b) => {
        const ao = effectiveStatus(a) === "overdue" ? 0 : 1;
        const bo = effectiveStatus(b) === "overdue" ? 0 : 1;
        if (ao !== bo) return ao - bo;
        const ad = a.deadline ? new Date(a.deadline).getTime() : Infinity;
        const bd = b.deadline ? new Date(b.deadline).getTime() : Infinity;
        return ad - bd;
      })
      .slice(0, 6);
  }, [commitments]);

  const pending = (agents?.activity ?? []).filter((a) => a.kind === "proposed").slice(0, 3);
  const alerts = (notif?.notifications ?? []).slice(0, 4);

  const health: "healthy" | "warning" | "critical" =
    stats.overdue > 0 ? "critical" : stats.dueToday > 0 ? "warning" : "healthy";

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-6 py-6 md:px-8">
      {/* Greeting */}
      <div>
        <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
          {now ? format(now, "EEEE, d MMMM") : " "}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">{greeting || "Command Center"}</h1>
      </div>

      {/* Status hero — or the calm getting-started guide for fresh accounts. */}
      {isLoading ? (
        <Skeleton className="h-32 w-full rounded-2xl" />
      ) : fresh ? (
        <GettingStarted variant="full" />
      ) : (
        <>
          <StatusHero health={health} stats={stats} />
          <GettingStarted variant="compact" />
        </>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main column */}
        <div className="space-y-6 lg:col-span-2">
          <MorningBriefing />

          <SectionCard
            title="Today's priorities"
            subtitle="Overdue and due-today commitments, most urgent first."
            action={
              <Link href="/dashboard" className="text-xs text-brand hover:underline">
                View all
              </Link>
            }
          >
            {isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : priorities.length === 0 ? (
              <div className="flex items-center gap-3 rounded-lg bg-success/10 px-4 py-6 text-sm text-success">
                <CheckCircle2 className="size-5 shrink-0" />
                Nothing urgent today. You&apos;re ahead of it. ✓
              </div>
            ) : (
              <div className="-mx-1 space-y-0.5">
                {priorities.map((c) => {
                  const overdue = effectiveStatus(c) === "overdue";
                  return (
                    <Link
                      key={c.id}
                      href="/dashboard"
                      className="flex items-center gap-3 rounded-lg px-1.5 py-2 transition-colors hover:bg-muted/50"
                    >
                      <Avatar name={c.owner} size="sm" status={ringStatusOf(c)} pulse={overdue} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{c.task}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {c.owner}
                          {c.client ? ` · ${c.client}` : ""}
                        </span>
                      </span>
                      <span
                        className={cn(
                          "shrink-0 font-mono text-xs",
                          overdue ? "font-medium text-danger" : "text-muted-foreground",
                        )}
                      >
                        {c.deadline ? relativeTime(c.deadline) : "—"}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </SectionCard>
        </div>

        {/* Right rail */}
        <div className="space-y-6">
          <SectionCard
            title="Needs your decision"
            action={
              pending.length > 0 ? (
                <Link href="/approvals" className="text-xs text-brand hover:underline">
                  All
                </Link>
              ) : undefined
            }
          >
            {pending.length === 0 ? (
              <p className="text-sm text-muted-foreground">No actions awaiting you. ✓</p>
            ) : (
              <div className="space-y-2">
                {pending.map((a) => (
                  <Link
                    key={a.id}
                    href="/approvals"
                    className="flex items-start gap-2 rounded-lg border border-border p-2.5 transition-colors hover:bg-muted/40"
                  >
                    <Gavel className="mt-0.5 size-4 shrink-0 text-warning" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{a.agentName}</span>
                      <span className="block truncate text-xs text-muted-foreground">{a.summary}</span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard
            title="Live alerts"
            action={
              <Link href="/dashboard" className="text-xs text-brand hover:underline">
                Dashboard
              </Link>
            }
          >
            {alerts.length === 0 ? (
              <p className="text-sm text-muted-foreground">You&apos;re all caught up. ✓</p>
            ) : (
              <div className="space-y-0.5">
                {alerts.map((n) => {
                  const Icon = NOTIF_ICON[n.type] ?? Info;
                  return (
                    <Link
                      key={n.id}
                      href={n.linkTo ?? "#"}
                      className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-muted/40"
                    >
                      <Icon className={cn("size-4 shrink-0", NOTIF_COLOR[n.type] ?? "text-muted-foreground")} />
                      <span className="min-w-0 flex-1 truncate">{n.title}</span>
                      <ArrowRight className="size-3.5 shrink-0 text-muted-foreground/50" />
                    </Link>
                  );
                })}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Quick actions">
            <div className="grid grid-cols-2 gap-2">
              <QuickAction href="/dashboard" icon={<Plus className="size-4" />} label="Add commitment" />
              <QuickAction href="/ingest" icon={<ClipboardPaste className="size-4" />} label="Paste notes" />
              <QuickAction href="/ask" icon={<MessageCircleQuestion className="size-4" />} label="Ask AI" />
              <QuickAction href="/analytics" icon={<BarChart3 className="size-4" />} label="Analytics" />
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

function StatusHero({
  health,
  stats,
}: {
  health: "healthy" | "warning" | "critical";
  stats: { open: number; overdue: number; dueToday: number; doneThisWeek: number };
}) {
  const META = {
    healthy: {
      grad: "from-success/10",
      ring: "bg-success/15 text-success",
      icon: CheckCircle2,
      title: "Everything's on track",
      sub: "No overdue commitments. Calm waters ahead.",
    },
    warning: {
      grad: "from-warning/10",
      ring: "bg-warning/15 text-warning",
      icon: CalendarClock,
      title: `${stats.dueToday} due today`,
      sub: "A few things need attention before the day's out.",
    },
    critical: {
      grad: "from-danger/10",
      ring: "bg-danger/15 text-danger",
      icon: AlertTriangle,
      title: `${stats.overdue} overdue commitment${stats.overdue === 1 ? "" : "s"}`,
      sub: "These need your attention now.",
    },
  }[health];
  const Icon = META.icon;

  return (
    <div className={cn("rounded-2xl border border-border bg-gradient-to-br to-card p-6", META.grad)}>
      <div className="flex items-start gap-4">
        <div className={cn("flex size-12 shrink-0 items-center justify-center rounded-xl", META.ring)}>
          <Icon className="size-6" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold tracking-tight">{META.title}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{META.sub}</p>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <HeroStat icon={<CircleDot className="size-4" />} label="Open" value={stats.open} tone="text-brand" />
        <HeroStat icon={<AlertTriangle className="size-4" />} label="Overdue" value={stats.overdue} tone="text-danger" />
        <HeroStat icon={<CalendarClock className="size-4" />} label="Due today" value={stats.dueToday} tone="text-warning" />
        <HeroStat icon={<CheckCircle2 className="size-4" />} label="Done this week" value={stats.doneThisWeek} tone="text-success" />
      </div>
    </div>
  );
}

function HeroStat({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  tone: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card/60 px-3 py-2.5 backdrop-blur-sm">
      <div className={cn("flex items-center gap-1.5", tone)}>
        {icon}
        <span className="font-mono text-xl font-bold leading-none text-foreground">{value}</span>
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function QuickAction({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm font-medium transition-colors hover:border-brand/40 hover:bg-muted/40"
    >
      <span className="text-brand">{icon}</span>
      <span className="truncate">{label}</span>
    </Link>
  );
}
