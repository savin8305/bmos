import {
  eachDayOfInterval,
  format,
  isWithinInterval,
  isSameDay,
  isSameMonth,
  differenceInCalendarDays,
  subDays,
  subMonths,
  startOfDay,
  endOfDay,
} from "date-fns";
import { isOverdue } from "./dates";
import { effectiveInvoiceStatus } from "./invoices";
import type { Commitment, Invoice, Client, Project, PaymentHistory } from "@prisma/client";
import type { AnalyticsOverview, OwnerCommitStat } from "./types";

export type Period = "7d" | "30d" | "90d" | "custom";

export interface Range {
  from: Date;
  to: Date;
  prevFrom: Date;
  prevTo: Date;
  label: string;
}

/** Resolve a period selector into a date range + the immediately-preceding range. */
export function periodRange(period: Period, from?: string, to?: string): Range {
  const now = new Date();
  if (period === "custom" && from && to) {
    const f = startOfDay(new Date(from));
    const t = endOfDay(new Date(to));
    const len = Math.max(1, differenceInCalendarDays(t, f) + 1);
    return {
      from: f,
      to: t,
      prevFrom: subDays(f, len),
      prevTo: subDays(t, len),
      label: `${format(f, "dd MMM")} – ${format(t, "dd MMM")}`,
    };
  }
  const days = period === "7d" ? 7 : period === "90d" ? 90 : 30;
  const f = startOfDay(subDays(now, days - 1));
  return {
    from: f,
    to: endOfDay(now),
    prevFrom: subDays(f, days),
    prevTo: subDays(f, 1),
    label: `Last ${days} days`,
  };
}

const inRange = (d: Date | null | undefined, r: { from: Date; to: Date }) =>
  !!d && isWithinInterval(new Date(d), { start: r.from, end: r.to });

const isEffOverdue = (c: Commitment) => isOverdue(c.deadline, c.status) || c.status === "overdue";

export interface AnalyticsData {
  commitments: Commitment[];
  invoices: Invoice[];
  clients: Client[];
  projects: Project[];
  payments: PaymentHistory[];
}

function rate(done: number, total: number): number {
  return total > 0 ? Math.round((done / total) * 100) : 0;
}

function groupCommits(arr: Commitment[], keyFn: (c: Commitment) => string | null): OwnerCommitStat[] {
  const m = new Map<string, OwnerCommitStat>();
  for (const c of arr) {
    const k = keyFn(c);
    if (!k) continue;
    const e = m.get(k) ?? { name: k, total: 0, completed: 0, overdue: 0 };
    e.total++;
    if (c.status === "done") e.completed++;
    if (isEffOverdue(c)) e.overdue++;
    m.set(k, e);
  }
  return Array.from(m.values()).sort((a, b) => b.total - a.total);
}

