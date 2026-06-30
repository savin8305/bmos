"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Loader2, Download, FileText, Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/PageHeader";
import { cn } from "@/lib/utils";
import type { ReportConfig, ReportType } from "@/lib/types";

interface ReportResult {
  title: string;
  columns: string[];
  rows: (string | number)[][];
  summary: Record<string, string | number>;
}

const TYPES: { value: ReportType; label: string; description: string }[] = [
  { value: "commitments", label: "Commitment Report", description: "Owner, client, deadline and status." },
  { value: "invoices", label: "Invoice & Collections", description: "Amounts, due dates and payment status." },
  { value: "clients", label: "Client Health", description: "Risk scores and outstanding balances." },
  { value: "team", label: "Team Performance", description: "Per-member completion and overdue counts." },
  { value: "executive", label: "Executive Summary", description: "Key KPIs for the period." },
];

const STEPS = ["Report type", "Configure", "Preview & export"];

function isReportType(v: string | null): v is ReportType {
  return !!v && TYPES.some((t) => t.value === v);
}

function ReportBuilder() {
  const params = useSearchParams();
  const initialType: ReportType = isReportType(params.get("type")) ? (params.get("type") as ReportType) : "commitments";

  const [step, setStep] = useState(0);
  const [type, setType] = useState<ReportType>(initialType);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [owner, setOwner] = useState("");
  const [client, setClient] = useState("");
  const [status, setStatus] = useState("");
  const [source, setSource] = useState("");
  const [groupBy, setGroupBy] = useState<NonNullable<ReportConfig["groupBy"]>>("none");

  const [result, setResult] = useState<ReportResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function buildConfig(): ReportConfig {
    return {
      type,
      from: from || undefined,
      to: to || undefined,
      filters: {
        owner: owner || undefined,
        client: client || undefined,
        status: status || undefined,
        source: source || undefined,
      },
      groupBy,
    };
  }

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/analytics/reports/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: buildConfig() }),
      });
      const data = (await res.json()) as ReportResult & { error?: string };
      if (!res.ok || data.error) throw new Error(data.error || "Failed to generate report.");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate report.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  function goToPreview() {
    setStep(2);
    generate();
  }

  function downloadCsv() {
    if (!result) return;
    const escape = (v: string | number) => {
      const s = String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [result.columns.map(escape).join(",")];
    for (const row of result.rows) lines.push(row.map(escape).join(","));
    const csv = lines.join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    triggerDownload(blob, `${type}-report.csv`);
  }

  async function downloadPdf() {
    setPdfLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/analytics/reports/export/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: buildConfig() }),
      });
      if (!res.ok) throw new Error("Failed to export PDF.");
      const blob = await res.blob();
      triggerDownload(blob, `${type}-report.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to export PDF.");
    } finally {
      setPdfLoading(false);
    }
  }

  function triggerDownload(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <PageHeader
        title="Report Builder"
        subtitle="Configure a custom report in three steps, then export it."
      />

      <div className="space-y-6 px-6 py-6 md:px-8">
        {/* Steps indicator */}
        <div className="flex items-center gap-3">
          {STEPS.map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <span
                className={cn(
                  "flex size-6 items-center justify-center rounded-full text-xs font-semibold",
                  i < step
                    ? "bg-success text-white"
                    : i === step
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground",
                )}
              >
                {i < step ? <Check className="size-3.5" /> : i + 1}
              </span>
              <span className={cn("text-sm", i === step ? "font-medium" : "text-muted-foreground")}>{s}</span>
              {i < STEPS.length - 1 && <span className="mx-1 h-px w-6 bg-border" />}
            </div>
          ))}
        </div>

        {/* Step 1: type */}
        {step === 0 && (
          <Card className="p-6">
            <p className="mb-4 text-sm font-medium">Choose a report type</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setType(t.value)}
                  className={cn(
                    "rounded-lg border p-4 text-left transition-colors",
                    type === t.value ? "border-primary bg-primary/5" : "border-border hover:border-foreground/20",
                  )}
                >
                  <div className="text-sm font-medium">{t.label}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{t.description}</div>
                </button>
              ))}
            </div>
            <div className="mt-6 flex justify-end">
              <Button onClick={() => setStep(1)}>Next</Button>
            </div>
          </Card>
        )}

        {/* Step 2: configure */}
        {step === 1 && (
          <Card className="p-6">
            <p className="mb-4 text-sm font-medium">Configure filters</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="from">From</Label>
                <Input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="to">To</Label>
                <Input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="owner">Owner</Label>
                <Input id="owner" value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Any owner" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="client">Client</Label>
                <Input id="client" value={client} onChange={(e) => setClient(e.target.value)} placeholder="Any client" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="status">Status</Label>
                <Input id="status" value={status} onChange={(e) => setStatus(e.target.value)} placeholder="Any status" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="source">Source</Label>
                <Input id="source" value={source} onChange={(e) => setSource(e.target.value)} placeholder="Any source" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="groupBy">Group by</Label>
                <Select
                  id="groupBy"
                  value={groupBy}
                  onChange={(e) => setGroupBy(e.target.value as NonNullable<ReportConfig["groupBy"]>)}
                >
                  <option value="none">None</option>
                  <option value="owner">Owner</option>
                  <option value="client">Client</option>
                  <option value="project">Project</option>
                </Select>
              </div>
            </div>
            <div className="mt-6 flex justify-between">
              <Button variant="outline" onClick={() => setStep(0)}>
                Back
              </Button>
              <Button onClick={goToPreview}>Generate preview</Button>
            </div>
          </Card>
        )}

        {/* Step 3: preview + export */}
        {step === 2 && (
          <Card className="p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium">{result?.title ?? "Preview"}</p>
              <div className="flex gap-2">
                <Button variant="outline" onClick={downloadCsv} disabled={!result}>
                  <Download className="size-4" /> Download CSV
                </Button>
                <Button variant="outline" onClick={downloadPdf} disabled={!result || pdfLoading}>
                  {pdfLoading ? <Loader2 className="size-4 animate-spin" /> : <FileText className="size-4" />} Download PDF
                </Button>
                <Button variant="ghost" disabled title="Coming soon">
                  <Clock className="size-4" /> Schedule (coming soon)
                </Button>
              </div>
            </div>

            {error && (
              <p className="mb-4 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
                {error}
              </p>
            )}

            {loading ? (
              <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Generating report…
              </div>
            ) : result ? (
              <>
                {result.columns.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-border bg-card">
                    <table className="w-full text-sm">
                      <thead className="border-b border-border bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                        <tr>
                          {result.columns.map((c) => (
                            <th key={c} className="px-3 py-2 text-left font-medium">
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {result.rows.length === 0 ? (
                          <tr>
                            <td colSpan={result.columns.length} className="px-3 py-6 text-center text-muted-foreground">
                              No rows match the selected filters.
                            </td>
                          </tr>
                        ) : (
                          result.rows.map((row, ri) => (
                            <tr key={ri} className="border-b border-border last:border-0 hover:bg-muted/30">
                              {row.map((cell, ci) => (
                                <td key={ci} className="px-3 py-2.5">
                                  {String(cell)}
                                </td>
                              ))}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="mt-6">
                  <p className="mb-2 text-sm font-medium">Summary</p>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {Object.entries(result.summary).map(([label, value]) => (
                      <div key={label} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                        <span className="text-muted-foreground">{label}</span>
                        <span className="font-medium">{String(value)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : null}

            <div className="mt-6 flex justify-between">
              <Button variant="outline" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button variant="ghost" onClick={generate} disabled={loading}>
                {loading ? <Loader2 className="size-4 animate-spin" /> : null} Regenerate
              </Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

export default function ReportBuilderPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center gap-2 px-6 py-10 text-sm text-muted-foreground md:px-8">
          <Loader2 className="size-4 animate-spin" /> Loading builder…
        </div>
      }
    >
      <ReportBuilder />
    </Suspense>
  );
}
