"use client";

import { useState } from "react";
import useSWR from "swr";
import {
  PhoneCall,
  Sparkles,
  Loader2,
  TrendingUp,
  Smile,
  CheckSquare,
  Trophy,
  AlertTriangle,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Avatar } from "@/components/ui/Avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { relativeTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { SalesData, SalesCallRow, DealRow } from "@/lib/sales";

function sentimentEmoji(score: number | null): string {
  if (score == null) return "·";
  if (score >= 40) return "😄";
  if (score >= 10) return "🙂";
  if (score >= -15) return "😐";
  if (score >= -50) return "😟";
  return "😣";
}

const DEAL_META: Record<string, { label: string; cls: string }> = {
  active: { label: "Active", cls: "bg-brand/15 text-brand" },
  at_risk: { label: "At risk", cls: "bg-danger/15 text-danger" },
  won: { label: "Won", cls: "bg-success/15 text-success" },
  lost: { label: "Lost", cls: "bg-muted text-muted-foreground" },
  stalled: { label: "Stalled", cls: "bg-warning/15 text-warning" },
};

export default function SalesPage() {
  const { data, isLoading, mutate } = useSWR<SalesData>("/api/sales/data");
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-full">
      <PageHeader
        title="Sales Intelligence"
        subtitle="Every call is a commitment event — calls, sentiment, deals, and rep coaching, unified."
        actions={
          <Button onClick={() => setOpen((o) => !o)}>
            <Plus className="mr-2 size-4" /> Log a call
          </Button>
        }
      />

      <div className="space-y-5 p-6 md:p-8">
        {open && <LogCallForm onDone={() => { setOpen(false); mutate(); }} />}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <MetricCard
            label="Calls this month"
            value={data?.stats.callsThisMonth ?? "—"}
            change={data ? `${data.stats.callsLastMonth} last month` : undefined}
            trend={data && data.stats.callsThisMonth >= data.stats.callsLastMonth ? "up" : "down"}
            tone="brand"
            icon={<PhoneCall className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Processed"
            value={data ? `${data.stats.processed}/${data.stats.totalCalls}` : "—"}
            tone="default"
            icon={<Sparkles className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Call commitments"
            value={data?.stats.commitmentsFromCalls ?? "—"}
            change={data ? `${data.stats.commitmentsFulfilledPct}% fulfilled` : undefined}
            tone="success"
            icon={<CheckSquare className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Avg sentiment"
            value={data ? `${sentimentEmoji(data.stats.avgSentiment)} ${data.stats.avgSentiment > 0 ? "+" : ""}${data.stats.avgSentiment}` : "—"}
            tone="warning"
            icon={<Smile className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Win rate"
            value={data ? `${data.stats.winRate}%` : "—"}
            tone="success"
            icon={<Trophy className="size-4" />}
            loading={isLoading}
          />
        </div>

        {isLoading && <Skeleton className="h-40 w-full" />}

        {data && data.stats.totalCalls === 0 && !open && (
          <EmptyState
            icon={<PhoneCall className="size-6" />}
            title="No calls yet"
            description="Log a call by pasting a transcript or a quick summary — AI extracts the commitments, sentiment, and objections. Phone-platform integrations (Callyzer, Exotel, MyOperator, JustCall) connect in the next step."
            action={<Button onClick={() => setOpen(true)}><Plus className="mr-2 size-4" /> Log your first call</Button>}
          />
        )}

        {data && data.stats.totalCalls > 0 && (
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Recent calls */}
            <SectionCard title="Recent calls" bodyClassName="space-y-2">
              {data.recentCalls.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">No calls.</p>
              ) : (
                data.recentCalls.slice(0, 12).map((c) => <CallRow key={c.id} call={c} />)
              )}
            </SectionCard>

            {/* Deals + reps */}
            <div className="space-y-5">
              <SectionCard
                title="Deal pipeline"
                subtitle={`${data.stats.activeDeals} active · ${data.stats.atRiskDeals} at risk`}
                bodyClassName="space-y-2"
              >
                {data.deals.length === 0 ? (
                  <p className="py-4 text-center text-sm text-muted-foreground">
                    Deals build automatically as you log calls per client.
                  </p>
                ) : (
                  data.deals.slice(0, 8).map((d) => <DealRowView key={d.clientId} deal={d} />)
                )}
              </SectionCard>

              <SectionCard title="Rep leaderboard" bodyClassName="space-y-2">
                {data.reps.length === 0 ? (
                  <p className="py-4 text-center text-sm text-muted-foreground">
                    Reps appear here once their calls are linked to a team member.
                  </p>
                ) : (
                  data.reps.slice(0, 8).map((r) => (
                    <div key={r.personId} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2">
                      <Avatar name={r.name} size="sm" />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.name}</span>
                      <span className="text-xs text-muted-foreground">{r.totalCalls} calls</span>
                      <span className="font-mono text-xs">{sentimentEmoji(r.avgSentiment)}</span>
                    </div>
                  ))
                )}
              </SectionCard>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CallRow({ call: c }: { call: SalesCallRow }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border p-3">
      <span className="mt-0.5 text-lg leading-none">{sentimentEmoji(c.sentimentScore)}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-medium">{c.clientName || "Unknown client"}</p>
          {c.outcome && (
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
              {c.outcome.replace(/_/g, " ")}
            </span>
          )}
        </div>
        {c.summary && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{c.summary}</p>}
        <p className="mt-1 text-[10px] text-muted-foreground/70">
          {c.salesRepName ? `${c.salesRepName} · ` : ""}
          {c.platform} · {relativeTime(c.createdAt)}
          {c.commitmentCount > 0 ? ` · ${c.commitmentCount} commitment${c.commitmentCount === 1 ? "" : "s"}` : ""}
        </p>
      </div>
    </div>
  );
}

function DealRowView({ deal: d }: { deal: DealRow }) {
  const meta = DEAL_META[d.dealStatus] ?? DEAL_META.active;
  const stale = d.daysSinceContact != null && d.daysSinceContact > 7;
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border px-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{d.clientName}</p>
        <p className={cn("text-[11px]", stale ? "text-danger" : "text-muted-foreground")}>
          {d.lastContact ? `Last contact ${relativeTime(d.lastContact)}` : "No contact logged"}
        </p>
      </div>
      {d.riskScore >= 60 && <AlertTriangle className="size-3.5 text-danger" />}
      <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", meta.cls)}>{meta.label}</span>
    </div>
  );
}

function LogCallForm({ onDone }: { onDone: () => void }) {
  const [clientName, setClientName] = useState("");
  const [salesRepName, setSalesRepName] = useState("");
  const [platform, setPlatform] = useState("manual");
  const [transcript, setTranscript] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!transcript.trim() || busy) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/sales/calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript, clientName, salesRepName, platform }),
      });
      const b = await res.json();
      if (!res.ok) throw new Error(b.error || "Failed.");
      setMsg({ kind: "ok", text: `Processed — ${b.saved} commitment${b.saved === 1 ? "" : "s"} captured.${b.call?.sentiment ? ` Sentiment: ${b.call.sentiment}.` : ""}` });
      setTranscript("");
      setTimeout(onDone, 900);
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Failed." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <SectionCard title="Log a call" subtitle="Paste a transcript or a quick summary of what was said.">
      <form onSubmit={submit} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <Input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Client name" />
          <Input value={salesRepName} onChange={(e) => setSalesRepName(e.target.value)} placeholder="Sales rep name" />
          <Select value={platform} onChange={(e) => setPlatform(e.target.value)} aria-label="Source">
            <option value="manual">Manual / summary</option>
            <option value="upload">Uploaded recording</option>
            <option value="whatsapp_voice">WhatsApp voice note</option>
            <option value="in_person">In-person meeting</option>
          </Select>
        </div>
        <Textarea
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="Paste the call transcript, or a summary like: 'Spoke to Acme. They want a proposal by Friday. Priya to send pricing. Client will confirm budget Monday.'"
          className="min-h-[120px] text-sm"
        />
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={busy || !transcript.trim()}>
            {busy ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Sparkles className="mr-2 size-4" />}
            Extract commitments
          </Button>
          {msg && (
            <span className={cn("text-sm", msg.kind === "ok" ? "text-success" : "text-danger")}>{msg.text}</span>
          )}
        </div>
      </form>
    </SectionCard>
  );
}
