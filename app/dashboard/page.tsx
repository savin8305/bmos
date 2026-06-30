"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import { isWithinInterval, startOfWeek, endOfWeek, subWeeks } from "date-fns";
import {
  AlertTriangle,
  Plus,
  Search,
  Inbox,
  CircleDot,
  CalendarClock,
  CheckCircle2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { CommitmentList } from "@/components/CommitmentList";
import { effectiveStatus } from "@/components/CommitmentTable";
import { MorningBriefing } from "@/components/MorningBriefing";
import { RiskPanel } from "@/components/RiskPanel";
import { IndustryWidget } from "@/components/industry/IndustryWidget";
import { AddCommitmentModal } from "@/components/AddCommitmentModal";
import { isDueToday } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { Commitment, Status, SourceType } from "@/lib/types";

interface CommitmentsResponse {
  commitments: Commitment[];
}

type StatusFilter = "all" | "open" | "overdue" | "done";
type PriorityFilter = "all" | "high" | "medium" | "low";
type SourceFilter = "all" | SourceType;

const SOURCE_FILTERS: { key: SourceFilter; label: string }[] = [
  { key: "all", label: "All sources" },
  { key: "gmail", label: "Gmail" },
  { key: "whatsapp", label: "WhatsApp" },
  { key: "slack", label: "Slack" },
  { key: "meeting", label: "Meeting" },
  { key: "manual", label: "Manual" },
];

export default function DashboardPage() {
  const { data, error, isLoading, mutate } = useSWR<CommitmentsResponse>("/api/commitments");
  const commitments = useMemo(() => data?.commitments ?? [], [data]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [ownerFilter, setOwnerFilter] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Commitment | null>(null);

  const owners = useMemo(
    () => Array.from(new Set(commitments.map((c) => c.owner))).sort(),
    [commitments],
  );

  // Stats with real week-over-week comparison.
  const stats = useMemo(() => {
    const now = new Date();
    const wkStart = startOfWeek(now, { weekStartsOn: 1 });
    const wkEnd = endOfWeek(now, { weekStartsOn: 1 });
    const lastStart = startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });
    const lastEnd = endOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });
    const inThis = (d: string) => isWithinInterval(new Date(d), { start: wkStart, end: wkEnd });
    const inLast = (d: string) => isWithinInterval(new Date(d), { start: lastStart, end: lastEnd });

    let open = 0,
      overdue = 0,
      dueToday = 0,
      dueSoon = 0,
      doneThisWeek = 0,
      doneLastWeek = 0,
      createdThisWeek = 0,
      createdLastWeek = 0;

    for (const c of commitments) {
      const eff = effectiveStatus(c);
      if (eff === "open") open++;
      if (eff === "overdue") overdue++;
      if (eff !== "done" && eff !== "cancelled") {
        if (isDueToday(c.deadline)) dueToday++;
        else if (c.deadline) {
          const diff = new Date(c.deadline).getTime() - Date.now();
          if (diff >= 0 && diff <= 3 * 86_400_000) dueSoon++;
        }
      }
      if (c.status === "done") {
        if (inThis(c.updatedAt)) doneThisWeek++;
        else if (inLast(c.updatedAt)) doneLastWeek++;
      }
      if (inThis(c.createdAt)) createdThisWeek++;
      else if (inLast(c.createdAt)) createdLastWeek++;
    }
    return {
      open,
      overdue,
      dueToday,
      dueSoon,
      doneThisWeek,
      doneLastWeek,
      createdThisWeek,
      createdLastWeek,
    };
  }, [commitments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const fromDate = from ? new Date(from) : null;
    const toDate = to ? new Date(`${to}T23:59:59`) : null;
    return commitments.filter((c) => {
      if (q) {
        const hay = `${c.owner} ${c.task} ${c.client ?? ""} ${c.project ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const eff = effectiveStatus(c);
      if (statusFilter !== "all" && eff !== statusFilter) return false;
      if (priorityFilter !== "all" && c.priority !== priorityFilter) return false;
      if (sourceFilter !== "all" && (c.sourceType ?? "manual") !== sourceFilter) return false;
      if (ownerFilter !== "all" && c.owner !== ownerFilter) return false;
      if (fromDate || toDate) {
        if (!c.deadline) return false;
        const d = new Date(c.deadline);
        if (fromDate && d < fromDate) return false;
        if (toDate && d > toDate) return false;
      }
      return true;
    });
  }, [commitments, search, statusFilter, priorityFilter, sourceFilter, ownerFilter, from, to]);

  const activeFilters =
    (statusFilter !== "all" ? 1 : 0) +
    (priorityFilter !== "all" ? 1 : 0) +
    (sourceFilter !== "all" ? 1 : 0) +
    (ownerFilter !== "all" ? 1 : 0) +
    (from ? 1 : 0) +
    (to ? 1 : 0) +
    (search ? 1 : 0);

  function clearFilters() {
    setSearch("");
    setStatusFilter("all");
    setPriorityFilter("all");
    setSourceFilter("all");
    setOwnerFilter("all");
    setFrom("");
    setTo("");
  }

  async function changeStatus(id: string, status: Status) {
    const optimistic = commitments.map((c) => (c.id === id ? { ...c, status } : c));
    mutate({ commitments: optimistic }, { revalidate: false });
    await fetch(`/api/commitments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }).catch(() => {});
    mutate();
  }

  async function deleteCommitment(id: string) {
    const optimistic = commitments.filter((c) => c.id !== id);
    mutate({ commitments: optimistic }, { revalidate: false });
    await fetch(`/api/commitments/${id}`, { method: "DELETE" }).catch(() => {});
    mutate();
  }

  function openAdd() {
    setEditing(null);
    setModalOpen(true);
  }
  function openEdit(c: Commitment) {
    setEditing(c);
    setModalOpen(true);
  }

  const created = stats.createdThisWeek - stats.createdLastWeek;
  const doneDelta = stats.doneThisWeek - stats.doneLastWeek;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Every commitment, by owner, client, deadline, and status."
        actions={
          <Button onClick={openAdd}>
            <Plus className="size-4" /> Add Commitment
          </Button>
        }
      />

      <div className="space-y-6 px-6 py-6 md:px-8">
        {/* Overdue alert banner */}
        {stats.overdue > 0 && (
          <div
            className={cn(
              "flex items-center gap-3 rounded-lg border px-4 py-3 text-sm",
              stats.overdue >= 5
                ? "animate-pulse border-danger/40 bg-danger/10 text-danger"
                : "border-danger/30 bg-danger/5 text-danger",
            )}
          >
            <AlertTriangle className="size-5 shrink-0" />
            <span>
              {stats.overdue >= 5 ? (
                <>
                  <strong>{stats.overdue} commitments are overdue.</strong> These need attention now.
                </>
              ) : (
                <>
                  You have <strong>{stats.overdue}</strong> overdue commitment
                  {stats.overdue === 1 ? "" : "s"} that need attention.
                </>
              )}
            </span>
            <button
              onClick={() => setStatusFilter("overdue")}
              className="ml-auto shrink-0 rounded-md px-2 py-1 text-xs font-medium underline-offset-2 hover:underline"
            >
              Show overdue
            </button>
          </div>
        )}

        <MorningBriefing />
        <RiskPanel />
        <IndustryWidget />

        {/* Metric cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {isLoading ? (
            <>
              <MetricCard loading label="" value="" />
              <MetricCard loading label="" value="" />
              <MetricCard loading label="" value="" />
              <MetricCard loading label="" value="" />
            </>
          ) : (
            <>
              <MetricCard
                label="Total Open"
                value={stats.open}
                tone="brand"
                icon={<CircleDot className="size-5" />}
                change={`${created >= 0 ? "+" : ""}${created} vs last week`}
                trend={created > 0 ? "up" : created < 0 ? "down" : "neutral"}
              />
              <MetricCard
                label="Overdue"
                value={stats.overdue}
                tone="danger"
                icon={<AlertTriangle className="size-5" />}
                change={
                  stats.open > 0
                    ? `${Math.round((stats.overdue / stats.open) * 100)}% of open`
                    : "none"
                }
                trend="neutral"
                invertTrend
              />
              <MetricCard
                label="Due Today"
                value={stats.dueToday}
                tone="warning"
                icon={<CalendarClock className="size-5" />}
                change={`${stats.dueSoon} due within 3 days`}
                trend="neutral"
              />
              <MetricCard
                label="Completed This Week"
                value={stats.doneThisWeek}
                tone="success"
                icon={<CheckCircle2 className="size-5" />}
                change={`${doneDelta >= 0 ? "+" : ""}${doneDelta} vs last week`}
                trend={doneDelta > 0 ? "up" : doneDelta < 0 ? "down" : "neutral"}
              />
            </>
          )}
        </div>

        {commitments.length > 0 && <SourceBreakdown commitments={commitments} />}

        {/* Filter pills */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search owner, task, client, project…"
                className="pl-9"
              />
            </div>
            <PillGroup<StatusFilter>
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { key: "all", label: "All" },
                { key: "open", label: "Open" },
                { key: "overdue", label: "Overdue" },
                { key: "done", label: "Done" },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PillGroup<PriorityFilter>
              value={priorityFilter}
              onChange={setPriorityFilter}
              options={[
                { key: "all", label: "Any priority" },
                { key: "high", label: "High" },
                { key: "medium", label: "Medium" },
                { key: "low", label: "Low" },
              ]}
            />
            <Select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
              className="h-9 w-auto min-w-[130px]"
              aria-label="Filter by source"
            >
              {SOURCE_FILTERS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </Select>
            <Select
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="h-9 w-auto min-w-[120px]"
              aria-label="Filter by owner"
            >
              <option value="all">All owners</option>
              {owners.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </Select>
            <Input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="h-9 w-auto"
              aria-label="Deadline from"
              title="Deadline from"
            />
            <Input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="h-9 w-auto"
              aria-label="Deadline to"
              title="Deadline to"
            />
            {activeFilters > 0 && (
              <button
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:bg-muted"
              >
                <X className="size-3" /> Clear ({activeFilters})
              </button>
            )}
          </div>
        </div>

        {/* List / states */}
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : error ? (
          <EmptyState
            icon={<AlertTriangle className="size-7" />}
            title="Couldn't load commitments"
            description="Something went wrong fetching your data."
            action={
              <Button variant="outline" onClick={() => mutate()}>
                Retry
              </Button>
            }
          />
        ) : commitments.length === 0 ? (
          <EmptyState
            icon={<Inbox className="size-7" />}
            title="No commitments yet"
            description="Extract them from your notes and email, or add one manually."
            action={
              <>
                <Button onClick={() => (window.location.href = "/ingest")}>Paste meeting notes</Button>
                <Button variant="outline" onClick={() => (window.location.href = "/settings?tab=integrations")}>
                  Connect Gmail
                </Button>
              </>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Search className="size-7" />}
            title="No commitments match your filters"
            description="Try widening your search or clearing the active filters."
            action={
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <CommitmentList
            commitments={filtered}
            onStatusChange={changeStatus}
            onEdit={openEdit}
            onDelete={deleteCommitment}
          />
        )}
      </div>

      {/* Quick-add FAB */}
      <button
        onClick={openAdd}
        className="fixed bottom-6 right-6 z-30 flex size-14 items-center justify-center rounded-full bg-brand text-brand-foreground shadow-xl transition-transform hover:scale-105 active:scale-95"
        aria-label="Add commitment"
        title="Add commitment"
      >
        <Plus className="size-6" />
      </button>

      <AddCommitmentModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => mutate()}
        commitment={editing}
      />
    </div>
  );
}

function PillGroup<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { key: T; label: string }[];
}) {
  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 p-0.5">
      {options.map((o) => (
        <button
          key={o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            "rounded-full px-3 py-1 text-xs font-medium transition-colors",
            value === o.key
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const SOURCE_META: { key: string; label: string; color: string }[] = [
  { key: "manual", label: "Manual", color: "bg-slate-400" },
  { key: "meeting", label: "Meeting", color: "bg-blue-400" },
  { key: "email", label: "Email", color: "bg-sky-400" },
  { key: "gmail", label: "Gmail", color: "bg-red-400" },
  { key: "whatsapp", label: "WhatsApp", color: "bg-emerald-400" },
  { key: "chat", label: "Chat", color: "bg-cyan-400" },
  { key: "slack", label: "Slack", color: "bg-violet-400" },
];

function SourceBreakdown({ commitments }: { commitments: Commitment[] }) {
  const counts = new Map<string, number>();
  for (const c of commitments) {
    const key = c.sourceType ?? "manual";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const total = commitments.length;
  const segments = SOURCE_META.filter((s) => (counts.get(s.key) ?? 0) > 0);
  if (segments.length === 0) return null;

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Where commitments come from
      </p>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-muted">
        {segments.map((s) => (
          <div
            key={s.key}
            className={cn("h-full", s.color)}
            style={{ width: `${((counts.get(s.key) ?? 0) / total) * 100}%` }}
            title={`${s.label}: ${counts.get(s.key)}`}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
        {segments.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span className={cn("inline-block size-2 rounded-full", s.color)} />
            {s.label} <span className="font-mono font-medium text-foreground">{counts.get(s.key)}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
