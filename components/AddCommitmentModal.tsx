"use client";

import { useEffect, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import type { Commitment, Priority, Status } from "@/lib/types";

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  /** When provided, the modal edits this commitment; otherwise it creates one. */
  commitment?: Commitment | null;
}

const empty = {
  owner: "",
  task: "",
  client: "",
  project: "",
  deadlineRaw: "",
  priority: "medium" as Priority,
  status: "open" as Status,
};

export function AddCommitmentModal({ open, onClose, onSaved, commitment }: Props) {
  const isEdit = Boolean(commitment);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync form when opening / switching target commitment.
  useEffect(() => {
    if (!open) return;
    setError(null);
    if (commitment) {
      setForm({
        owner: commitment.owner ?? "",
        task: commitment.task ?? "",
        client: commitment.client ?? "",
        project: commitment.project ?? "",
        deadlineRaw: commitment.deadlineRaw ?? "",
        priority: commitment.priority ?? "medium",
        status: commitment.status ?? "open",
      });
    } else {
      setForm(empty);
    }
  }, [open, commitment]);

  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.owner.trim() || !form.task.trim()) {
      setError("Owner and task are required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const url = isEdit ? `/api/commitments/${commitment!.id}` : "/api/commitments";
      const method = isEdit ? "PATCH" : "POST";
      const payload: Record<string, unknown> = {
        owner: form.owner.trim(),
        task: form.task.trim(),
        client: form.client.trim() || null,
        project: form.project.trim() || null,
        deadlineRaw: form.deadlineRaw.trim() || null,
        priority: form.priority,
      };
      if (isEdit) payload.status = form.status;

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Save failed.");
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit commitment" : "Add commitment"}
      description={
        isEdit ? "Update the details below." : "Manually track a new commitment."
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="owner">Owner *</Label>
            <Input
              id="owner"
              value={form.owner}
              onChange={(e) => set({ owner: e.target.value })}
              placeholder="e.g. Rahul"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="deadline">Deadline</Label>
            <Input
              id="deadline"
              value={form.deadlineRaw}
              onChange={(e) => set({ deadlineRaw: e.target.value })}
              placeholder="e.g. next Friday, June 30"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="task">Task *</Label>
          <Input
            id="task"
            value={form.task}
            onChange={(e) => set({ task: e.target.value })}
            placeholder="What needs to be done?"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="client">Client</Label>
            <Input
              id="client"
              value={form.client}
              onChange={(e) => set({ client: e.target.value })}
              placeholder="e.g. Acme Corp"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="project">Project</Label>
            <Input
              id="project"
              value={form.project}
              onChange={(e) => set({ project: e.target.value })}
              placeholder="e.g. Project Phoenix"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="priority">Priority</Label>
            <Select
              id="priority"
              value={form.priority}
              onChange={(e) => set({ priority: e.target.value as Priority })}
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </Select>
          </div>
          {isEdit && (
            <div className="space-y-1.5">
              <Label htmlFor="status">Status</Label>
              <Select
                id="status"
                value={form.status}
                onChange={(e) => set({ status: e.target.value as Status })}
              >
                <option value="open">Open</option>
                <option value="done">Done</option>
                <option value="overdue">Overdue</option>
                <option value="cancelled">Cancelled</option>
              </Select>
            </div>
          )}
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : isEdit ? "Save changes" : "Add commitment"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