/** Build the full analytics overview for a period (pure — takes pre-fetched data). */
export function computeOverview(data: AnalyticsData, range: Range): AnalyticsOverview {
  const { commitments, invoices, clients, payments } = data;

  const periodCommits = commitments.filter((c) => inRange(c.createdAt, range));
  const prevCommits = commitments.filter((c) =>
    inRange(c.createdAt, { from: range.prevFrom, to: range.prevTo }),
  );

  const total = periodCommits.length;
  const completed = periodCommits.filter((c) => c.status === "done").length;
  const overdue = periodCommits.filter(isEffOverdue).length;
  const open = periodCommits.filter((c) => c.status === "open" || c.status === "overdue").length;
  const completionRate = rate(completed, total);
  const trend =
    completionRate - rate(prevCommits.filter((c) => c.status === "done").length, prevCommits.length);

  const byOwner = groupCommits(periodCommits, (c) => c.owner);
  const byClient = groupCommits(periodCommits, (c) => c.client);

  const bySourceType: Record<string, number> = {};
  for (const c of periodCommits) {
    const s = c.sourceType ?? "manual";
    bySourceType[s] = (bySourceType[s] ?? 0) + 1;
  }

  const days = eachDayOfInterval({ start: range.from, end: range.to });
  const dailyTrend = days.map((day) => ({
    date: format(day, "yyyy-MM-dd"),
    created: commitments.filter((c) => isSameDay(new Date(c.createdAt), day)).length,
    completed: commitments.filter((c) => c.status === "done" && isSameDay(new Date(c.updatedAt), day))
      .length,
    overdue: commitments.filter(
      (c) =>
        c.deadline &&
        isSameDay(new Date(c.deadline), day) &&
        (c.status === "open" || c.status === "overdue"),
    ).length,
  }));

  // Invoices
  const periodInv = invoices.filter((i) => inRange(i.issueDate, range));
  const totalInvoiced = periodInv.reduce((s, i) => s + i.amount, 0);
  const totalCollected = payments
    .filter((p) => inRange(p.paidAt, range))
    .reduce((s, p) => s + p.amount, 0);
  const totalOverdue = invoices
    .filter((i) => effectiveInvoiceStatus(i) === "overdue")
    .reduce((s, i) => s + (i.amount - i.paidAmount), 0);
  const paidInPeriod = invoices.filter((i) => i.paidDate && inRange(i.paidDate, range));
  const avgDaysToCollect = paidInPeriod.length
    ? Math.round(
        paidInPeriod.reduce(
          (s, i) => s + Math.max(0, differenceInCalendarDays(new Date(i.paidDate!), new Date(i.issueDate))),
          0,
        ) / paidInPeriod.length,
      )
    : 0;

  const invByClientMap = new Map<string, { name: string; invoiced: number; collected: number; outstanding: number }>();
  for (const i of invoices) {
    const e = invByClientMap.get(i.clientName) ?? { name: i.clientName, invoiced: 0, collected: 0, outstanding: 0 };
    e.invoiced += i.amount;
    e.collected += i.paidAmount;
    e.outstanding += i.amount - i.paidAmount;
    invByClientMap.set(i.clientName, e);
  }
  const invByClient = Array.from(invByClientMap.values()).sort((a, b) => b.outstanding - a.outstanding);

  const monthlyTrend = Array.from({ length: 6 }, (_, k) => subMonths(new Date(), 5 - k)).map((m) => ({
    month: format(m, "MMM yy"),
    invoiced: invoices.filter((i) => isSameMonth(new Date(i.issueDate), m)).reduce((s, i) => s + i.amount, 0),
    collected: payments.filter((p) => isSameMonth(new Date(p.paidAt), m)).reduce((s, p) => s + p.amount, 0),
  }));

  // Clients
  const clTotal = clients.length;
  const avgRiskScore = clTotal ? Math.round(clients.reduce((s, c) => s + c.riskScore, 0) / clTotal) : 0;

  // Team
  const teamByOwner = byOwner.map((o) => {
    const doneOnes = periodCommits.filter((c) => c.owner === o.name && c.status === "done");
    const avgDays = doneOnes.length
      ? Math.round(
          doneOnes.reduce(
            (s, c) => s + Math.max(0, differenceInCalendarDays(new Date(c.updatedAt), new Date(c.createdAt))),
            0,
          ) / doneOnes.length,
        )
      : 0;
    return {
      name: o.name,
      assigned: o.total,
      completed: o.completed,
      overdue: o.overdue,
      completionRate: rate(o.completed, o.total),
      avgDays,
    };
  });
  const workloadMap = new Map<string, number>();
  for (const c of commitments) {
    if (c.status === "open" || c.status === "overdue") {
      workloadMap.set(c.owner, (workloadMap.get(c.owner) ?? 0) + 1);
    }
  }
  const workloadDistribution = Array.from(workloadMap.entries())
    .map(([name, openCommitments]) => ({ name, openCommitments }))
    .sort((a, b) => b.openCommitments - a.openCommitments);

  // Aging of currently-overdue commitments
  const agingDefs = [
    { bucket: "1-3 days", min: 1, max: 3 },
    { bucket: "4-7 days", min: 4, max: 7 },
    { bucket: "8-14 days", min: 8, max: 14 },
    { bucket: "15-30 days", min: 15, max: 30 },
    { bucket: "30+ days", min: 31, max: Infinity },
  ];
  const overdueCommits = commitments.filter(isEffOverdue).filter((c) => c.deadline);
  const aging = agingDefs.map((b) => ({
    bucket: b.bucket,
    count: overdueCommits.filter((c) => {
      const d = differenceInCalendarDays(new Date(), new Date(c.deadline!));
      return d >= b.min && d <= b.max;
    }).length,
  }));

  return {
    period: { from: range.from.toISOString(), to: range.to.toISOString(), label: range.label },
    commitments: { total, open, overdue, completed, completionRate, trend, byOwner, byClient, bySourceType, dailyTrend },
    invoices: { totalInvoiced, totalCollected, totalOverdue, collectionRate: rate(totalCollected, totalInvoiced), avgDaysToCollect, byClient: invByClient, monthlyTrend },
    clients: {
      total: clTotal,
      active: clients.filter((c) => c.status === "active").length,
      atRisk: clients.filter((c) => c.riskScore >= 60 || c.status === "at-risk").length,
      churned: clients.filter((c) => c.status === "churned").length,
      avgRiskScore,
      riskDistribution: {
        low: clients.filter((c) => c.riskScore < 30).length,
        medium: clients.filter((c) => c.riskScore >= 30 && c.riskScore < 60).length,
        high: clients.filter((c) => c.riskScore >= 60 && c.riskScore < 80).length,
        critical: clients.filter((c) => c.riskScore >= 80).length,
      },
    },
    team: { byOwner: teamByOwner, workloadDistribution },
    aging,
  };
}

/** Compute the daily snapshot values (for the analytics-snapshot cron). */
export function computeSnapshot(data: AnalyticsData) {
  const { commitments, invoices, clients, projects } = data;
  const total = commitments.length;
  const completed = commitments.filter((c) => c.status === "done").length;
  const done = commitments.filter((c) => c.status === "done");
  const avgResolutionDays = done.length
    ? done.reduce((s, c) => s + Math.max(0, differenceInCalendarDays(new Date(c.updatedAt), new Date(c.createdAt))), 0) /
      done.length
    : 0;
  return {
    totalCommitments: total,
    openCommitments: commitments.filter((c) => c.status === "open").length,
    overdueCommitments: commitments.filter(isEffOverdue).length,
    completedCommitments: completed,
    completionRate: rate(completed, total),
    avgResolutionDays: Math.round(avgResolutionDays * 10) / 10,
    totalInvoiced: invoices.reduce((s, i) => s + i.amount, 0),
    totalCollected: invoices.reduce((s, i) => s + i.paidAmount, 0),
    totalOverdue: invoices
      .filter((i) => effectiveInvoiceStatus(i) === "overdue")
      .reduce((s, i) => s + (i.amount - i.paidAmount), 0),
    activeClients: clients.filter((c) => c.status === "active").length,
    atRiskClients: clients.filter((c) => c.riskScore >= 60 || c.status === "at-risk").length,
    activeProjects: projects.filter((p) => p.status === "active").length,
    delayedProjects: projects.filter((p) => p.status === "delayed").length,
  };
}
