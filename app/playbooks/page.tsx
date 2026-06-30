"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  Workflow,
  Loader2,
  Play,
  CheckCircle2,
  Wallet,
  HeartPulse,
  ListTodo,
  BellRing,
  ChevronDown,
  Gavel,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { PlaybookReport, PlaybookWithMatches, PlaybookCategory } from "@/lib/playbooks";

const CATEGORY_ICON: Record<PlaybookCategory, typeof Wallet> = {
  collections: Wallet,
  relationships: HeartPulse,
  delivery: ListTodo,
  reminders: BellRing,
};

export default function PlaybooksPage() {
  const { data, error, isLoading, mutate } = useSWR<PlaybookReport>("/api/playbooks");
  const playbooks = data?.playbooks ?? [];

  return (
    <div className="min-h-full">
      <PageHeader
        title="Playbooks"
        subtitle="Turn live business conditions into proposed actions — reviewed before anything happens."
        actions={
          <Link href="/approvals">
            <Button variant="outline">
              <Gavel className="mr-2 size-4" /> Approval inbox
            </Button>
          </Link>
        }
      />

      <div className="space-y-5 p-6 md:p-8">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="Active playbooks"
            value={playbooks.length || "—"}
            tone="brand"
            icon={<Workflow className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Total matches"
            value={data?.totalMatches ?? "—"}
            tone="warning"
            icon={<Play className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Ready to propose"
            value={playbooks.filter((p) => p.matches.length > 0).length || "—"}
            tone="success"
            icon={<CheckCircle2 className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Idle"
            value={playbooks.filter((p) => p.matches.length === 0).length || "—"}
            icon={<ListTodo className="size-4" />}
            loading={isLoading}
          />
        </div>

        {error && !isLoading && (
          <EmptyState
            icon={<Workflow className="size-6" />}
            title="Couldn't evaluate playbooks"
            description={error instanceof Error ? error.message : "Unknown error."}
          />
        )}

        {isLoading && (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-32 w-full" />
            ))}
          </div>
        )}

        {playbooks.map((p) => (
          <PlaybookCard key={p.id} playbook={p} onRan={() => mutate()} />
        ))}
      </div>
    </div>
  );
}

function PlaybookCard({
  playbook: p,
  onRan,
}: {
  playbook: PlaybookWithMatches;
  onRan: () => void;
}) {
  const Icon = CATEGORY_ICON[p.category] ?? Workflow;
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setRunning(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/playbooks/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playbookId: p.id }),
      });
      const b = await res.json();
      if (!res.ok) throw new Error(b.error || "Failed to run.");
      setResult(
        `Created ${b.created} proposal${b.created === 1 ? "" : "s"} — review them in the Approval inbox.`,
      );
      onRan();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run playbook.");
    } finally {
      setRunning(false);
    }
  }

  const hasMatches = p.matches.length > 0;

  return (
    <SectionCard className={cn(!hasMatches && "opacity-70")}>
      <div className="flex items-start gap-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
          <Icon className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold">{p.name}</h2>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                hasMatches ? "bg-warning/15 text-warning" : "bg-muted text-muted-foreground",
              )}
            >
              {p.matches.length} match{p.matches.length === 1 ? "" : "es"}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{p.description}</p>
          <p className="mt-1 text-xs text-muted-foreground/80">
            <span className="font-medium">Trigger:</span> {p.trigger}
          </p>
        </div>
        <Button onClick={run} disabled={!hasMatches || running} className="shrink-0">
          {running ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Play className="mr-2 size-4" />}
          Propose all
        </Button>
      </div>

      {result && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
          <CheckCircle2 className="size-4 shrink-0" />
          {result}
        </div>
      )}
      {error && (
        <div className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </div>
      )}

      {hasMatches && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
          >
            <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
            {open ? "Hide" : "Show"} {p.matches.length} match{p.matches.length === 1 ? "" : "es"}
          </button>
          {open && (
            <div className="mt-2 space-y-1.5">
              {p.matches.map((m) => (
                <div
                  key={m.key}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{m.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{m.subtitle}</p>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">
                    {m.confidence}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </SectionCard>
  );
}
