"use client";

import { useState } from "react";
import useSWR from "swr";
import {
  ShieldAlert,
  AlertTriangle,
  Users,
  RefreshCw,
  Play,
  Loader2,
  TrendingDown,
  CheckCircle2,
  GitBranch,
  Send,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Avatar } from "@/components/ui/Avatar";
import type { RingStatus } from "@/components/ui/StatusRing";
import { formatINR } from "@/lib/invoices";
import { cn } from "@/lib/utils";
import type { ContinuityData, PersonCard, Tier, SimulationReport } from "@/lib/continuity";
import type { DetectedProcess } from "@/lib/process-dna";

const TIER_META: Record<Tier, { ring: RingStatus; label: string; color: string; barBg: string }> = {
  critical: { ring: "critical", label: "Critical risk", color: "text-danger", barBg: "bg-danger" },
  high: { ring: "warning", label: "High risk", color: "text-warning", barBg: "bg-warning" },
  medium: { ring: "warning", label: "Medium risk", color: "text-warning", barBg: "bg-warning/70" },
  low: { ring: "healthy", label: "Low risk", color: "text-success", barBg: "bg-success" },
};

export default function ContinuityPage() {
  const { data, error, isLoading, mutate, isValidating } = useSWR<ContinuityData>("/api/continuity/data");
  const { data: procData } = useSWR<{ processes: DetectedProcess[] }>("/api/continuity/processes");
  const cards = data?.cards ?? [];
  const processes = procData?.processes ?? [];

  const [transferMsg, setTransferMsg] = useState<string | null>(null);
  async function makeTransfer(card: PersonCard) {
    setTransferMsg(`Creating handover plan for ${card.name}…`);
    try {
      const res = await fetch("/api/continuity/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ personId: card.personId }),
      });
      const b = await res.json();
      if (!res.ok) throw new Error(b.error || "Failed");
      setTransferMsg(`Created ${b.created} handover task${b.created === 1 ? "" : "s"} for ${card.name} — find them on the Dashboard.`);
    } catch (err) {
      setTransferMsg(err instanceof Error ? err.message : "Transfer plan failed.");
    }
  }

  const [personId, setPersonId] = useState("");
  const [days, setDays] = useState(30);
  const [report, setReport] = useState<SimulationReport | null>(null);
  const [simLoading, setSimLoading] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);

  async function runSim(pid: string, d: number) {
    if (!pid) return;
    setSimLoading(true);
    setSimError(null);
    setReport(null);
    try {
      const res = await fetch("/api/continuity/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ personId: pid, days: d }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Simulation failed.");
      setReport(body);
    } catch (err) {
      setSimError(err instanceof Error ? err.message : "Simulation failed.");
    } finally {
      setSimLoading(false);
    }
  }

  function simulateFor(card: PersonCard) {
    setPersonId(card.personId);
    setDays(30);
    runSim(card.personId, 30);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const score = data?.continuityScore ?? 0;
  const scoreTone = score >= 70 ? "text-success" : score >= 40 ? "text-warning" : "text-danger";
  const scoreLabel = score >= 70 ? "Resilient" : score >= 40 ? "Some exposure" : "Fragile";

  return (
    <div>
      <PageHeader
        title="Business Continuity"
        subtitle="Key-person risk — who's irreplaceable, and what breaks if they're away."
        actions={
          <Button variant="outline" size="sm" onClick={() => mutate()} disabled={isValidating}>
            <RefreshCw className={cn("size-4", isValidating && "animate-spin")} /> Refresh
          </Button>
        }
      />

      <div className="space-y-6 px-6 py-6 md:px-8">
        {transferMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-brand/30 bg-brand/10 px-4 py-2.5 text-sm text-brand">
            <Send className="size-4 shrink-0" />
            {transferMsg}
          </div>
        )}
        {isLoading ? (
          <Skeleton className="h-28 w-full rounded-2xl" />
        ) : error ? (
          <EmptyState
            icon={<AlertTriangle className="size-7" />}
            title="Couldn't compute continuity"
            description="Something went wrong reading your data."
            action={<Button variant="outline" onClick={() => mutate()}>Retry</Button>}
          />
        ) : cards.length === 0 ? (
          <EmptyState
            icon={<Users className="size-7" />}
            title="No people to analyze yet"
            description="Continuity risk is derived from commitments linked to people. Add commitments (and rebuild the knowledge graph) to populate this."
          />
        ) : (
          <>
            {/* Score hero */}
            <div
              className={cn(
                "rounded-2xl border border-border bg-gradient-to-br to-card p-6",
                score >= 70 ? "from-success/10" : score >= 40 ? "from-warning/10" : "from-danger/10",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className={cn("flex size-14 items-center justify-center rounded-xl bg-card", scoreTone)}>
                    <ShieldAlert className="size-7" />
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      Business Continuity Score
                    </p>
                    <p className="mt-0.5">
                      <span className={cn("font-mono text-4xl font-bold", scoreTone)}>{score}</span>
                      <span className="text-lg text-muted-foreground">/100</span>
                      <span className={cn("ml-3 text-sm font-medium", scoreTone)}>{scoreLabel}</span>
                    </p>
                  </div>
                </div>
                <p className="max-w-xs text-sm text-muted-foreground">
                  Higher is more resilient. Driven down by people who solely own clients and processes.
                </p>
              </div>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              <MetricCard label="Critical people" value={data?.critical ?? 0} tone="danger" icon={<AlertTriangle className="size-5" />} />
              <MetricCard label="High risk" value={data?.high ?? 0} tone="warning" icon={<TrendingDown className="size-5" />} />
              <MetricCard label="People analyzed" value={data?.totalPeople ?? 0} tone="brand" icon={<Users className="size-5" />} />
            </div>

            {/* Simulation */}
            <SectionCard
              title="What-if simulation"
              subtitle="Pick a person and a duration to see what their absence puts at risk."
            >
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={personId}
                  onChange={(e) => setPersonId(e.target.value)}
                  className="h-9 w-auto min-w-[180px]"
                  aria-label="Select person"
                >
                  <option value="">Select a person…</option>
                  {cards.map((c) => (
                    <option key={c.personId} value={c.personId}>
                      {c.name} ({c.irreplaceabilityScore})
                    </option>
                  ))}
                </Select>
                <div className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 p-0.5">
                  {[30, 60, 90].map((d) => (
                    <button
                      key={d}
                      onClick={() => setDays(d)}
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                        days === d ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
                <Button size="sm" onClick={() => runSim(personId, days)} disabled={!personId || simLoading}>
                  {simLoading ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
                  Run simulation
                </Button>
              </div>

              {simError && <p className="mt-3 text-sm text-danger">{simError}</p>}
              {report && <SimulationReportView report={report} />}
            </SectionCard>

            {/* Team risk cards */}
            <div>
              <h2 className="mb-3 text-sm font-semibold tracking-tight">Team — by irreplaceability</h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {cards.map((c) => (
                  <PersonRiskCard
                    key={c.personId}
                    card={c}
                    onSimulate={() => simulateFor(c)}
                    onTransfer={() => makeTransfer(c)}
                  />
                ))}
              </div>
            </div>

            {/* Process DNA */}
            <SectionCard
              title="Recurring processes (Process DNA)"
              subtitle="Detected from how work actually repeats — who runs it, how reliably, and where it's a single point of failure."
            >
              {processes.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Not enough repeating work to detect processes yet — they emerge as commitments accumulate.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {processes.map((p) => (
                    <ProcessCard key={p.name} p={p} />
                  ))}
                </div>
              )}
            </SectionCard>
          </>
        )}
      </div>
    </div>
  );
}

function PersonRiskCard({
  card,
  onSimulate,
  onTransfer,
}: {
  card: PersonCard;
  onSimulate: () => void;
  onTransfer: () => void;
}) {
  const meta = TIER_META[card.tier];
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-3">
        <Avatar name={card.name} size="lg" status={meta.ring} pulse={card.tier === "critical"} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{card.name}</p>
          <p className="truncate text-xs text-muted-foreground">{card.role ?? "Team member"}</p>
        </div>
        <div className="text-right">
          <div className={cn("font-mono text-xl font-bold leading-none", meta.color)}>
            {card.irreplaceabilityScore}
          </div>
          <div className={cn("mt-1 text-[10px] font-medium uppercase tracking-wide", meta.color)}>
            {meta.label}
          </div>
        </div>
      </div>

      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full", meta.barBg)} style={{ width: `${card.irreplaceabilityScore}%` }} />
      </div>

      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        <span><span className="font-mono text-foreground/80">{card.openCommitments}</span> open</span>
        <span><span className="font-mono text-foreground/80">{card.clientDependencies.length}</span> clients</span>
        <span><span className="font-mono text-foreground/80">{card.dependents}</span> depend on them</span>
      </div>

      {card.clientDependencies.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {card.clientDependencies.slice(0, 3).map((d) => (
            <span
              key={d.client}
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px]",
                d.sole ? "bg-danger/15 text-danger" : "bg-muted text-muted-foreground",
              )}
              title={d.sole ? "Sole handler" : `${d.pct}% of their work`}
            >
              {d.client}
              {d.sole ? " · sole" : ""}
            </span>
          ))}
        </div>
      )}

      <ul className="space-y-1 text-xs text-muted-foreground">
        {card.riskFactors.slice(0, 3).map((r) => (
          <li key={r} className="flex items-start gap-1.5">
            <span className="mt-1 size-1 shrink-0 rounded-full bg-muted-foreground/50" />
            {r}
          </li>
        ))}
      </ul>

      <div className="mt-auto flex items-center justify-between gap-2 pt-1">
        <span className="text-[11px] text-muted-foreground">
          {card.backupCoverage.length > 0
            ? `Backup: ${card.backupCoverage[0].name} (${card.backupCoverage[0].coveragePct}%)`
            : "No backup coverage"}
        </span>
        <div className="flex gap-1.5">
          <Button size="sm" variant="outline" onClick={onTransfer} title="Create handover commitments">
            <Send className="size-3.5" /> Transfer
          </Button>
          <Button size="sm" variant="outline" onClick={onSimulate}>
            <Play className="size-3.5" /> Simulate
          </Button>
        </div>
      </div>
    </div>
  );
}

