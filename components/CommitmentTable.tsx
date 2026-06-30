"use client";

import { useMemo, useState } from "react";
import { ArrowUpDown, ArrowUp, ArrowDown, Pencil, Trash2, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/StatusBadge";
import { PriorityBadge } from "@/components/PriorityBadge";
import { ConfidenceDot } from "@/components/ConfidenceIndicator";
import { initials, avatarColor, truncate, cn } from "@/lib/utils";
import { relativeTime, absoluteTime, isOverdue } from "@/lib/dates";
import type { Commitment, Status } from "@/lib/types";

type SortKey = "owner" | "task" | "client" | "project" | "deadline" | "priority" | "status";

const PRIORITY_RANK: Record<string, number> = { high: 0, medium: 1, low: 2 };
const STATUS_RANK: Record<string, number> = { overdue: 0, open: 1, done: 2, cancelled: 3 };

/** The status to show, accounting for past-deadline open items not yet swept by cron. */
export function effectiveStatus(c: Commitment): Status {
  if (c.status === "open" && isOverdue(c.deadline, c.status)) return "overdue";
  return c.status;
}

interface Props {
  commitments: Commitment[];
  onStatusChange: (id: string, status: Status) => void;
  onEdit: (c: Commitment) => void;
  onDelete: (id: string) => void;
}

export function CommitmentTable({ commitments, onStatusChange, onEdit, onDelete }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>("deadline");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const sorted = useMemo(() => {
    const copy = [...commitments];
    copy.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "deadline": {
          const da = a.deadline ? new Date(a.deadline).getTime() : Infinity;
          const db = b.deadline ? new Date(b.deadline).getTime() : Infinity;
          cmp = da - db;
          break;
        }
        case "priority":
          cmp = (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
          break;
        case "status":
          cmp = (STATUS_RANK[effectiveStatus(a)] ?? 9) - (STATUS_RANK[effectiveStatus(b)] ?? 9);
          break;
        default: {
          const va = String(a[sortKey] ?? "").toLowerCase();
          const vb = String(b[sortKey] ?? "").toLowerCase();
          cmp = va.localeCompare(vb);
        }
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [commitments, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const SortHeader = ({ k, label, className }: { k: SortKey; label: string; className?: string }) => (
    <th className={cn("px-3 py-2 text-left font-medium", className)}>
      <button
        type="button"
        onClick={() => toggleSort(k)}
        className="inline-flex items-center gap-1 hover:text-foreground"
      >
        {label}
        {sortKey === k ? (
          sortDir === "asc" ? (
            <ArrowUp className="size-3.5" />
          ) : (
            <ArrowDown className="size-3.5" />
          )
        ) : (
          <ArrowUpDown className="size-3.5 opacity-40" />
        )}
      </button>
    </th>
  );

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <table className="w-full min-w-[820px] text-sm">
        <thead className="border-b border-border bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <SortHeader k="owner" label="Owner" />
            <SortHeader k="task" label="Task" />
            <SortHeader k="client" label="Client" />
            <SortHeader k="project" label="Project" />
            <SortHeader k="deadline" label="Deadline" />
            <SortHeader k="priority" label="Priority" />
            <SortHeader k="status" label="Status" />
            <th className="px-3 py-2 text-right font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((c) => {
            const eff = effectiveStatus(c);
            const overdue = eff === "overdue";
            return (
              <tr key={c.id} className="border-b border-border last:border-0 hover:bg-muted/30">
                {/* Owner */}
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <ConfidenceDot
                      score={c.aiConfidence?.score ?? c.confidenceScore}
                      factors={c.aiConfidence?.factors}
                      verificationStatus={c.aiConfidence?.verificationStatus}
                    />
                    <div
                      className={cn(
                        "flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white",
                        avatarColor(c.owner),
                      )}
                    >
                      {initials(c.owner)}
                    </div>
                    <span className="whitespace-nowrap font-medium">{c.owner}</span>
                    {c.needsReview && (
                      <a href="/review" title="Low confidence — needs review">
                        <Badge variant="amber" className="cursor-pointer gap-1 px-1.5 py-0 text-[10px]">
                          verify
                        </Badge>
                      </a>
                    )}
                  </div>
                </td>
                {/* Task */}
                <td className="px-3 py-2.5">
                  <span title={c.task}>{truncate(c.task, 60)}</span>
                </td>
                {/* Client */}
                <td className="px-3 py-2.5 text-muted-foreground">{c.client ?? "—"}</td>
                {/* Project */}
                <td className="px-3 py-2.5 text-muted-foreground">{c.project ?? "—"}</td>
                {/* Deadline */}
                <td className="px-3 py-2.5">
                  {c.deadline ? (
                    <span
                      title={absoluteTime(c.deadline)}
                      className={cn(
                        "inline-flex items-center gap-1 whitespace-nowrap",
                        overdue ? "font-medium text-red-600 dark:text-red-400" : "text-foreground/80",
                      )}
                    >
                      <Calendar className="size-3.5" />
                      {relativeTime(c.deadline)}
                    </span>
                  ) : (
                    <span className="text-muted-foreground/60">—</span>
                  )}
                </td>
                {/* Priority */}
                <td className="px-3 py-2.5">
                  <PriorityBadge priority={c.priority} />
                </td>
                {/* Status (badge + change dropdown) */}
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={eff} />
                    <Select
                      aria-label="Change status"
                      value={c.status}
                      onChange={(e) => onStatusChange(c.id, e.target.value as Status)}
                      className="h-7 w-[112px] py-0 text-xs"
                    >
                      <option value="open">Open</option>
                      <option value="done">Done</option>
                      <option value="overdue">Overdue</option>
                      <option value="cancelled">Cancelled</option>
                    </Select>
                  </div>
                </td>
                {/* Actions */}
                <td className="px-3 py-2.5">
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      onClick={() => onEdit(c)}
                      aria-label="Edit"
                      title="Edit"
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-red-600 hover:text-red-700"
                      onClick={() => {
                        if (confirm("Delete this commitment? This can't be undone.")) onDelete(c.id);
                      }}
                      aria-label="Delete"
                      title="Delete"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
