"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import { ScrollText, Download, ChevronRight, Bot, User, Cog, Plug } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { absoluteTime, relativeTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { ActorType, AuditLogEntry } from "@/lib/types";

interface Resp {
  entries: AuditLogEntry[];
  total: number;
}

const PAGE = 50;
const ACTOR_ICON: Record<ActorType, typeof Bot> = {
  ai_agent: Bot,
  user: User,
  system: Cog,
  integration: Plug,
};

export default function AuditLogPage() {
  const [actorType, setActorType] = useState("all");
  const [entityType, setEntityType] = useState("all");
  const [action, setAction] = useState("all");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [offset, setOffset] = useState(0);

  const params = useMemo(() => {
    const sp = new URLSearchParams({ limit: String(PAGE), offset: String(offset) });
    if (actorType !== "all") sp.set("actorType", actorType);
    if (entityType !== "all") sp.set("entityType", entityType);
    if (action !== "all") sp.set("action", action);
    if (search.trim()) sp.set("search", search.trim());
    if (from) sp.set("from", from);
    if (to) sp.set("to", `${to}T23:59:59`);
    return sp.toString();
  }, [actorType, entityType, action, search, from, to, offset]);

  const { data, isLoading, error } = useSWR<Resp>(`/api/audit-log?${params}`);
  const entries = data?.entries ?? [];
  const total = data?.total ?? 0;

  const exportHref = useMemo(() => {
    const sp = new URLSearchParams();
    if (actorType !== "all") sp.set("actorType", actorType);
    if (entityType !== "all") sp.set("entityType", entityType);
    if (action !== "all") sp.set("action", action);
    if (search.trim()) sp.set("search", search.trim());
    if (from) sp.set("from", from);
    if (to) sp.set("to", `${to}T23:59:59`);
    return `/api/audit-log/export?${sp.toString()}`;
  }, [actorType, entityType, action, search, from, to]);

  const resetOffset = <T,>(setter: (v: T) => void) => (v: T) => {
    setOffset(0);
    setter(v);
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: "Settings", href: "/settings" }, { label: "Audit Trail" }]}
        title="Audit Trail"
        subtitle="Every change, by a human or an AI — who, what, when, and before → after."
        actions={
          <a href={exportHref} download>
            <Button variant="outline">
              <Download className="size-4" /> Export CSV
            </Button>
          </a>
        }
      />

      <div className="space-y-4 px-6 py-6 md:px-8">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={actorType} onChange={(e) => resetOffset(setActorType)(e.target.value)} className="w-auto" aria-label="Actor">
            <option value="all">All actors</option>
            <option value="user">Human</option>
            <option value="ai_agent">AI agent</option>
            <option value="system">System</option>
            <option value="integration">Integration</option>
          </Select>
          <Select value={entityType} onChange={(e) => resetOffset(setEntityType)(e.target.value)} className="w-auto" aria-label="Entity">
            <option value="all">All entities</option>
            {["Commitment", "Invoice", "Client", "Project", "Integration", "ApprovalRequest"].map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </Select>
          <Select value={action} onChange={(e) => resetOffset(setAction)(e.target.value)} className="w-auto" aria-label="Action">
            <option value="all">All actions</option>
            {["create", "update", "delete", "approve", "reject", "execute_action", "send_email", "send_whatsapp_message", "rollback"].map(
              (x) => (
                <option key={x} value={x}>
                  {x.replace(/_/g, " ")}
                </option>
              ),
            )}
          </Select>
          <Input
            value={search}
            onChange={(e) => resetOffset(setSearch)(e.target.value)}
            placeholder="Search actor or entity id…"
            className="w-auto min-w-[180px] flex-1"
          />
          <Input type="date" value={from} onChange={(e) => resetOffset(setFrom)(e.target.value)} className="w-auto" title="From" />
          <Input type="date" value={to} onChange={(e) => resetOffset(setTo)(e.target.value)} className="w-auto" title="To" />
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : error ? (
          <Card className="p-6 text-center text-sm text-muted-foreground">Couldn&apos;t load the audit log.</Card>
        ) : entries.length === 0 ? (
          <EmptyState
            icon={<ScrollText className="size-6" />}
            title="No audit entries match your filters."
          />
        ) : (
          <>
            <Card className="divide-y divide-border">
              {entries.map((e) => (
                <AuditRow key={e.id} entry={e} />
              ))}
            </Card>
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>
                {offset + 1}–{Math.min(offset + PAGE, total)} of {total}
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>
                  Previous
                </Button>
                <Button variant="outline" size="sm" disabled={offset + PAGE >= total} onClick={() => setOffset(offset + PAGE)}>
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const ACTOR_BADGE: Record<string, "blue" | "green" | "gray" | "amber"> = {
  ai_agent: "blue",
  user: "green",
  system: "gray",
  integration: "amber",
};
const ACTION_BADGE: Record<string, "green" | "amber" | "red" | "blue" | "gray"> = {
  create: "green",
  update: "amber",
  delete: "red",
  approve: "green",
  reject: "red",
  rollback: "blue",
};

function AuditRow({ entry }: { entry: AuditLogEntry }) {
  const [open, setOpen] = useState(false);
  const Icon = ACTOR_ICON[entry.actorType] ?? Cog;
  const hasDiff = entry.beforeState || entry.afterState;

  return (
    <div className="px-4 py-2.5">
      <button
        type="button"
        onClick={() => hasDiff && setOpen((v) => !v)}
        className={cn("flex w-full items-center gap-3 text-left", hasDiff && "cursor-pointer")}
      >
        {hasDiff ? (
          <ChevronRight className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")} />
        ) : (
          <span className="size-4 shrink-0" />
        )}
        <span title={absoluteTime(entry.createdAt)} className="w-28 shrink-0 text-xs text-muted-foreground">
          {relativeTime(entry.createdAt)}
        </span>
        <span className="flex w-32 shrink-0 items-center gap-1.5">
          <Icon className="size-3.5 text-muted-foreground" />
          <Badge variant={ACTOR_BADGE[entry.actorType] ?? "gray"} className="font-normal">
            {entry.actorId}
          </Badge>
        </span>
        <Badge variant={ACTION_BADGE[entry.action] ?? "gray"} className="shrink-0 font-normal">
          {entry.action.replace(/_/g, " ")}
        </Badge>
        <span className="min-w-0 flex-1 truncate text-sm">
          <span className="font-medium">{entry.entityType}</span>{" "}
          <span className="text-muted-foreground">{entry.entityId}</span>
          {entry.reason && <span className="text-muted-foreground"> — {entry.reason}</span>}
        </span>
      </button>
      {open && hasDiff && (
        <div className="ml-7 mt-2 grid gap-3 sm:grid-cols-2">
          <DiffBox label="Before" data={entry.beforeState} />
          <DiffBox label="After" data={entry.afterState} />
        </div>
      )}
    </div>
  );
}

function DiffBox({ label, data }: { label: string; data: Record<string, unknown> | null }) {
  return (
    <div className="rounded-lg border border-border bg-muted/40 p-2">
      <div className="mb-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words text-[11px] leading-tight">
        {data ? JSON.stringify(data, null, 2) : "—"}
      </pre>
    </div>
  );
}