function ProcessCard({ p }: { p: DetectedProcess }) {
  const atRisk = p.risk === "at_risk";
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <GitBranch className={cn("size-4 shrink-0", atRisk ? "text-danger" : "text-success")} />
          <span className="truncate text-sm font-medium capitalize">{p.name}</span>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium",
            atRisk ? "bg-danger/15 text-danger" : "bg-success/15 text-success",
          )}
        >
          {atRisk ? "At risk" : "Healthy"}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span>Runs by <span className="font-medium text-foreground/80">{p.primaryOwner}</span></span>
        <span><span className="font-mono text-foreground/80">{p.detectedFrom}</span> instances</span>
        {p.avgDurationDays != null && <span><span className="font-mono text-foreground/80">{p.avgDurationDays}d</span> avg</span>}
        <span><span className="font-mono text-foreground/80">{p.successRate}%</span> on time</span>
      </div>
      <p className={cn("mt-2 text-xs", atRisk ? "text-danger" : "text-muted-foreground")}>{p.riskReason}</p>
    </div>
  );
}

function SimulationReportView({ report }: { report: SimulationReport }) {
  const impactColor =
    report.impact === "high" ? "text-danger" : report.impact === "medium" ? "text-warning" : "text-success";
  return (
    <div className="mt-4 space-y-4 rounded-xl border border-border bg-muted/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">
          If <span className="font-semibold">{report.person}</span> is away for{" "}
          <span className="font-mono">{report.days} days</span>
        </p>
        <span className={cn("text-sm font-semibold capitalize", impactColor)}>{report.impact} impact</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Clients at risk
          </p>
          {report.clientsAtRisk.length === 0 ? (
            <p className="text-sm text-muted-foreground">None — clients are shared.</p>
          ) : (
            <ul className="space-y-1.5">
              {report.clientsAtRisk.map((c) => (
                <li key={c.client} className="rounded-lg border border-border bg-card p-2 text-xs">
                  <span className="font-medium">{c.client}</span>
                  <span className="mt-0.5 block text-muted-foreground">{c.coverage}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Commitments at risk ({report.commitmentsAtRisk.length})
          </p>
          {report.commitmentsAtRisk.length === 0 ? (
            <p className="text-sm text-muted-foreground">None due in this window.</p>
          ) : (
            <ul className="space-y-1.5">
              {report.commitmentsAtRisk.slice(0, 5).map((c, i) => (
                <li key={i} className="rounded-lg border border-border bg-card p-2 text-xs">
                  <span className="font-medium">{c.task}</span>
                  <span className="mt-0.5 block text-muted-foreground">{c.coverage}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-lg bg-danger/10 px-3 py-2 text-sm">
        <AlertTriangle className="size-4 shrink-0 text-danger" />
        <span>
          Revenue at risk:{" "}
          <span className="font-mono font-semibold text-danger">{formatINR(report.revenueAtRisk)}</span>
        </span>
      </div>

      <div>
        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          <CheckCircle2 className="size-3.5" /> Recommended actions
        </p>
        <ul className="space-y-1.5">
          {report.recommendedActions.map((a) => (
            <li key={a} className="flex items-start gap-2 text-sm">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand" />
              {a}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
