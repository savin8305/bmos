"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import {
  Check,
  Pencil,
  X,
  Inbox,
  Loader2,
  Quote,
  CheckCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfidenceBreakdown } from "@/components/ConfidenceIndicator";
import { relativeTime } from "@/lib/dates";
import type { Priority, ReviewItem } from "@/lib/types";

interface ReviewResponse {
  items: ReviewItem[];
  count: number;
  total: number;
}

const SOURCE_OPTIONS = ["manual", "gmail", "email", "whatsapp", "slack", "meeting", "chat"];

const RANGE_OPTIONS: { value: string; label: string; min?: number; max?: number }[] = [
  { value: "all", label: "All pending (<80)" },
  { value: "low", label: "Low (0–49)", min: 0, max: 49 },
  { value: "medium", label: "Medium (50–79)", min: 50, max: 79 },
];

export default function ReviewPage() {
  const [source, setSource] = useState("all");
  const [range, setRange] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [banner, setBanner] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const query = useMemo(() => {
    const sp = new URLSearchParams();
    if (source !== "all") sp.set("source", source);
    const r = RANGE_OPTIONS.find((o) => o.value === range);
    if (r?.min != null) sp.set("min", String(r.min));
    if (r?.max != null) sp.set("max", String(r.max));
    if (from) sp.set("from", from);
    if (to) sp.set("to", `${to}T23:59:59`);
    const qs = sp.toString();
    return `/api/review${qs ? `?${qs}` : ""}`;
  }, [source, range, from, to]);

  const { data, error, isLoading, mutate } = useSWR<ReviewResponse>(query);
  const items = data?.items ?? [];

  async function bulkConfirm() {
    setBulkBusy(true);
    setBanner(null);
    try {
      const res = await fetch("/api/review/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ minConfidence: 70 }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Bulk confirm failed.");
      setBanner(`Confirmed ${body.confirmed} item${body.confirmed === 1 ? "" : "s"} scoring 70 or above.`);
      mutate();
    } catch (e) {
      setBanner(e instanceof Error ? e.message : "Bulk confirm failed.");
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Review Queue"
        subtitle="Low-confidence AI extractions awaiting your confirmation before they're trusted."
        actions={
          <Button onClick={bulkConfirm} disabled={bulkBusy || items.length === 0} variant="secondary">
            {bulkBusy ? <Loader2 className="size-4 animate-spin" /> : <CheckCheck className="size-4" />}
            Confirm all above 70%
          </Button>
        }
      />

      <div className="space-y-5 px-6 py-6 md:px-8">
        {banner && (
          <div className="rounded-lg border border-brand/30 bg-brand/15 px-4 py-2.5 text-sm text-brand">
            {banner}
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="w-auto min-w-[140px]"
            aria-label="Filter by source"
          >
            <option value="all">All sources</option>
            {SOURCE_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </option>
            ))}
          </Select>
          <Select
            value={range}
            onChange={(e) => setRange(e.target.value)}
            className="w-auto min-w-[160px]"
            aria-label="Filter by confidence range"
          >
            {RANGE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
          <Input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="w-auto"
            aria-label="From date"
            title="Extracted on or after"
          />
          <Input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="w-auto"
            aria-label="To date"
            title="Extracted on or before"
          />
          <span className="ml-auto text-sm text-muted-foreground">
            {data ? `${items.length} shown · ${data.total} total pending` : ""}
          </span>
        </div>

        {/* States */}
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-48 w-full" />
            ))}
          </div>
        ) : error ? (
          <Card className="p-6 text-center text-sm text-muted-foreground">
            Couldn&apos;t load the review queue.{" "}
            <button onClick={() => mutate()} className="text-brand underline">
              Retry
            </button>
          </Card>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Inbox className="size-7 text-success" />}
            title="Nothing to review"
            description="Every recent extraction is either high-confidence or already reviewed."
          />
        ) : (
          <div className="space-y-4">
            {items.map((item) => (
              <ReviewCard key={item.id} item={item} onDone={() => mutate()} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ReviewCard({ item, onDone }: { item: ReviewItem; onDone: () => void }) {
  const raw = item.rawOutput;
  const [owner, setOwner] = useState(String(raw.owner ?? ""));
  const [task, setTask] = useState(String(raw.task ?? ""));
  const [client, setClient] = useState(raw.client ? String(raw.client) : "");
  const [project, setProject] = useState(raw.project ? String(raw.project) : "");
  const [deadlineRaw, setDeadlineRaw] = useState(raw.deadlineRaw ? String(raw.deadlineRaw) : "");
  const [priority, setPriority] = useState<Priority>((raw.priority as Priority) ?? "medium");
  const [busy, setBusy] = useState<"confirm" | "correct" | "reject" | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const quote = raw.sourceQuote ? String(raw.sourceQuote) : null;

  async function act(action: "confirm" | "correct" | "reject") {
    setBusy(action);
    setErr(null);
    try {
      const res = await fetch(`/api/review/${item.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "correct"
            ? {
                action,
                correctedOutput: {
                  owner: owner.trim(),
                  task: task.trim(),
                  client: client.trim() || null,
                  project: project.trim() || null,
                  deadlineRaw: deadlineRaw.trim() || null,
                  priority,
                },
              }
            : { action },
        ),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Action failed.");
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Action failed.");
      setBusy(null);
    }
  }

  return (
    <Card className="overflow-hidden">
      <div className="grid gap-0 lg:grid-cols-[1fr_280px]">
        {/* Left: source + editable fields */}
        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="secondary" className="font-normal capitalize">
              {item.sourceType}
            </Badge>
            <span className="text-muted-foreground">extracted {relativeTime(item.createdAt)}</span>
          </div>

          {/* Source text (what triggered the extraction) */}
          {(quote || item.sourceText) && (
            <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Quote className="size-3.5" /> Source
              </div>
              {quote ? (
                <p className="text-foreground/90">
                  <mark className="rounded bg-warning/15 px-0.5 text-foreground/90">{quote}</mark>
                </p>
              ) : (
                <p className="whitespace-pre-wrap text-foreground/80">{item.sourceText}</p>
              )}
            </div>
          )}

          {/* Editable extracted fields */}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Owner">
              <Input value={owner} onChange={(e) => setOwner(e.target.value)} />
            </Field>
            <Field label="Deadline (as written)">
              <Input
                value={deadlineRaw}
                onChange={(e) => setDeadlineRaw(e.target.value)}
                placeholder="e.g. next Friday"
              />
            </Field>
          </div>
          <Field label="Task">
            <Input value={task} onChange={(e) => setTask(e.target.value)} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Client">
              <Input value={client} onChange={(e) => setClient(e.target.value)} />
            </Field>
            <Field label="Project">
              <Input value={project} onChange={(e) => setProject(e.target.value)} />
            </Field>
            <Field label="Priority">
              <Select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </Select>
            </Field>
          </div>

          {err && <p className="text-sm text-danger">{err}</p>}

          {/* Actions */}
          <div className="flex flex-wrap gap-2 pt-1">
            <Button size="sm" onClick={() => act("confirm")} disabled={!!busy}>
              {busy === "confirm" ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
              Confirm correct
            </Button>
            <Button size="sm" variant="secondary" onClick={() => act("correct")} disabled={!!busy}>
              {busy === "correct" ? <Loader2 className="size-4 animate-spin" /> : <Pencil className="size-4" />}
              Edit &amp; confirm
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-danger hover:text-danger"
              onClick={() => act("reject")}
              disabled={!!busy}
            >
              {busy === "reject" ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />}
              Reject
            </Button>
          </div>
        </div>

        {/* Right: confidence breakdown */}
        <div className="border-t border-border bg-muted/20 p-5 lg:border-l lg:border-t-0">
          <ConfidenceBreakdown score={item.confidenceScore} factors={item.confidenceFactors} />
        </div>
      </div>
    </Card>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
