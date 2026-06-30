"use client";

import { useState } from "react";
import useSWR from "swr";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import { Wallet, TrendingDown, Banknote, Hourglass, Info } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatINR } from "@/lib/invoices";
import { cn } from "@/lib/utils";
import type { CashflowData, Scenario } from "@/lib/cashflow";

const SCENARIO_META: Record<Scenario["name"], { label: string; tone: string; bar: string }> = {
  worst: { label: "Worst case", tone: "text-danger", bar: "bg-danger" },
  expected: { label: "Expected", tone: "text-brand", bar: "bg-brand" },
  best: { label: "Best case", tone: "text-success", bar: "bg-success" },
};

const compactINR = (n: number) => {
  const abs = Math.abs(n);
  if (abs >= 1e7) return `₹${(n / 1e7).toFixed(1)}Cr`;
  if (abs >= 1e5) return `₹${(n / 1e5).toFixed(1)}L`;
  if (abs >= 1e3) return `₹${(n / 1e3).toFixed(0)}k`;
  return `₹${n}`;
};

export default function CashflowPage() {
  const [cash, setCash] = useState("");
  const [burn, setBurn] = useState("");

  const params = new URLSearchParams();
  if (cash.trim() && Number(cash) > 0) params.set("currentCash", cash.trim());
  if (burn.trim() && Number(burn) >= 0) params.set("monthlyBurn", burn.trim());
  const qs = params.toString();

  const { data, error, isLoading } = useSWR<CashflowData>(
    `/api/cashflow/data${qs ? `?${qs}` : ""}`,
  );

  const hasCash = data?.assumptions.hasCashBalance;

  return (
    <div className="min-h-full">
      <PageHeader
        title="Cashflow & Runway"
        subtitle="Probability-weighted collections and cash position over the next 13 weeks."
      />

      <div className="space-y-5 p-6 md:p-8">
        {/* Assumption inputs */}
        <SectionCard title="Assumptions" subtitle="Override to model your real position">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">
                Current cash balance (₹)
              </span>
              <Input
                type="number"
                inputMode="numeric"
                value={cash}
                onChange={(e) => setCash(e.target.value)}
                placeholder="e.g. 500000"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">
                Monthly burn (₹){" "}
                {data?.assumptions.burnIsDerived && (
                  <span className="text-muted-foreground/70">
                    · derived: {formatINR(data.assumptions.monthlyBurn)}
                  </span>
                )}
              </span>
              <Input
                type="number"
                inputMode="numeric"
                value={burn}
                onChange={(e) => setBurn(e.target.value)}
                placeholder={
                  data ? String(data.assumptions.monthlyBurn) : "auto from collections"
                }
              />
            </label>
          </div>
          <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" />
            Burn defaults to ~80% of your average monthly collections over the last 6 months. Enter a
            cash balance to project runway.
          </p>
        </SectionCard>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="Outstanding"
            value={data ? compactINR(data.grossOutstanding) : "—"}
            tone="warning"
            icon={<Banknote className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Expected inflow (13w)"
            value={data ? compactINR(data.expectedInflow) : "—"}
            tone="success"
            icon={<Wallet className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Weekly burn"
            value={data ? compactINR(data.assumptions.weeklyBurn) : "—"}
            tone="danger"
            icon={<TrendingDown className="size-4" />}
            loading={isLoading}
          />
          <MetricCard
            label="Runway"
            value={
              !data
                ? "—"
                : !hasCash
                  ? "Set cash"
                  : data.runwayWeeks === null
                    ? "Positive"
                    : `${data.runwayWeeks}w`
            }
            tone={data?.runwayWeeks === null && hasCash ? "success" : "brand"}
            icon={<Hourglass className="size-4" />}
            loading={isLoading}
          />
        </div>

        {error && !isLoading && (
          <EmptyState
            icon={<Wallet className="size-6" />}
            title="Couldn't compute cashflow"
            description={error instanceof Error ? error.message : "Unknown error."}
          />
        )}

        {isLoading && <Skeleton className="h-80 w-full" />}

        {data && (
          <>
            {/* Cash curve */}
            <SectionCard
              title="Projected cash position"
              subtitle={data.runwayLabel}
            >
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={data.weeks} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11 }}
                      className="fill-muted-foreground"
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      className="fill-muted-foreground"
                      tickFormatter={compactINR}
                      tickLine={false}
                      axisLine={false}
                      width={56}
                    />
                    <Tooltip
                      formatter={(value, name) => [
                        formatINR(Number(value)),
                        name === "expectedInflow" ? "Inflow" : "Cash position",
                      ]}
                      contentStyle={{
                        background: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                    />
                    {hasCash && <ReferenceLine y={0} stroke="hsl(var(--danger))" strokeDasharray="4 4" />}
                    <Bar
                      dataKey="expectedInflow"
                      fill="hsl(var(--success))"
                      opacity={0.35}
                      radius={[3, 3, 0, 0]}
                    />
                    {hasCash && (
                      <Line
                        type="monotone"
                        dataKey="cumulativeCash"
                        stroke="hsl(var(--brand))"
                        strokeWidth={2.5}
                        dot={false}
                      />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              {!hasCash && (
                <p className="mt-2 text-center text-xs text-muted-foreground">
                  Bars show expected weekly collections. Enter a cash balance above to overlay the
                  runway curve.
                </p>
              )}
            </SectionCard>

            {/* Scenarios */}
            <div className="grid gap-3 sm:grid-cols-3">
              {data.scenarios.map((s) => {
                const meta = SCENARIO_META[s.name];
                return (
                  <SectionCard key={s.name}>
                    <div className="flex items-center justify-between">
                      <span className={cn("text-sm font-semibold", meta.tone)}>{meta.label}</span>
                      <span className={cn("size-2 rounded-full", meta.bar)} />
                    </div>
                    <p className="mt-3 font-mono text-xl font-bold">{compactINR(s.totalInflow)}</p>
                    <p className="text-xs text-muted-foreground">expected inflow (13w)</p>
                    {hasCash && (
                      <p className="mt-2 text-xs">
                        End cash:{" "}
                        <span
                          className={cn(
                            "font-mono font-semibold",
                            s.endCash >= 0 ? "text-success" : "text-danger",
                          )}
                        >
                          {compactINR(s.endCash)}
                        </span>
                        {s.runwayWeeks !== null && (
                          <span className="text-muted-foreground"> · runway {s.runwayWeeks}w</span>
                        )}
                      </p>
                    )}
                  </SectionCard>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
