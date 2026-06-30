"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import { format } from "date-fns";
import {
  Sparkles,
  RefreshCw,
  Gavel,
  ArrowRight,
  AlertTriangle,
  Clock,
  Info,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/ui/SectionCard";
import { cn } from "@/lib/utils";
import { relativeTime } from "@/lib/dates";
import type { AgentActivityItem } from "@/lib/types";

interface BriefingResponse {
  date: string;
  briefing?: string;
  error?: string;
}
interface NotificationRow {
  id: string;
  type: string;
  title: string;
  linkTo: string | null;
  read: boolean;
  createdAt: string;
}

const PROGRESS = ["Reading commitments…", "Checking invoices…", "Scanning client risk…", "Writing your briefing…"];

const NOTIF_DOT: Record<string, string> = {
  critical: "text-danger",
  warning: "text-warning",
  ai: "text-brand",
  info: "text-brand",
  success: "text-success",
};
const NOTIF_ICON: Record<string, typeof Info> = {
  critical: AlertTriangle,
  warning: Clock,
  ai: Sparkles,
  info: Info,
  success: CheckCircle2,
};

export default function ChiefOfStaffPage() {
  const { data, error, isLoading, isValidating, mutate } = useSWR<BriefingResponse>("/api/briefing", {
    revalidateOnFocus: false,
  });
  const { data: notif } = useSWR<{ notifications: NotificationRow[] }>("/api/notifications", {
    refreshInterval: 30000,
  });
  const { data: agents } = useSWR<{ activity: AgentActivityItem[] }>("/api/agents/activity", {
    refreshInterval: 30000,
  });

  // Greeting/date client-side to avoid hydration mismatch.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);
  const greeting = !now
    ? ""
    : now.getHours() < 12
      ? "Good morning"
      : now.getHours() < 17
        ? "Good afternoon"
        : "Good evening";

  const alerts = (notif?.notifications ?? []).slice(0, 5);
  const pending = (agents?.activity ?? []).filter((a) => a.kind === "proposed");

  return (
    <div className="px-6 py-6 md:px-8">
      {/* Greeting */}
      <div className="mb-6">
        <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
          {now ? format(now, "EEEE, d MMMM") : " "}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">{greeting || "Your briefing"}</h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Briefing */}
        <div className="lg:col-span-2">
          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
              <span className="inline-flex items-center gap-2 text-sm font-semibold">
                <span className="flex size-6 items-center justify-center rounded-md bg-brand/15 text-brand">
                  <Sparkles className="size-3.5" />
                </span>
                AI Chief of Staff
              </span>
              <Button variant="ghost" size="sm" onClick={() => mutate()} disabled={isValidating}>
                <RefreshCw className={cn("size-4", isValidating && "animate-spin")} />
                <span className="hidden sm:inline">Regenerate</span>
              </Button>
            </div>

            <div className="px-5 py-5">
              {isLoading ? (
                <div className="space-y-2.5">
                  {PROGRESS.map((p, i) => (
                    <p
                      key={p}
                      className="flex items-center gap-2 text-sm text-muted-foreground"
                      style={{ animationDelay: `${i * 0.15}s` }}
                    >
                      <span className="size-1.5 animate-pulse rounded-full bg-brand" />
                      {p}
                    </p>
                  ))}
                </div>
              ) : error || data?.error ? (
                <p className="text-sm text-muted-foreground">
                  {data?.error || "Couldn't generate the briefing."}{" "}
                  <button onClick={() => mutate()} className="text-brand underline">
                    Try again
                  </button>
                </p>
              ) : (
                <div className="prose-chat max-w-none text-sm text-foreground/90">
                  <ReactMarkdown>{data?.briefing ?? ""}</ReactMarkdown>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right rail */}
        <div className="space-y-6">
          <SectionCard
            title="Needs your decision"
            action={
              pending.length > 0 ? (
                <Link href="/approvals" className="text-xs text-brand hover:underline">
                  View all
                </Link>
              ) : undefined
            }
          >
            {pending.length === 0 ? (
              <p className="text-sm text-muted-foreground">No actions awaiting you. ✓</p>
            ) : (
              <div className="space-y-2">
                {pending.slice(0, 3).map((a) => (
                  <Link
                    key={a.id}
                    href="/approvals"
                    className="flex items-start gap-2 rounded-lg border border-border p-2.5 text-sm transition-colors hover:bg-muted/40"
                  >
                    <Gavel className="mt-0.5 size-4 shrink-0 text-warning" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{a.agentName}</span>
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
              <div className="space-y-1">
                {alerts.map((n) => {
                  const Icon = NOTIF_ICON[n.type] ?? Info;
                  return (
                    <Link
                      key={n.id}
                      href={n.linkTo ?? "#"}
                      className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-muted/40"
                    >
                      <Icon className={cn("size-4 shrink-0", NOTIF_DOT[n.type] ?? "text-muted-foreground")} />
                      <span className="min-w-0 flex-1 truncate">{n.title}</span>
                      <ArrowRight className="size-3.5 shrink-0 text-muted-foreground/50" />
                    </Link>
                  );
                })}
              </div>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
