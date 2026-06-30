"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import {
  Bot,
  Check,
  Pencil,
  X,
  Loader2,
  Inbox,
  AlertTriangle,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { ScorePill } from "@/components/ConfidenceIndicator";
import { relativeTime } from "@/lib/dates";
import type { ActionTypeMeta, ApprovalRequestView } from "@/lib/types";

interface ApprovalsResponse {
  items: ApprovalRequestView[];
  count: number;
}
interface SettingsResponse {
  actionTypes: ActionTypeMeta[];
}

const STATUS_OPTIONS = ["pending", "approved", "auto_approved", "rejected", "expired", "all"];

export default function ApprovalsPage() {
  const [status, setStatus] = useState("pending");
  const [actionType, setActionType] = useState("all");
  const [banner, setBanner] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const { data: settings } = useSWR<SettingsResponse>("/api/approval-settings");
  const actionMeta = useMemo(() => {
    const m = new Map<string, ActionTypeMeta>();
    settings?.actionTypes.forEach((a) => m.set(a.type, a));
    return m;
  }, [settings]);

  const query = useMemo(() => {
    const sp = new URLSearchParams({ status });
    if (actionType !== "all") sp.set("actionType", actionType);
    return `/api/approvals?${sp.toString()}`;
  }, [status, actionType]);

  const { data, error, isLoading, mutate } = useSWR<ApprovalsResponse>(query);
  const items = data?.items ?? [];

  const agents = useMemo(
    () => Array.from(new Set(items.map((i) => i.agentName).filter(Boolean))) as string[],
    [items],
  );

  async function bulkApproveAgent(agentName: string) {
    setBulkBusy(true);
    setBanner(null);
    try {
      const res = await fetch("/api/approvals/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestedBy: `ai_agent:${agentName}` }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Bulk approve failed.");
      setBanner(`Approved ${body.approved} request${body.approved === 1 ? "" : "s"} from ${agentName}.`);
      mutate();
    } catch (e) {
      setBanner(e instanceof Error ? e.message : "Bulk approve failed.");
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Approvals"
        subtitle="Agent actions waiting for your decision. Nothing executes without your approval."
      />

      <div className="space-y-5 px-6 py-6 md:px-8">
        {banner && (
          <div className="rounded-lg border border-brand/30 bg-brand/15 px-4 py-2.5 text-sm text-brand">
            {banner}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-auto min-w-[140px]" aria-label="Status">
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s === "all" ? "All statuses" : s.replace(/_/g, " ")}
              </option>
            ))}
          </Select>
          <Select value={actionType} onChange={(e) => setActionType(e.target.value)} className="w-auto min-w-[160px]" aria-label="Action type">
            <option value="all">All actions</option>
            {settings?.actionTypes.map((a) => (
              <option key={a.type} value={a.type}>
                {a.label}
              </option>
            ))}
          </Select>
          {agents.length > 0 && status === "pending" && (
            <div className="ml-auto flex flex-wrap gap-2">
              {agents.map((ag) => (
                <Button key={ag} size="sm" variant="outline" disabled={bulkBusy} onClick={() => bulkApproveAgent(ag)}>
                  {bulkBusy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Approve all from {ag.replace(/_/g, " ")}
                </Button>
              ))}
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-44 w-full" />
            ))}
          </div>
        ) : error ? (
          <Card className="p-6 text-center text-sm text-muted-foreground">
            Couldn&apos;t load approvals.{" "}
            <button onClick={() => mutate()} className="text-brand underline">
              Retry
            </button>
          </Card>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Inbox className="size-7 text-success" />}
            title="Nothing here"
            description={`No ${status === "all" ? "" : status.replace(/_/g, " ")} approval requests.`}
          />
        ) : (
          <div className="space-y-4">
            {items.map((item) => (
              <ApprovalCard key={item.id} item={item} meta={actionMeta.get(item.actionType)} onDone={() => mutate()} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const EDITABLE_FIELDS = ["message", "body", "subject", "text"];

function ApprovalCard({
  item,
  meta,
  onDone,
}: {
  item: ApprovalRequestView;
  meta?: ActionTypeMeta;
  onDone: () => void;
}) {
  const payload = item.actionPayload ?? {};
  const editableKey = EDITABLE_FIELDS.find((k) => typeof payload[k] === "string");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(editableKey ? String(payload[editableKey]) : "");
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const isPending = item.status === "pending";
  const irreversible = meta ? !meta.reversible : false;

  async function act(action: "approve" | "reject") {
    setBusy(action);
    setErr(null);
    try {
      const editedPayload =
        action === "approve" && editing && editableKey ? { ...payload, [editableKey]: draft } : undefined;
      const res = await fetch(`/api/approvals/${item.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, editedPayload }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Action failed.");
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Action failed.");
      setBusy(null);
    }
  }

  // Non-editable payload fields shown as key/value.
  const otherFields = Object.entries(payload).filter(([k]) => k !== editableKey);

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand/15 text-brand">
            <Bot className="size-5" />
          </div>
          <div>
            <p className="font-semibold">
              {item.agentName ? `${item.agentName.replace(/_/g, " ")} wants to:` : `${item.requestedBy} requested:`}{" "}
              <span className="font-normal">{meta?.label ?? item.actionType}</span>
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">{item.reason}</p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <StatusBadge status={item.status} />
          {item.confidenceScore != null && <ScorePill score={item.confidenceScore} />}
          {isPending && (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="size-3" /> Expires {relativeTime(item.expiresAt)}
            </span>
          )}
        </div>
      </div>

      {/* Content preview */}
      <div className="mt-4 space-y-3">
        {editableKey && (
          <div>
            <div className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {editableKey} preview
            </div>
            {editing ? (
              <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={4} />
            ) : (
              <div className="whitespace-pre-wrap rounded-lg border border-border bg-muted/40 p-3 text-sm">
                {String(payload[editableKey])}
              </div>
            )}
          </div>
        )}
        {otherFields.length > 0 && (
          <div className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
            {otherFields.map(([k, v]) => (
              <div key={k} className="flex gap-2">
                <span className="text-muted-foreground">{k}:</span>
                <span className="font-medium">{typeof v === "object" ? JSON.stringify(v) : String(v)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {irreversible && isPending && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-warning/30 bg-warning/15 px-3 py-2 text-xs text-warning">
          <AlertTriangle className="size-4 shrink-0" />
          This action cannot be undone once executed.
        </div>
      )}

      {item.reviewNote && !isPending && (
        <p className="mt-3 text-xs text-muted-foreground">Note: {item.reviewNote}</p>
      )}
      {err && <p className="mt-3 text-sm text-danger">{err}</p>}

      {isPending && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => act("approve")} disabled={!!busy}>
            {busy === "approve" ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
            {editing ? "Save & approve" : "Approve"}
          </Button>
          {editableKey && (
            <Button size="sm" variant="secondary" onClick={() => setEditing((v) => !v)} disabled={!!busy}>
              <Pencil className="size-4" />
              {editing ? "Cancel edit" : "Edit & approve"}
            </Button>
          )}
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
      )}
    </Card>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, "amber" | "green" | "red" | "blue" | "gray"> = {
    pending: "amber",
    approved: "green",
    auto_approved: "blue",
    rejected: "red",
    expired: "gray",
  };
  return (
    <Badge variant={map[status] ?? "gray"} className="capitalize">
      {status.replace(/_/g, " ")}
    </Badge>
  );
}
