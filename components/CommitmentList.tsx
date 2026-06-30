"use client";

import { useMemo, useState } from "react";
import {
  ChevronDown,
  Pencil,
  Trash2,
  Calendar,
  CheckCircle2,
  Quote,
  ArrowUpRight,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/Avatar";
import type { RingStatus } from "@/components/ui/StatusRing";
import { StatusBadge } from "@/components/StatusBadge";
import { PriorityBadge } from "@/components/PriorityBadge";
import { ConfidenceDot, ConfidenceBreakdown } from "@/components/ConfidenceIndicator";
import { effectiveStatus } from "@/components/CommitmentTable";
import { cn, truncate } from "@/lib/utils";
import { relativeTime, absoluteTime, isOverdue, isDueToday } from "@/lib/dates";
import type { Commitment, Status } from "@/lib/types";

const STATUS_RANK: Record<string, number> = { overdue: 0, open: 1, done: 2, cancelled: 3 };

/** Map a commitment to a health ring status (the signature StatusRing colors). */
export function ringStatusOf(c: Commitment): RingStatus {
  const eff = effectiveStatus(c);
  if (eff === "overdue") return "critical";
  if (eff === "done" || eff === "cancelled") return "idle";
  if (isDueToday(c.deadline)) return "warning";
  if (c.deadline) {
    const diff = new Date(c.deadline).getTime() - Date.now();
    if (diff >= 0 && diff <= 3 * 86_400_000) return "warning";
  }
  return "healthy";
}

interface Props {
  commitments: Commitment[];
  onStatusChange: (id: string, status: Status) => void;
  onEdit: (c: Commitment) => void;
  onDelete: (id: string) => void;
}

export function CommitmentList({ commitments, onStatusChange, onEdit, onDelete }: Props) {
  // Overdue first, then nearest deadline, then newest.
  const sorted = useMemo(() => {
    return [...commitments].sort((a, b) => {
      const sr = (STATUS_RANK[effectiveStatus(a)] ?? 9) - (STATUS_RANK[effectiveStatus(b)] ?? 9);
      if (sr !== 0) return sr;
      const da = a.deadline ? new Date(a.deadline).getTime() : Infinity;
      const db = b.deadline ? new Date(b.deadline).getTime() : Infinity;
      if (da !== db) return da - db;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [commitments]);

  return (
    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
      {sorted.map((c) => (
        <CommitmentRow
          key={c.id}
          c={c}
          onStatusChange={onStatusChange}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}

function CommitmentRow({
  c,
  onStatusChange,
  onEdit,
  onDelete,
}: {
  c: Commitment;
  onStatusChange: (id: string, status: Status) => void;
  onEdit: (c: Commitment) => void;
  onDelete: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const eff = effectiveStatus(c);
  const overdue = eff === "overdue";
  const ring = ringStatusOf(c);
  const conf = c.aiConfidence;

  return (
    <div className={cn("relative transition-colors", open && "bg-muted/30")}>
      {/* Accent bar when expanded */}
      {open && <span className="absolute inset-y-0 left-0 w-0.5 bg-brand" />}

      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-muted/40 md:px-4"
        aria-expanded={open}
      >
        <Avatar name={c.owner} size="md" status={ring} pulse={ring === "critical"} />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-medium">{c.owner}</span>
            <ConfidenceDot
              score={c.aiConfidence?.score ?? c.confidenceScore}
              factors={c.aiConfidence?.factors}
              verificationStatus={c.aiConfidence?.verificationStatus}
            />
            {c.needsReview && (
              <Link href="/review" onClick={(e) => e.stopPropagation()} title="Low confidence — needs review">
                <Badge variant="amber" className="gap-1 px-1.5 py-0 text-[10px]">
                  verify
                </Badge>
              </Link>
            )}
          </div>
          <p className="truncate text-sm text-foreground/80">{truncate(c.task, 90)}</p>
          {(c.client || c.project) && (
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {c.client && (
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                  {c.client}
                </span>
              )}
              {c.project && (
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                  {c.project}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="hidden shrink-0 items-center gap-3 sm:flex">
          {c.deadline ? (
            <span
              title={absoluteTime(c.deadline)}
              className={cn(
                "inline-flex items-center gap-1 whitespace-nowrap font-mono text-xs",
                overdue ? "font-medium text-danger" : "text-muted-foreground",
              )}
            >
              <Calendar className="size-3.5" />
              {relativeTime(c.deadline)}
            </span>
          ) : (
            <span className="text-xs text-muted-foreground/60">No date</span>
          )}
          <PriorityBadge priority={c.priority} />
          <StatusBadge status={eff} />
        </div>

        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <div className="border-t border-border px-3 pb-4 pt-3 md:px-4 md:pl-16">
          {/* Mobile-only status row (hidden cluster above is sm+) */}
          <div className="mb-3 flex flex-wrap items-center gap-2 sm:hidden">
            <StatusBadge status={eff} />
            <PriorityBadge priority={c.priority} />
            {c.deadline && (
              <span className={cn("font-mono text-xs", overdue ? "text-danger" : "text-muted-foreground")}>
                {relativeTime(c.deadline)}
              </span>
            )}
          </div>

          <p className="text-sm">{c.task}</p>

          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
            <Meta label="Source" value={c.sourceType ?? "manual"} />
            <Meta label="Deadline" value={c.deadline ? absoluteTime(c.deadline) : c.deadlineRaw || "—"} />
            <Meta label="Priority" value={c.priority} />
            <Meta label="Created" value={relativeTime(c.createdAt)} />
            <Meta label="Updated" value={relativeTime(c.updatedAt)} />
            {c.client && <Meta label="Client" value={c.client} />}
          </dl>

          {c.sourceQuote && (
            <blockquote className="mt-3 flex gap-2 rounded-lg border border-border bg-muted/40 p-2.5 text-xs italic text-muted-foreground">
              <Quote className="size-3.5 shrink-0 opacity-60" />
              <span>{c.sourceQuote}</span>
            </blockquote>
          )}

          {conf && conf.factors && conf.factors.length > 0 && (
            <div className="mt-3 rounded-lg border border-border p-3">
              <ConfidenceBreakdown score={conf.score} factors={conf.factors} />
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Select
              aria-label="Change status"
              value={c.status}
              onChange={(e) => onStatusChange(c.id, e.target.value as Status)}
              className="h-8 w-[120px] py-0 text-xs"
            >
              <option value="open">Open</option>
              <option value="done">Done</option>
              <option value="overdue">Overdue</option>
              <option value="cancelled">Cancelled</option>
            </Select>
            {c.status !== "done" && (
              <Button size="sm" variant="outline" onClick={() => onStatusChange(c.id, "done")}>
                <CheckCircle2 className="size-4" /> Mark done
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => onEdit(c)}>
              <Pencil className="size-4" /> Edit
            </Button>
            {c.clientId && (
              <Link href={`/clients/${c.clientId}`}>
                <Button size="sm" variant="ghost">
                  <ArrowUpRight className="size-4" /> Client
                </Button>
              </Link>
            )}
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto text-danger hover:text-danger"
              onClick={() => {
                if (confirm("Delete this commitment? This can't be undone.")) onDelete(c.id);
              }}
            >
              <Trash2 className="size-4" /> Delete
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 capitalize text-foreground/90">{value}</dd>
    </div>
  );
}
