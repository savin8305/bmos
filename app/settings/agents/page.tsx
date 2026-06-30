"use client";

import { useState } from "react";
import useSWR from "swr";
import {
  Bot,
  Wallet,
  CalendarClock,
  RefreshCw,
  Send,
  UserPlus,
  Loader2,
  Play,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { MetricCard } from "@/components/ui/MetricCard";
import { cn } from "@/lib/utils";
import type { AgentView } from "@/lib/types";

const ICONS: Record<string, typeof Bot> = {
  Wallet,
  CalendarClock,
  RefreshCw,
  Send,
  UserPlus,
};

function Toggle({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50",
        checked ? "bg-primary" : "bg-muted",
      )}
    >
      <span className={cn("inline-block size-4 transform rounded-full bg-white transition-transform", checked ? "translate-x-6" : "translate-x-1")} />
    </button>
  );
}

export default function AgentSettingsPage() {
  const { data, isLoading, mutate } = useSWR<{ agents: AgentView[] }>("/api/agents");
  const agents = data?.agents ?? [];

  return (
    <div>
      <header className="border-b border-border px-6 py-5 md:px-8">
        <Link href="/settings" className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" /> Settings
        </Link>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Bot className="size-6 text-brand" />
          AI Agents
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Turn agents on when you trust them. Everything they do still routes through{" "}
          <Link href="/settings/governance" className="text-brand underline">
            governance
          </Link>{" "}
          and waits for your approval by default.
        </p>
      </header>

      <div className="mx-auto max-w-3xl space-y-4 px-6 py-6 md:px-8">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-40 w-full" />)
        ) : (
          agents.map((a) => <AgentCard key={a.id} agent={a} onChange={() => mutate()} />)
        )}
      </div>
    </div>
  );
}

function AgentCard({ agent, onChange }: { agent: AgentView; onChange: () => void }) {
  const Icon = ICONS[agent.icon] ?? Bot;
  const [busy, setBusy] = useState(false);
  const [running, setRunning] = useState(false);
  const [runMsg, setRunMsg] = useState<string | null>(null);
  const [overdueDays, setOverdueDays] = useState<number>(Number(agent.config.overdueDays ?? 5));

  async function patch(body: Record<string, unknown>) {
    setBusy(true);
    try {
      await fetch(`/api/agents/${agent.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      onChange();
    } finally {
      setBusy(false);
    }
  }

  async function runNow() {
    setRunning(true);
    setRunMsg(null);
    try {
      const res = await fetch(`/api/agents/${agent.id}/run`, { method: "POST" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Run failed.");
      setRunMsg(`Proposed ${body.proposed}, executed ${body.executed}, skipped ${body.skipped}.`);
      onChange();
    } catch (e) {
      setRunMsg(e instanceof Error ? e.message : "Run failed.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-brand/15 text-brand">
            <Icon className="size-5" />
          </div>
          <div className="max-w-lg">
            <p className="font-semibold">{agent.name}</p>
            <p className="text-sm text-muted-foreground">{agent.description}</p>
            <p className="mt-1 text-xs italic text-muted-foreground">e.g. {agent.example}</p>
          </div>
        </div>
        <Toggle checked={agent.enabled} onChange={(v) => patch({ enabled: v })} disabled={busy} />
      </div>

      {/* Triggers */}
      <div className="mt-3 flex flex-wrap gap-2">
        {agent.triggers.map((t, i) => (
          <span key={i} className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {t.description}
          </span>
        ))}
      </div>

      {/* Trigger config (collections only) */}
      {agent.id === "collections_agent" && (
        <div className="mt-3 flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Follow up after</span>
          <Input
            type="number"
            min={1}
            max={60}
            value={overdueDays}
            onChange={(e) => setOverdueDays(Number(e.target.value))}
            onBlur={() => overdueDays !== Number(agent.config.overdueDays ?? 5) && patch({ config: { overdueDays } })}
            className="h-8 w-20"
          />
          <span className="text-muted-foreground">days overdue</span>
        </div>
      )}

      {/* Stats */}
      <div className="mt-4 grid grid-cols-4 gap-2">
        {(["proposed", "approved", "rejected", "executed"] as const).map((k) => (
          <MetricCard key={k} label={k} value={agent.stats[k]} className="capitalize" />
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={runNow} disabled={running}>
          {running ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
          Run now
        </Button>
        <Link href={`/settings/audit-log?actorType=ai_agent&search=${agent.id}`}>
          <Button size="sm" variant="ghost">
            View activity log <ArrowRight className="size-3.5" />
          </Button>
        </Link>
        {runMsg && <span className="text-xs text-muted-foreground">{runMsg}</span>}
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">
        Stats cover the last 30 days. “Run now” works even while off, so you can preview what it would propose.
      </p>
    </Card>
  );
}
