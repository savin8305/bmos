"use client";

import useSWR from "swr";
import { AlertCircle, TrendingUp } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/lib/utils";
import type { FeedbackStats, VerificationStatus } from "@/lib/types";

const STATUS_META: Record<VerificationStatus, { label: string; variant: "green" | "amber" | "red" | "blue" | "gray" }> = {
  auto_verified: { label: "Auto-verified", variant: "green" },
  human_verified: { label: "Human-verified", variant: "blue" },
  human_corrected: { label: "Human-corrected", variant: "amber" },
  rejected: { label: "Rejected", variant: "red" },
  unverified: { label: "Unverified", variant: "gray" },
};

const FACTOR_LABEL: Record<string, string> = {
  sourceClarity: "Deadline clarity",
  entityResolution: "Owner resolution",
  languageCertainty: "Language certainty",
  contextCompleteness: "Context completeness",
};

export default function AIQualityPage() {
  const { data, error, isLoading } = useSWR<FeedbackStats>("/api/ai/feedback-stats");

  return (
    <div>
      <PageHeader
        title="AI Quality"
        subtitle="How accurate AI extraction is, and where it goes wrong — input for improving extraction prompts over time."
      />

      <div className="space-y-6 px-6 py-6 md:px-8">
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
        ) : error ? (
          <Card className="p-6 text-center text-sm text-muted-foreground">
            Couldn&apos;t load AI quality stats.
          </Card>
        ) : !data ? null : data.totalScored === 0 ? (
          <EmptyState
            icon={<AlertCircle className="size-7" />}
            title="No scored extractions yet"
            description="Once commitments are extracted and reviewed, accuracy trends appear here."
          />
        ) : (
          <>
            {/* Headline metrics */}
            <div className="grid gap-4 sm:grid-cols-3">
              <Metric
                label="Review accuracy"
                value={`${data.overallAccuracy}%`}
                hint="Of items a human reviewed, the share correct as extracted."
                icon={<TrendingUp className="size-5" />}
              />
              <Metric label="Extractions scored" value={String(data.totalScored)} hint="Total AI outputs recorded." />
              <Metric
                label="Auto-verified"
                value={String(data.verificationBreakdown.auto_verified ?? 0)}
                hint="Scored ≥80 — used without review."
              />
            </div>

            {/* Verification breakdown */}
            <Card className="p-5">
              <h2 className="mb-3 text-sm font-semibold">Verification status</h2>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(STATUS_META) as VerificationStatus[]).map((s) => (
                  <Badge key={s} variant={STATUS_META[s].variant} className="gap-1.5">
                    {STATUS_META[s].label}
                    <span className="font-bold tabular-nums">{data.verificationBreakdown[s] ?? 0}</span>
                  </Badge>
                ))}
              </div>
            </Card>

            {/* By source type */}
            <Card className="p-5">
              <h2 className="mb-3 text-sm font-semibold">Accuracy by source</h2>
              {Object.keys(data.bySourceType).length === 0 ? (
                <p className="text-sm text-muted-foreground">No data yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="py-2 text-left font-medium">Source</th>
                        <th className="py-2 text-right font-medium">Total</th>
                        <th className="py-2 text-right font-medium">Auto</th>
                        <th className="py-2 text-right font-medium">Corrected</th>
                        <th className="py-2 text-right font-medium">Rejected</th>
                        <th className="py-2 text-right font-medium">Accuracy</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(data.bySourceType).map(([src, t]) => (
                        <tr key={src} className="border-b border-border last:border-0">
                          <td className="py-2 capitalize">{src}</td>
                          <td className="py-2 text-right tabular-nums">{t.total}</td>
                          <td className="py-2 text-right tabular-nums">{t.autoVerified}</td>
                          <td className="py-2 text-right tabular-nums">{t.corrected}</td>
                          <td className="py-2 text-right tabular-nums">{t.rejected}</td>
                          <td className="py-2 text-right tabular-nums font-medium">
                            {t.corrected + t.rejected === 0 && t.autoVerified === t.total ? "—" : `${t.accuracy}%`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            {/* By confidence factor */}
            <Card className="p-5">
              <h2 className="mb-1 text-sm font-semibold">Average points by confidence factor</h2>
              <p className="mb-3 text-xs text-muted-foreground">
                Low averages flag factors the extractor struggles with (e.g. weak deadline detection).
              </p>
              <div className="space-y-3">
                {Object.entries(data.byConfidenceFactor).map(([key, f]) => {
                  const pct = f.max > 0 ? (f.avgPoints / f.max) * 100 : 0;
                  return (
                    <div key={key}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium">{FACTOR_LABEL[key] ?? key}</span>
                        <span className="tabular-nums text-muted-foreground">
                          avg {f.avgPoints}/{f.max}
                          {f.accuracy > 0 ? ` · ${f.accuracy}% precise when maxed` : ""}
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn(
                            "h-full rounded-full",
                            pct >= 70 ? "bg-success" : pct >= 40 ? "bg-warning" : "bg-danger",
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Correction patterns */}
            <Card className="p-5">
              <h2 className="mb-3 text-sm font-semibold">Common correction patterns</h2>
              {data.commonCorrectionPatterns.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No corrections recorded yet — nothing to learn from so far.
                </p>
              ) : (
                <ul className="space-y-1.5 text-sm">
                  {data.commonCorrectionPatterns.map((p, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1 size-1.5 shrink-0 rounded-full bg-warning" />
                      {p}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-4 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                These patterns are a manual signal for now: use them to refine the extraction prompts
                in <code className="text-foreground">lib/prompts.ts</code>. Improvements show up here
                as accuracy rises over time.
              </p>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: React.ReactNode;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
        {icon && <span className="text-brand">{icon}</span>}
      </div>
      <div className="mt-1 text-3xl font-bold tabular-nums">{value}</div>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}
