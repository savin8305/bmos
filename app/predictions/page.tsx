"use client";

import { useState } from "react";
import useSWR from "swr";
import {
  BarChart,
  Bar,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from "recharts";
import {
  Activity,
  AlertTriangle,
  Clock,
  TrendingDown,
  ChevronDown,
  RefreshCw,
  Sparkles,
  Info,
  Save,
  Check,
  X,
  Target,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatINR } from "@/lib/invoices";
import { cn } from "@/lib/utils";
import type { PredictionData, EarlyWarning, ChurnRisk, DeadlineRisk } from "@/lib/predictions";

interface AccuracyRow {
  predictionType: string;
  totalMade: number;
  correct: number;
  wrong: number;
  accuracyRate: number;
}
interface PredRow {
  id: string;
  type: string;
  title: string;
  detail: string | null;
  confidence: number;
  wasCorrect: boolean | null;
}
interface AccuracyResp {
  accuracy: AccuracyRow[];
  recent: PredRow[];
  activeList: PredRow[];
  overallRate: number | null;
  totalResolved: number;
}

const TYPE_LABEL: Record<string, string> = {
  health: "Health",
  churn_risk: "Churn risk",
  deadline_risk: "Deadline risk",
  early_warning: "Early warning",
};

const SEV: Record<EarlyWarning["severity"], { color: string; bg: string; label: string }> = {
  critical: { color: "text-danger", bg: "bg-danger/10 border-danger/30", label: "Critical" },
  high: { color: "text-warning", bg: "bg-warning/10 border-warning/30", label: "High" },
  medium: { color: "text-brand", bg: "bg-brand/10 border-brand/30", label: "Medium" },
};

function riskColor(p: number) {
  return p >= 70 ? "text-danger" : p >= 40 ? "text-warning" : "text-success";
}
function riskHex(p: number) {
  return p >= 70 ? "hsl(var(--danger))" : p >= 40 ? "hsl(var(--warning))" : "hsl(var(--success))";
}

export default function PredictionsPage() {
  const { data, error, isLoading, mutate, isValidating } = useSWR<PredictionData>("/api/predictions/data");
  const { data: acc, mutate: mutateAcc } = useSWR<AccuracyResp>("/api/predictions/accuracy");
  const [snapping, setSnapping] = useState(false);

  async function snapshot() {
    setSnapping(true);
    try {
      await fetch("/api/predictions/snapshot", { method: "POST" });
      await mutateAcc();
    } finally {
      setSnapping(false);
    }
  }
  async function feedback(id: string, correct: boolean) {
    await fetch("/api/predictions/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, correct }),
    });
    mutateAcc();
  }

  return (
    <div>
      <PageHeader
        title="Predictions"
        subtitle="Your business's future, projected from its own patterns."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={snapshot} disabled={snapping}>
              <Save className={cn("size-4", snapping && "animate-pulse")} /> Save snapshot
            </Button>
            <Button variant="outline" size="sm" onClick={() => mutate()} disabled={isValidating}>
              <RefreshCw className={cn("size-4", isValidating && "animate-spin")} /> Refresh
            </Button>
          </>
        }
      />

      <div className="space-y-6 px-6 py-6 md:px-8">
        {isLoading ? (
          <div className="space-y-6">
            <Skeleton className="h-40 w-full rounded-2xl" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
        ) : error || !data ? (
          <EmptyState
            icon={<AlertTriangle className="size-7" />}
            title="Couldn't compute predictions"
            description="Something went wrong reading your historical data."
            action={<Button variant="outline" onClick={() => mutate()}>Retry</Button>}
          />
        ) : (
          <>
            {/* Health + warnings */}
            <div className="grid gap-6 lg:grid-cols-3">
              <HealthGauge data={data} />
              <div className="lg:col-span-2">
                <SectionCard title="Active early warnings" subtitle="Signals detected 2–6 weeks before they usually bite.">
                  {data.warnings.length === 0 ? (
                    <p className="flex items-center gap-2 text-sm text-success">
                      <Sparkles className="size-4" /> No early warnings. The signals look calm.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {data.warnings.map((w) => (
                        <WarningRow key={w.id} w={w} />
                      ))}
                    </div>
                  )}
                </SectionCard>
              </div>
            </div>

            {/* Revenue forecast */}
            <SectionCard
              title="Revenue forecast"
              subtitle="Last 6 months collected (solid) and the next 3 months projected (light)."
              action={
                <div className="hidden gap-3 font-mono text-xs text-muted-foreground sm:flex">
                  <span>30d <span className="font-semibold text-foreground">{formatINR(data.revenue.next30)}</span></span>
                  <span>60d <span className="font-semibold text-foreground">{formatINR(data.revenue.next60)}</span></span>
                  <span>90d <span className="font-semibold text-foreground">{formatINR(data.revenue.next90)}</span></span>
                </div>
              }
            >
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.revenue.series} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      stroke="hsl(var(--muted-foreground))"
                      tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                    />
                    <Tooltip
                      formatter={(v: unknown) => formatINR(Number(v))}
                      contentStyle={{ fontSize: 12, borderRadius: 8 }}
                    />
                    <Bar dataKey="actual" name="Collected" fill="hsl(var(--success))" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="forecast" name="Forecast" fill="hsl(var(--brand))" fillOpacity={0.45} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            {/* Matrix + deadline risk */}
            <div className="grid gap-6 lg:grid-cols-2">
              <SectionCard title="Client risk matrix" subtitle="Top-right = high churn risk AND high revenue. Intervene here first.">
                <ClientMatrix churn={data.churn} />
              </SectionCard>

              <SectionCard title="Commitments likely to miss deadline" subtitle="Ranked by predicted miss probability.">
                {data.deadlineRisks.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No open commitments to assess.</p>
                ) : (
                  <div className="space-y-2">
                    {data.deadlineRisks.slice(0, 8).map((d) => (
                      <DeadlineRow key={d.id} d={d} />
                    ))}
                  </div>
                )}
              </SectionCard>
            </div>

            {/* Churn "why" explainer */}
            <SectionCard title="Clients at churn risk" subtitle="Why each is flagged — the exact signals we detected.">
              {data.churn.length === 0 ? (
                <p className="text-sm text-muted-foreground">No clients to assess yet.</p>
              ) : (
                <div className="space-y-2">
                  {data.churn.slice(0, 6).map((c) => (
                    <ChurnRow key={c.clientId} c={c} />
                  ))}
                </div>
              )}
            </SectionCard>

            {/* Accuracy / feedback loop */}
            <AccuracySection acc={acc} onFeedback={feedback} onSnapshot={snapshot} snapping={snapping} />
          </>
        )}
      </div>
    </div>
  );
}

