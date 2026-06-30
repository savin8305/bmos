"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  CartesianGrid,
} from "recharts";
import { CheckCircle2, Clock, Wallet, ShieldAlert } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { formatINR } from "@/lib/invoices";
import { cn } from "@/lib/utils";
import type { AnalyticsOverview, AiInsights } from "@/lib/types";

type Period = "7d" | "30d" | "90d" | "custom";

interface InsightsResp {
  insights: AiInsights | null;
  error?: string;
}

const PERIODS: { value: Period; label: string }[] = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "custom", label: "Custom" },
];

const SOURCE_COLORS = ["#60a5fa", "#34d399", "#fbbf24", "#f87171", "#a78bfa", "#f472b6", "#22d3ee"];

function scoreBadge(score: number): "green" | "amber" | "red" {
  if (score >= 80) return "green";
  if (score >= 60) return "amber";
  return "red";
}

function completionColor(rate: number): string {
  if (rate > 80) return "text-success";
  if (rate >= 60) return "text-warning";
  return "text-danger";
}

export default function AnalyticsPage() {
  const [period, setPeriod] = useState<Period>("30d");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  let overviewUrl = "/api/analytics/overview?period=" + period;
  if (period === "custom" && from && to) {
    overviewUrl += "&from=" + from + "&to=" + to;
  }

  const { data: overview, isLoading } = useSWR<AnalyticsOverview>(overviewUrl);
  const { data: insightsResp } = useSWR<InsightsResp>("/api/analytics/insights");
  const insights = insightsResp?.insights ?? null;

  const scatterData = useMemo(() => {
    if (!overview) return [];
    const map = new Map<string, { name: string; open: number; outstanding: number }>();
    for (const c of overview.commitments.byClient) {
      const e = map.get(c.name) ?? { name: c.name, open: 0, outstanding: 0 };
      e.open = c.total - c.completed;
      map.set(c.name, e);
    }
    for (const i of overview.invoices.byClient) {
      const e = map.get(i.name) ?? { name: i.name, open: 0, outstanding: 0 };
      e.outstanding = i.outstanding;
      map.set(i.name, e);
    }
    return Array.from(map.values());
  }, [overview]);

  const sourceData = useMemo(() => {
    if (!overview) return [];
    return Object.entries(overview.commitments.bySourceType).map(([name, value]) => ({ name, value }));
  }, [overview]);

  const avgResolutionDays = useMemo(() => {
    if (!overview) return 0;
    const owners = overview.team.byOwner;
    if (owners.length === 0) return 0;
    return Math.round(owners.reduce((s, o) => s + o.avgDays, 0) / owners.length);
  }, [overview]);

  return (
    <div>
      <PageHeader
        title="Analytics"
        subtitle="Commitment, revenue, team, and client health trends with AI-detected signals."
      />

      <div className="space-y-6 px-6 py-6 md:px-8">
        {/* Period selector */}
        <div className="flex flex-wrap items-center gap-2">
          {PERIODS.map((p) => (
            <Button
              key={p.value}
              variant={period === p.value ? "default" : "outline"}
              size="sm"
              onClick={() => setPeriod(p.value)}
            >
              {p.label}
            </Button>
          ))}
          {period === "custom" && (
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="w-auto"
              />
              <span className="text-sm text-muted-foreground">to</span>
              <Input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="w-auto"
              />
            </div>
          )}
        </div>

        {/* AI Insights */}
        <Card className="p-4">
          <p className="mb-3 flex items-center gap-2 font-medium">🤖 AI Insights</p>
          {insights ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <p className="text-base font-bold">{insights.headline}</p>
                <Badge variant={scoreBadge(insights.weeklyScore)}>Score {insights.weeklyScore}/100</Badge>
              </div>
              <p className="text-sm text-muted-foreground">{insights.topRecommendation}</p>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Improving
                  </p>
                  <div className="space-y-2">
                    {insights.improving.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No improving metrics.</p>
                    ) : (
                      insights.improving.map((item, i) => (
                        <div key={i} className="rounded-lg border border-border p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium">{item.metric}</span>
                            <span className="text-xs font-medium text-success">
                              {item.change}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">{item.reason}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Declining
                  </p>
                  <div className="space-y-2">
                    {insights.declining.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No declining metrics.</p>
                    ) : (
                      insights.declining.map((item, i) => (
                        <div key={i} className="rounded-lg border border-border p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium">{item.metric}</span>
                            <span className="text-xs font-medium text-danger">
                              {item.change}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">{item.reason}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
              {insights.anomalies.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Anomalies
                  </p>
                  <div className="space-y-2">
                    {insights.anomalies.map((a, i) => (
                      <div key={i} className="rounded-lg border border-border p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium">{a.observation}</span>
                          <Badge variant="amber">{a.significance}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{a.action}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Add an ANTHROPIC_API_KEY to enable AI insights.
            </p>
          )}
        </Card>

        {/* ROW 1: KPI cards */}
        {isLoading || !overview ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <MetricCard
              label="Completion Rate"
              value={`${overview.commitments.completionRate}%`}
              tone="success"
              icon={<CheckCircle2 className="size-5" />}
              trend={
                (overview.commitments.trend ?? 0) > 0
                  ? "up"
                  : (overview.commitments.trend ?? 0) < 0
                    ? "down"
                    : "neutral"
              }
              change={`${Math.abs(overview.commitments.trend ?? 0)}pp vs prev`}
            />
            <MetricCard label="Avg Resolution Days" value={`${avgResolutionDays}d`} tone="brand" icon={<Clock className="size-5" />} />
            <MetricCard label="Collection Rate" value={`${overview.invoices.collectionRate}%`} tone="brand" icon={<Wallet className="size-5" />} />
            <MetricCard label="Avg Client Risk" value={`${overview.clients.avgRiskScore}`} tone="warning" icon={<ShieldAlert className="size-5" />} />
          </div>
        )}

        {isLoading || !overview ? (
          <Skeleton className="h-72 w-full" />
        ) : (
          <>
            {/* ROW 2: trends */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="p-4">
                <p className="mb-3 text-sm font-medium">Commitments — created vs completed</p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={overview.commitments.dailyTrend}
                      margin={{ top: 4, right: 8, left: 8, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                      <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" allowDecimals={false} />
                      <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Line type="monotone" dataKey="created" stroke="hsl(var(--brand))" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="completed" stroke="hsl(var(--success))" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="p-4">
                <p className="mb-3 text-sm font-medium">Invoiced vs collected (monthly)</p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={overview.invoices.monthlyTrend}
                      margin={{ top: 4, right: 8, left: 8, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        stroke="hsl(var(--muted-foreground))"
                        tickFormatter={(v: unknown) => `${Math.round(Number(v) / 1000)}k`}
                      />
                      <Tooltip
                        formatter={(v: unknown) => formatINR(Number(v))}
                        contentStyle={{ fontSize: 12, borderRadius: 8 }}
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="invoiced" fill="hsl(var(--muted-foreground))" fillOpacity={0.35} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="collected" fill="hsl(var(--success))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>

            {/* ROW 3: team table */}
            <Card className="p-4">
              <p className="mb-3 text-sm font-medium">Team performance</p>
              {overview.team.byOwner.length === 0 ? (
                <p className="text-sm text-muted-foreground">No team activity in this period.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-sm">
                    <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">Member</th>
                        <th className="px-3 py-2 text-right font-medium">Assigned</th>
                        <th className="px-3 py-2 text-right font-medium">Completed</th>
                        <th className="px-3 py-2 text-right font-medium">Overdue</th>
                        <th className="px-3 py-2 text-right font-medium">Completion %</th>
                        <th className="px-3 py-2 text-right font-medium">Avg Days</th>
                      </tr>
                    </thead>
                    <tbody>
                      {overview.team.byOwner.map((m) => (
                        <tr key={m.name} className="border-b border-border last:border-0 hover:bg-muted/30">
                          <td className="px-3 py-2.5 font-medium">{m.name}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{m.assigned}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{m.completed}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{m.overdue}</td>
                          <td
                            className={cn(
                              "px-3 py-2.5 text-right font-medium tabular-nums",
                              completionColor(m.completionRate),
                            )}
                          >
                            {m.completionRate}%
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{m.avgDays}d</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            {/* ROW 4: client health scatter */}
            <Card className="p-4">
              <p className="mb-3 text-sm font-medium">Client health — open commitments vs outstanding</p>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis
                      type="number"
                      dataKey="open"
                      name="Open commitments"
                      tick={{ fontSize: 11 }}
                      stroke="hsl(var(--muted-foreground))"
                      allowDecimals={false}
                    />
                    <YAxis
                      type="number"
                      dataKey="outstanding"
                      name="Outstanding"
                      tick={{ fontSize: 11 }}
                      stroke="hsl(var(--muted-foreground))"
                      tickFormatter={(v: unknown) => `${Math.round(Number(v) / 1000)}k`}
                    />
                    <ZAxis range={[80, 80]} />
                    <Tooltip
                      cursor={{ strokeDasharray: "3 3" }}
                      contentStyle={{ fontSize: 12, borderRadius: 8 }}
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const p = payload[0]?.payload as
                          | { name: string; open: number; outstanding: number }
                          | undefined;
                        if (!p) return null;
                        return (
                          <div className="rounded-lg border border-border bg-card p-2 text-xs shadow-sm">
                            <p className="font-medium">{p.name}</p>
                            <p className="text-muted-foreground">Open commitments: {p.open}</p>
                            <p className="text-muted-foreground">Outstanding: {formatINR(p.outstanding)}</p>
                          </div>
                        );
                      }}
                    />
                    <Scatter data={scatterData} fill="hsl(var(--brand))" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* ROW 5 + 6 */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="p-4">
                <p className="mb-3 text-sm font-medium">Commitments by source</p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={sourceData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={50}
                        outerRadius={90}
                        paddingAngle={2}
                      >
                        {sourceData.map((entry, i) => (
                          <Cell key={entry.name} fill={SOURCE_COLORS[i % SOURCE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="p-4">
                <p className="mb-3 text-sm font-medium">Overdue commitment aging</p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      layout="vertical"
                      data={overview.aging}
                      margin={{ top: 4, right: 16, left: 16, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 11 }}
                        stroke="hsl(var(--muted-foreground))"
                        allowDecimals={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="bucket"
                        tick={{ fontSize: 11 }}
                        stroke="hsl(var(--muted-foreground))"
                        width={80}
                      />
                      <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                      <Bar dataKey="count" fill="hsl(var(--danger))" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

