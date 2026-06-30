"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import { Download, User, Bot } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import type { ComplianceReport } from "@/lib/types";

function isoDaysAgo(n: number) {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export default function CompliancePage() {
  const [from, setFrom] = useState(isoDaysAgo(30));
  const [to, setTo] = useState(isoDaysAgo(0));

  const query = useMemo(() => {
    const sp = new URLSearchParams({ from, to: `${to}T23:59:59` });
    return `/api/compliance/report?${sp.toString()}`;
  }, [from, to]);

  const { data, isLoading } = useSWR<ComplianceReport>(query);
  const pdfHref = `/api/compliance/report/pdf?from=${from}&to=${to}T23:59:59`;
  const aiAgentTotal = data ? Object.values(data.byActor.ai_agents).reduce((s, n) => s + n, 0) : 0;

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: "Settings", href: "/settings" }]}
        title="Compliance Report"
        subtitle="Show clients and auditors that your AI usage is controlled and fully traceable."
      />

      <div className="mx-auto max-w-3xl space-y-5 px-6 py-6 md:px-8">
        <Card className="flex flex-wrap items-end gap-3 p-4">
          <div className="space-y-1.5">
            <Label>From</Label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-auto" />
          </div>
          <div className="space-y-1.5">
            <Label>To</Label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-auto" />
          </div>
          <a href={pdfHref} download className="ml-auto">
            <Button variant="outline">
              <Download className="size-4" /> Download PDF
            </Button>
          </a>
        </Card>

        {isLoading || !data ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-4">
              <MetricCard label="Total actions" value={data.totalActions} />
              <MetricCard label="By humans" value={data.byActor.human} icon={<User className="size-4" />} tone="brand" />
              <MetricCard label="By AI agents" value={aiAgentTotal} icon={<Bot className="size-4" />} tone="brand" />
              <MetricCard label="Review accuracy" value={`${data.aiAccuracy.overallAccuracy}%`} />
            </div>

            <Card className="p-5">
              <h2 className="mb-3 text-sm font-semibold">Approvals</h2>
              <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                <KV k="Total requests" v={data.approvalStats.totalRequests} />
                <KV k="Approved" v={data.approvalStats.approved} />
                <KV k="Auto-approved" v={data.approvalStats.autoApproved} />
                <KV k="Rejected" v={data.approvalStats.rejected} />
                <KV k="Expired" v={data.approvalStats.expired} />
                <KV k="Pending" v={data.approvalStats.pending} />
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="mb-3 text-sm font-semibold">Data changes</h2>
              {Object.keys(data.dataChanges).length === 0 ? (
                <p className="text-sm text-muted-foreground">No data changes in this period.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="py-2 text-left font-medium">Entity</th>
                      <th className="py-2 text-right font-medium">Created</th>
                      <th className="py-2 text-right font-medium">Updated</th>
                      <th className="py-2 text-right font-medium">Deleted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(data.dataChanges).map(([entity, c]) => (
                      <tr key={entity} className="border-b border-border last:border-0">
                        <td className="py-2">{entity}</td>
                        <td className="py-2 text-right tabular-nums">{c.creates}</td>
                        <td className="py-2 text-right tabular-nums">{c.updates}</td>
                        <td className="py-2 text-right tabular-nums">{c.deletes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>

            <Card className="p-5">
              <h2 className="mb-1 text-sm font-semibold">
                Flagged: low-confidence, never reviewed ({data.flaggedItems.length})
              </h2>
              <p className="mb-3 text-xs text-muted-foreground">
                Items scoring under 50 that no human has reviewed — the honest gaps in coverage.
              </p>
              {data.flaggedItems.length === 0 ? (
                <p className="text-sm text-success">None — every low-confidence item was reviewed.</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {data.flaggedItems.slice(0, 12).map((f) => (
                    <li key={f.id} className="flex items-center justify-between">
                      <span className="capitalize text-muted-foreground">{f.sourceType}</span>
                      <span className="tabular-nums font-medium text-danger">{f.confidenceScore}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        )}
      </div>
    </div>
  );
}

function KV({ k, v }: { k: string; v: number }) {
  return (
    <div className="flex justify-between gap-2 rounded-md bg-muted/40 px-3 py-1.5">
      <span className="text-muted-foreground">{k}</span>
      <span className="font-semibold tabular-nums">{v}</span>
    </div>
  );
}