function HealthGauge({ data }: { data: PredictionData }) {
  const { score, label, components } = data.health;
  const color = score >= 70 ? "hsl(var(--success))" : score >= 40 ? "hsl(var(--warning))" : "hsl(var(--danger))";
  const r = 52;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - score / 100);
  return (
    <div className="flex flex-col items-center rounded-2xl border border-border bg-card p-6">
      <p className="mb-3 flex items-center gap-1.5 self-start text-sm font-semibold">
        <Activity className="size-4 text-brand" /> Business Health
      </p>
      <div className="relative flex size-36 items-center justify-center">
        <svg className="size-36 -rotate-90" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth="10" />
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="absolute flex flex-col items-center">
          <span className="font-mono text-4xl font-bold" style={{ color }}>
            {score}
          </span>
          <span className="text-xs font-medium" style={{ color }}>
            {label}
          </span>
        </div>
      </div>
      <div className="mt-5 w-full space-y-2">
        {components.map((c) => (
          <div key={c.label}>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">{c.label}</span>
              <span className="font-mono">{c.value}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full",
                  c.value >= 70 ? "bg-success" : c.value >= 40 ? "bg-warning" : "bg-danger",
                )}
                style={{ width: `${c.value}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function WarningRow({ w }: { w: EarlyWarning }) {
  const [open, setOpen] = useState(false);
  const sev = SEV[w.severity];
  return (
    <div className={cn("rounded-lg border", sev.bg)}>
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
        <AlertTriangle className={cn("size-4 shrink-0", sev.color)} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{w.title}</span>
        </span>
        <span className={cn("shrink-0 font-mono text-xs", sev.color)}>{w.confidence}%</span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="border-t border-border/50 px-3 py-2.5 pl-10 text-sm text-muted-foreground">
          {w.detail}
          <span className={cn("mt-1 block text-xs font-medium", sev.color)}>
            {sev.label} · {w.confidence}% confidence
          </span>
        </div>
      )}
    </div>
  );
}

function DeadlineRow({ d }: { d: DeadlineRisk }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-border">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
        <Clock className={cn("size-4 shrink-0", riskColor(d.probability))} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{d.task}</span>
          <span className="block truncate text-xs text-muted-foreground">{d.owner}</span>
        </span>
        <span className={cn("shrink-0 font-mono text-sm font-semibold", riskColor(d.probability))}>
          {d.probability}%
        </span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <ul className="space-y-1 border-t border-border px-3 py-2.5 pl-10 text-xs text-muted-foreground">
          {d.factors.map((f) => (
            <li key={f} className="flex items-start gap-1.5">
              <Info className="mt-0.5 size-3 shrink-0" /> {f}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ClientMatrix({ churn }: { churn: ChurnRisk[] }) {
  if (churn.length === 0) {
    return <p className="text-sm text-muted-foreground">No clients to plot yet.</p>;
  }
  const points = churn.map((c) => ({ name: c.name, x: c.probability, y: c.revenueAtRisk, prob: c.probability }));
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis
            type="number"
            dataKey="x"
            name="Churn %"
            domain={[0, 100]}
            tick={{ fontSize: 11 }}
            stroke="hsl(var(--muted-foreground))"
            tickFormatter={(v: number) => `${v}%`}
          />
          <YAxis
            type="number"
            dataKey="y"
            name="Revenue at risk"
            tick={{ fontSize: 11 }}
            stroke="hsl(var(--muted-foreground))"
            tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
          />
          <ZAxis range={[80, 80]} />
          <Tooltip
            cursor={{ strokeDasharray: "3 3" }}
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const p = payload[0]?.payload as { name: string; x: number; y: number } | undefined;
              if (!p) return null;
              return (
                <div className="rounded-lg border border-border bg-card p-2 text-xs shadow-sm">
                  <p className="font-medium">{p.name}</p>
                  <p className="text-muted-foreground">Churn risk: {p.x}%</p>
                  <p className="text-muted-foreground">Revenue at risk: {formatINR(p.y)}</p>
                </div>
              );
            }}
          />
          <Scatter data={points}>
            {points.map((p, i) => (
              <Cell key={i} fill={riskHex(p.prob)} />
            ))}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}

function ChurnRow({ c }: { c: ChurnRisk }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-border">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
        <TrendingDown className={cn("size-4 shrink-0", riskColor(c.probability))} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{c.name}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {formatINR(c.revenueAtRisk)} at risk · {c.relationshipDays}d relationship
          </span>
        </span>
        <span className={cn("shrink-0 font-mono text-sm font-semibold", riskColor(c.probability))}>{c.probability}%</span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <ul className="space-y-1 border-t border-border px-3 py-2.5 pl-10 text-xs text-muted-foreground">
          {c.signals.map((s) => (
            <li key={s} className="flex items-start gap-1.5">
              <Info className="mt-0.5 size-3 shrink-0" /> {s}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AccuracySection({
  acc,
  onFeedback,
  onSnapshot,
  snapping,
}: {
  acc: AccuracyResp | undefined;
  onFeedback: (id: string, correct: boolean) => void;
  onSnapshot: () => void;
  snapping: boolean;
}) {
  const hasHistory = acc && acc.totalResolved > 0;
  return (
    <SectionCard
      title="Prediction accuracy"
      subtitle="Confirm outcomes — the model's track record sharpens for your business over time."
    >
      {!acc || (acc.activeList.length === 0 && acc.totalResolved === 0) ? (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <Target className="size-8 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">
            No tracked predictions yet. Save a snapshot to start measuring accuracy.
          </p>
          <Button size="sm" onClick={onSnapshot} disabled={snapping}>
            <Save className={cn("size-4", snapping && "animate-pulse")} /> Save snapshot
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Overall + per-type */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-xl bg-muted/50 px-4 py-3 text-center">
              <div className="font-mono text-2xl font-bold">{acc.overallRate ?? "—"}{acc.overallRate != null ? "%" : ""}</div>
              <div className="text-[11px] text-muted-foreground">overall accuracy ({acc.totalResolved} resolved)</div>
            </div>
            <div className="flex flex-1 flex-wrap gap-2">
              {acc.accuracy.map((a) => (
                <span key={a.predictionType} className="rounded-lg border border-border px-2.5 py-1.5 text-xs">
                  <span className="text-muted-foreground">{TYPE_LABEL[a.predictionType] ?? a.predictionType}: </span>
                  <span className="font-mono font-medium">{Math.round(a.accuracyRate * 100)}%</span>
                  <span className="text-muted-foreground"> ({a.correct}/{a.totalMade})</span>
                </span>
              ))}
            </div>
          </div>

          {/* Active predictions awaiting outcome */}
          {acc.activeList.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Tracked predictions — was it right?
              </p>
              <div className="space-y-2">
                {acc.activeList.slice(0, 8).map((p) => (
                  <div key={p.id} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{p.title}</span>
                      <span className="text-[11px] text-muted-foreground">{TYPE_LABEL[p.type] ?? p.type} · {p.confidence}%</span>
                    </span>
                    <button
                      onClick={() => onFeedback(p.id, true)}
                      className="flex size-7 items-center justify-center rounded-md text-success hover:bg-success/10"
                      title="Prediction was correct"
                      aria-label="Correct"
                    >
                      <Check className="size-4" />
                    </button>
                    <button
                      onClick={() => onFeedback(p.id, false)}
                      className="flex size-7 items-center justify-center rounded-md text-danger hover:bg-danger/10"
                      title="Prediction was wrong"
                      aria-label="Wrong"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recently resolved */}
          {hasHistory && acc.recent.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Recently resolved</p>
              <div className="space-y-1.5">
                {acc.recent.map((p) => (
                  <div key={p.id} className="flex items-center gap-2 text-sm">
                    {p.wasCorrect === true ? (
                      <Check className="size-4 shrink-0 text-success" />
                    ) : p.wasCorrect === false ? (
                      <X className="size-4 shrink-0 text-danger" />
                    ) : (
                      <Info className="size-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">{p.title}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </SectionCard>
  );
}
