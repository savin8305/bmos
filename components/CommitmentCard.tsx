"use client";

import { Calendar, Briefcase, FolderGit2, User } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import { PriorityBadge, ConfidenceBadge } from "@/components/PriorityBadge";
import { initials, avatarColor, cn } from "@/lib/utils";
import type { ExtractedCommitment, Priority } from "@/lib/types";

/**
 * Card used to preview an extracted commitment on the Ingest page.
 * When `editable` is true, owner / task / deadline / priority become inputs.
 */
interface Props {
  commitment: ExtractedCommitment;
  editable?: boolean;
  onChange?: (patch: Partial<ExtractedCommitment>) => void;
}

export function CommitmentCard({ commitment: c, editable = false, onChange }: Props) {
  if (editable) {
    return (
      <Card className="space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Owner</span>
            <Input
              value={c.owner}
              onChange={(e) => onChange?.({ owner: e.target.value })}
              placeholder="Owner"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Deadline (as written)</span>
            <Input
              value={c.deadlineRaw ?? ""}
              onChange={(e) => onChange?.({ deadlineRaw: e.target.value || null })}
              placeholder="e.g. next Friday"
            />
          </label>
        </div>
        <label className="block space-y-1">
          <span className="text-xs font-medium text-muted-foreground">Task</span>
          <Input
            value={c.task}
            onChange={(e) => onChange?.({ task: e.target.value })}
            placeholder="Task"
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Client</span>
            <Input
              value={c.client ?? ""}
              onChange={(e) => onChange?.({ client: e.target.value || null })}
              placeholder="Client"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Project</span>
            <Input
              value={c.project ?? ""}
              onChange={(e) => onChange?.({ project: e.target.value || null })}
              placeholder="Project"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Priority</span>
            <Select
              value={c.priority}
              onChange={(e) => onChange?.({ priority: e.target.value as Priority })}
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </Select>
          </label>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white",
            avatarColor(c.owner),
          )}
        >
          {initials(c.owner)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{c.owner}</span>
            <PriorityBadge priority={c.priority} />
            <ConfidenceBadge confidence={c.confidence} />
          </div>
          <p className="mt-1 text-sm text-foreground/90">{c.task}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {c.client && (
              <Badge variant="secondary" className="gap-1 font-normal">
                <Briefcase className="size-3" /> {c.client}
              </Badge>
            )}
            {c.project && (
              <Badge variant="secondary" className="gap-1 font-normal">
                <FolderGit2 className="size-3" /> {c.project}
              </Badge>
            )}
            {c.deadlineRaw && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="size-3" /> {c.deadlineRaw}
              </span>
            )}
            {!c.client && !c.project && !c.deadlineRaw && (
              <span className="inline-flex items-center gap-1 text-muted-foreground/60">
                <User className="size-3" /> No client/project/deadline detected
              </span>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
