"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  CartesianGrid,
} from "recharts";
import {
  Plus,
  Upload,
  Wallet,
  AlertTriangle,
  TrendingUp,
  ShieldAlert,
  Copy,
  Check,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { format, subMonths, isSameMonth } from "date-fns";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { AddInvoiceModal } from "@/components/AddInvoiceModal";
import { ImportInvoicesModal } from "@/components/ImportInvoicesModal";
import { PaymentModal } from "@/components/PaymentModal";
import {
  formatINR,
  daysOverdue,
  effectiveInvoiceStatus,
  agingBucket,
  AGING_BUCKETS,
} from "@/lib/invoices";
import { cn } from "@/lib/utils";
import type { Invoice, CollectionInsight } from "@/lib/types";

interface IntelResp {
  invoices: Invoice[];
  insights: CollectionInsight[];
  error?: string;
}

const STATUS_BADGE: Record<string, "blue" | "amber" | "green" | "red" | "gray"> = {
  unpaid: "blue",
  partial: "amber",
  paid: "green",
  overdue: "red",
  disputed: "amber",
  written_off: "gray",
};

function riskColor(score: number): string {
  if (score >= 70) return "bg-danger";
  if (score >= 40) return "bg-warning";
  if (score >= 1) return "bg-warning/60";
  return "bg-success";
}

export default function RevenuePage() {
  const { data, isLoading, mutate, isValidating } = useSWR<IntelResp>(
    "/api/intelligence/invoices",
    { revalidateOnFocus: false },
  );
  const invoices = useMemo(() => data?.invoices ?? [], [data]);
  const insights = data?.insights ?? [];

  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [payInvoice, setPayInvoice] = useState<Invoice | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [riskFilter, setRiskFilter] = useState("all");

  const stats = useMemo(() => {
    const now = new Date();
    let outstanding = 0,
      overdueAmt = 0,
      collectedThisMonth = 0,
      atRisk = 0;
    for (const inv of invoices) {
      const remaining = inv.amount - inv.paidAmount;
      const eff = effectiveInvoiceStatus(inv);
      if (eff !== "paid" && eff !== "written_off") outstanding += remaining;
      if (eff === "overdue") overdueAmt += remaining;
      if (inv.riskScore > 60) atRisk += remaining;
      if (inv.paidDate && isSameMonth(new Date(inv.paidDate), now)) collectedThisMonth += inv.paidAmount;
    }
    return { outstanding, overdueAmt, collectedThisMonth, atRisk };
  }, [invoices]);

  const chartData = useMemo(() => {
    const now = new Date();
    const months = Array.from({ length: 6 }, (_, i) => subMonths(now, 5 - i));
    return months.map((m) => {
      let expected = 0,
        collected = 0;
      for (const inv of invoices) {
        if (isSameMonth(new Date(inv.dueDate), m)) expected += inv.amount;
        if (inv.paidDate && isSameMonth(new Date(inv.paidDate), m)) collected += inv.paidAmount;
      }
      return { month: format(m, "MMM"), Expected: Math.round(expected), Collected: Math.round(collected) };
    });
  }, [invoices]);

  const aging = useMemo(() => {
    const buckets = Object.fromEntries(AGING_BUCKETS.map((b) => [b, { count: 0, amount: 0 }])) as Record<
      string,
      { count: number; amount: number }
    >;
    for (const inv of invoices) {
      const eff = effectiveInvoiceStatus(inv);
      if (eff === "paid" || eff === "written_off") continue;
      const b = agingBucket(inv);
      buckets[b].count++;
      buckets[b].amount += inv.amount - inv.paidAmount;
    }
    return buckets;
  }, [invoices]);

  const filtered = useMemo(() => {
    return invoices.filter((inv) => {
      const eff = effectiveInvoiceStatus(inv);
      if (statusFilter !== "all" && eff !== statusFilter) return false;
      if (riskFilter === "high" && inv.riskScore < 60) return false;
      if (riskFilter === "medium" && (inv.riskScore < 30 || inv.riskScore >= 60)) return false;
      if (riskFilter === "low" && inv.riskScore >= 30) return false;
      return true;
    });
  }, [invoices, statusFilter, riskFilter]);

  async function markPaid(inv: Invoice) {
    const remaining = inv.amount - inv.paidAmount;
    if (remaining <= 0) return;
    await fetch(`/api/invoices/${inv.id}/payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: remaining }),
    });
    mutate();
  }

  async function sendFollowUp(inv: Invoice) {
    await fetch(`/api/invoices/${inv.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markFollowUp: true }),
    });
    mutate();
  }

  return (
    <div>
      <PageHeader
        title="Revenue & Collections"
        subtitle="Outstanding invoices, aging, and AI-suggested collections."
        actions={
          <>
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="size-4" /> Import CSV
            </Button>
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="size-4" /> Add Invoice
            </Button>
          </>
        }
      />

      <div className="space-y-6 px-6 py-6 md:px-8">
        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <MetricCard label="Total Outstanding" value={formatINR(stats.outstanding)} tone="brand" icon={<Wallet className="size-5" />} />
          <MetricCard label="Overdue Amount" value={formatINR(stats.overdueAmt)} tone="danger" icon={<AlertTriangle className="size-5" />} />
          <MetricCard label="Collected This Month" value={formatINR(stats.collectedThisMonth)} tone="success" icon={<TrendingUp className="size-5" />} />
          <MetricCard label="At Risk" value={formatINR(stats.atRisk)} tone="warning" icon={<ShieldAlert className="size-5" />} />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Chart */}
          <Card className="p-4 lg:col-span-2">
            <p className="mb-3 text-sm font-medium">Expected vs Collected (6 months)</p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                  <Tooltip formatter={(v: unknown) => formatINR(Number(v))} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Expected" fill="hsl(var(--muted-foreground))" fillOpacity={0.35} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Collected" fill="hsl(var(--success))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Aging */}
          <Card className="p-4">
            <p className="mb-3 text-sm font-medium">Aging analysis</p>
            <div className="space-y-2">
              {AGING_BUCKETS.map((b, i) => {
                const colors = ["bg-emerald-500", "bg-yellow-400", "bg-amber-500", "bg-orange-500", "bg-red-500"];
                return (
                  <div key={b} className="flex items-center justify-between gap-2 text-sm">
                    <span className="inline-flex items-center gap-2">
                      <span className={cn("inline-block size-2.5 rounded-full", colors[i])} />
                      {b === "Current" ? "Current" : `${b} days`}
                    </span>
                    <span className="text-muted-foreground">
                      {aging[b].count} · <span className="font-medium text-foreground">{formatINR(aging[b].amount)}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-auto min-w-[130px]">
            <option value="all">All statuses</option>
            <option value="unpaid">Unpaid</option>
            <option value="partial">Partial</option>
            <option value="overdue">Overdue</option>
            <option value="paid">Paid</option>
          </Select>
          <Select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)} className="w-auto min-w-[130px]">
            <option value="all">All risk</option>
            <option value="high">High (60+)</option>
            <option value="medium">Medium (30-59)</option>
            <option value="low">Low (&lt;30)</option>
          </Select>
          <Button variant="ghost" size="sm" onClick={() => mutate()} disabled={isValidating} className="ml-auto">
            <RefreshCw className={cn("size-4", isValidating && "animate-spin")} /> Re-score
          </Button>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Invoice list */}
          <div className="lg:col-span-2">
            {isLoading ? (
              <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
            ) : invoices.length === 0 ? (
              <Card className="p-10 text-center text-sm text-muted-foreground">
                No invoices yet. Add one or import a CSV to get started.
              </Card>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full min-w-[760px] text-sm">
                  <thead className="border-b border-border bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">Client</th>
                      <th className="px-3 py-2 text-left font-medium">Invoice #</th>
                      <th className="px-3 py-2 text-left font-medium">Amount</th>
                      <th className="px-3 py-2 text-left font-medium">Due</th>
                      <th className="px-3 py-2 text-left font-medium">Overdue</th>
                      <th className="px-3 py-2 text-left font-medium">Risk</th>
                      <th className="px-3 py-2 text-left font-medium">Status</th>
                      <th className="px-3 py-2 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((inv) => {
                      const eff = effectiveInvoiceStatus(inv);
                      const od = daysOverdue(inv);
                      return (
                        <tr key={inv.id} className="border-b border-border last:border-0 hover:bg-muted/30">
                          <td className="px-3 py-2.5 font-medium">{inv.clientName}</td>
                          <td className="px-3 py-2.5 text-muted-foreground">{inv.invoiceNumber}</td>
                          <td className="px-3 py-2.5 font-mono">{formatINR(inv.amount, inv.currency)}</td>
                          <td className="px-3 py-2.5 font-mono text-muted-foreground">{format(new Date(inv.dueDate), "dd MMM")}</td>
                          <td className={cn("px-3 py-2.5 font-mono", od > 0 && "font-medium text-danger")}>
                            {od > 0 ? `${od}d` : "—"}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1.5">
                              <span className={cn("inline-block size-2 rounded-full", riskColor(inv.riskScore))} />
                              <span className="tabular-nums">{inv.riskScore}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge variant={STATUS_BADGE[eff] ?? "gray"}>{eff}</Badge>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center justify-end gap-1">
                              {eff !== "paid" && (
                                <>
                                  <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => markPaid(inv)}>
                                    Mark paid
                                  </Button>
                                  <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setPayInvoice(inv)}>
                                    Payment
                                  </Button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* AI Collections */}
          <CollectionsPanel insights={insights} invoices={invoices} onFollowUp={sendFollowUp} />
        </div>
      </div>

      <AddInvoiceModal open={addOpen} onClose={() => setAddOpen(false)} onSaved={() => mutate()} />
      <ImportInvoicesModal open={importOpen} onClose={() => setImportOpen(false)} onImported={() => mutate()} />
      <PaymentModal invoice={payInvoice} onClose={() => setPayInvoice(null)} onSaved={() => mutate()} />
    </div>
  );
}

function CollectionsPanel({
  insights,
  invoices,
  onFollowUp,
}: {
  insights: CollectionInsight[];
  invoices: Invoice[];
  onFollowUp: (inv: Invoice) => void;
}) {
  const [copied, setCopied] = useState<string | null>(null);
  const byId = new Map(invoices.map((i) => [i.id, i]));
  const URGENCY: Record<string, "red" | "amber" | "gray"> = { critical: "red", high: "red", medium: "amber", low: "gray" };

  return (
    <Card className="h-fit p-4">
      <p className="mb-3 flex items-center gap-2 font-medium">🤖 Collections Intelligence</p>
      {insights.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No high-risk invoices need follow-up right now. (AI suggestions appear here for invoices with risk ≥ 60 when an
          Anthropic key is configured.)
        </p>
      ) : (
        <div className="space-y-3">
          {insights.map((ins) => {
            const inv = byId.get(ins.invoiceId);
            if (!inv) return null;
            return (
              <div key={ins.invoiceId} className="rounded-lg border border-border p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{inv.clientName}</span>
                  <Badge variant={URGENCY[ins.urgency] ?? "gray"}>{ins.urgency}</Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{formatINR(inv.amount, inv.currency)} · {ins.suggestedAction}</p>
                {ins.messageTemplate && (
                  <div className="mt-2 rounded-md bg-muted/60 p-2 text-xs text-foreground/80">{ins.messageTemplate}</div>
                )}
                <div className="mt-2 flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => {
                      navigator.clipboard?.writeText(ins.messageTemplate || ins.suggestedAction);
                      setCopied(ins.invoiceId);
                      setTimeout(() => setCopied(null), 1500);
                    }}
                  >
                    {copied === ins.invoiceId ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                    Copy message
                  </Button>
                  <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => onFollowUp(inv)}>
                    Follow-up sent
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
