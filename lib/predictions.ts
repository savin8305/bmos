import { prisma } from "./prisma";
import { isOverdue } from "./dates";
import { startOfMonth, endOfMonth, subMonths, addMonths, format, differenceInDays } from "date-fns";

/**
 * Phase 8 — Predictive Business Intelligence (single-tenant, computed live).
 *
 * Deterministic, explainable pattern detection over the business's own data:
 * health composite, client-churn risk, deadline-miss risk, revenue forecast,
 * and an early-warning system. No black-box ML — every number has factors.
 * Persisted predictions + an accuracy feedback loop arrive with Phase 8.2.
 */

const isOpen = (s: string) => s === "open" || s === "overdue";
const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));

export interface HealthComponent {
  label: string;
  value: number;
}
export interface BusinessHealth {
  score: number;
  label: "Resilient" | "Watch" | "Fragile";
  components: HealthComponent[];
}
export interface ChurnRisk {
  clientId: string;
  name: string;
  probability: number;
  revenueAtRisk: number;
  relationshipDays: number;
  signals: string[];
}
export interface DeadlineRisk {
  id: string;
  task: string;
  owner: string;
  deadline: string | null;
  probability: number;
  factors: string[];
}
export interface RevenuePoint {
  month: string;
  actual: number | null;
  forecast: number | null;
}
export interface RevenueForecast {
  series: RevenuePoint[];
  next30: number;
  next60: number;
  next90: number;
}
export interface EarlyWarning {
  id: string;
  type: string;
  severity: "critical" | "high" | "medium";
  title: string;
  detail: string;
  confidence: number;
}
export interface PredictionData {
  health: BusinessHealth;
  warnings: EarlyWarning[];
  churn: ChurnRisk[];
  deadlineRisks: DeadlineRisk[];
  revenue: RevenueForecast;
}

export async function getPredictionData(): Promise<PredictionData> {
  const now = new Date();
  const [commitments, clients, invoices] = await Promise.all([
    prisma.commitment.findMany({
      select: {
        id: true,
        task: true,
        owner: true,
        clientId: true,
        status: true,
        deadline: true,
        priority: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.client.findMany({ select: { id: true, name: true, riskScore: true, status: true, createdAt: true } }),
    prisma.invoice.findMany({
      select: { amount: true, paidAmount: true, dueDate: true, paidDate: true, status: true, clientId: true },
    }),
  ]);

  // ---- Health composite ----------------------------------------------------
  const total = commitments.length;
  const done = commitments.filter((c) => c.status === "done").length;
  const open = commitments.filter((c) => isOpen(c.status)).length;
  const overdue = commitments.filter((c) => isOverdue(c.deadline, c.status)).length;
  const invoiced = invoices.reduce((s, i) => s + i.amount, 0);
  const collected = invoices.reduce((s, i) => s + i.paidAmount, 0);

  const completion = total ? done / total : 1;
  const onTime = open ? 1 - overdue / open : 1;
  const collection = invoiced ? collected / invoiced : 1;
  const clientHealth = clients.length
    ? 1 - clients.reduce((s, c) => s + c.riskScore, 0) / clients.length / 100
    : 1;

  const openByOwner = new Map<string, number>();
  for (const c of commitments) if (isOpen(c.status)) openByOwner.set(c.owner, (openByOwner.get(c.owner) ?? 0) + 1);
  const maxShare = open ? Math.max(...openByOwner.values()) / open : 0;
  const balance = open ? 1 - maxShare : 1;

  const score = Math.round(
    100 * (0.3 * completion + 0.2 * onTime + 0.2 * collection + 0.15 * clientHealth + 0.15 * balance),
  );
  const health: BusinessHealth = {
    score,
    label: score >= 70 ? "Resilient" : score >= 40 ? "Watch" : "Fragile",
    components: [
      { label: "Completion", value: Math.round(completion * 100) },
      { label: "On-time", value: Math.round(onTime * 100) },
      { label: "Collection", value: Math.round(collection * 100) },
      { label: "Client health", value: Math.round(clientHealth * 100) },
      { label: "Workload balance", value: Math.round(balance * 100) },
    ],
  };

  // ---- Client churn risk ---------------------------------------------------
  const churn: ChurnRisk[] = clients
    .filter((c) => c.status !== "churned")
    .map((c) => {
      const theirs = commitments.filter((cm) => cm.clientId === c.id);
      const invs = invoices.filter((i) => i.clientId === c.id);
      const overdueToClient = theirs.filter((cm) => isOverdue(cm.deadline, cm.status)).length;
      const lastActivity = theirs.length
        ? Math.max(...theirs.map((cm) => new Date(cm.createdAt).getTime()))
        : null;
      const daysSince = lastActivity ? differenceInDays(now, new Date(lastActivity)) : 999;
      const lateInvoices = invs.filter((i) =>
        i.paidDate
          ? differenceInDays(new Date(i.paidDate), new Date(i.dueDate)) > 3
          : i.status !== "paid" && differenceInDays(now, new Date(i.dueDate)) > 3,
      ).length;
      const revenueAtRisk = invs.filter((i) => i.status !== "paid").reduce((s, i) => s + (i.amount - i.paidAmount), 0);

      const signals: string[] = [];
      let p = c.riskScore * 0.5;
      if (overdueToClient > 0) {
        p += overdueToClient * 8;
        signals.push(`${overdueToClient} overdue commitment${overdueToClient > 1 ? "s" : ""} to this client`);
      }
      if (lateInvoices > 0) {
        p += lateInvoices * 6;
        signals.push(`${lateInvoices} invoice${lateInvoices > 1 ? "s" : ""} paid/owed late`);
      }
      if (lastActivity && daysSince > 14) {
        p += daysSince > 21 ? 15 : 8;
        signals.push(`No new activity in ${daysSince} days`);
      }
      if (c.riskScore >= 50) signals.push(`Risk score already ${c.riskScore}/100`);
      if (signals.length === 0) signals.push("No churn signals detected");

      return {
        clientId: c.id,
        name: c.name,
        probability: Math.round(clamp(p)),
        revenueAtRisk,
        relationshipDays: differenceInDays(now, new Date(c.createdAt)),
        signals,
      };
    })
    .filter((c) => c.signals[0] !== "No churn signals detected" || c.probability > 0)
    .sort((a, b) => b.probability - a.probability);

  // ---- Deadline-miss risk --------------------------------------------------
  const ownerLateRate = new Map<string, number>();
  {
    const resolvedByOwner = new Map<string, { total: number; late: number }>();
    for (const c of commitments) {
      if (c.status === "done" || c.status === "overdue") {
        const e = resolvedByOwner.get(c.owner) ?? { total: 0, late: 0 };
        e.total++;
        if (c.status === "overdue" || isOverdue(c.deadline, c.status)) e.late++;
        resolvedByOwner.set(c.owner, e);
      }
    }
    for (const [owner, { total, late }] of resolvedByOwner) ownerLateRate.set(owner, total ? late / total : 0);
  }

  const deadlineRisks: DeadlineRisk[] = commitments
    .filter((c) => isOpen(c.status))
    .map((c) => {
      const factors: string[] = [];
      let p = 0;
      if (isOverdue(c.deadline, c.status)) {
        p = 95;
        factors.push("Already past deadline");
      } else {
        const load = openByOwner.get(c.owner) ?? 0;
        if (load > 6) {
          p += 30;
          factors.push(`${c.owner} has ${load} open commitments (overloaded)`);
        }
        if (!c.deadline) {
          p += 15;
          factors.push("No specific deadline set");
        }
        const ageDays = differenceInDays(now, new Date(c.createdAt));
        if (ageDays >= 5) {
          p += 12;
          factors.push("No progress logged recently");
        }
        const lateRate = ownerLateRate.get(c.owner) ?? 0;
        if (lateRate > 0.3) {
          p += Math.round(lateRate * 25);
          factors.push(`${c.owner} misses ~${Math.round(lateRate * 100)}% of deadlines`);
        }
        if (c.deadline) {
          const dleft = differenceInDays(new Date(c.deadline), now);
          if (dleft >= 0 && dleft <= 2) {
            p += 20;
            factors.push("Due within 2 days");
          }
        }
      }
      if (factors.length === 0) factors.push("On track");
      return {
        id: c.id,
        task: c.task,
        owner: c.owner,
        deadline: c.deadline ? new Date(c.deadline).toISOString() : null,
        probability: Math.round(clamp(p)),
        factors,
      };
    })
    .sort((a, b) => b.probability - a.probability)
    .slice(0, 12);

  // ---- Revenue forecast ----------------------------------------------------
  const series: RevenuePoint[] = [];
  const monthlyActuals: number[] = [];
  for (let i = 5; i >= 0; i--) {
    const m = subMonths(now, i);
    const s = startOfMonth(m);
    const e = endOfMonth(m);
    const actual = invoices
      .filter((inv) => inv.paidDate && new Date(inv.paidDate) >= s && new Date(inv.paidDate) <= e)
      .reduce((sum, inv) => sum + inv.paidAmount, 0);
    monthlyActuals.push(actual);
    series.push({ month: format(m, "MMM"), actual: Math.round(actual), forecast: null });
  }
  const histAvg = monthlyActuals.length ? monthlyActuals.reduce((s, n) => s + n, 0) / monthlyActuals.length : 0;
  for (let i = 1; i <= 3; i++) {
    const m = addMonths(now, i);
    const s = startOfMonth(m);
    const e = endOfMonth(m);
    const due = invoices
      .filter((inv) => inv.status !== "paid" && new Date(inv.dueDate) >= s && new Date(inv.dueDate) <= e)
      .reduce((sum, inv) => sum + (inv.amount - inv.paidAmount), 0);
    const forecast = Math.round(due * 0.85 + histAvg * 0.15);
    series.push({ month: format(m, "MMM"), actual: null, forecast });
  }
  const windowSum = (days: number) =>
    invoices
      .filter((inv) => inv.status !== "paid" && differenceInDays(new Date(inv.dueDate), now) >= -3 && differenceInDays(new Date(inv.dueDate), now) <= days)
      .reduce((s, inv) => s + (inv.amount - inv.paidAmount), 0);
  const revenue: RevenueForecast = {
    series,
    next30: Math.round(windowSum(30)),
    next60: Math.round(windowSum(60)),
    next90: Math.round(windowSum(90)),
  };

  // ---- Early-warning system ------------------------------------------------
  const warnings: EarlyWarning[] = [];
  const createdInRange = (fromDaysAgo: number, toDaysAgo: number) =>
    commitments.filter((c) => {
      const d = differenceInDays(now, new Date(c.createdAt));
      return d >= toDaysAgo && d < fromDaysAgo;
    }).length;
  const last21 = createdInRange(21, 0);
  const prev21 = createdInRange(42, 21);
  if (prev21 >= 3 && last21 < prev21 * 0.6) {
    warnings.push({
      id: "revenue-cliff",
      type: "revenue_cliff",
      severity: "high",
      title: "New work is dropping",
      detail: `New commitments fell from ${prev21} to ${last21} over the last 3 weeks. In your business, sustained drops precede revenue dips.`,
      confidence: 72,
    });
  }
  const lastNew = commitments.length
    ? differenceInDays(now, new Date(Math.max(...commitments.map((c) => new Date(c.createdAt).getTime()))))
    : 999;
  if (lastNew > 14) {
    warnings.push({
      id: "pipeline-drying",
      type: "pipeline_drying",
      severity: "medium",
      title: "Pipeline drying up",
      detail: `No new commitments created in ${lastNew} days — your work intake has stalled.`,
      confidence: 60,
    });
  }
  for (const [owner, count] of openByOwner) {
    if (count >= 8) {
      warnings.push({
        id: `burnout-${owner}`,
        type: "team_burnout",
        severity: "high",
        title: `${owner} is overloaded`,
        detail: `${owner} has ${count} open commitments. In your history, this load precedes missed deadlines and performance drops.`,
        confidence: 68,
      });
    }
  }
  if (churn[0] && churn[0].probability >= 60) {
    warnings.push({
      id: `churn-${churn[0].clientId}`,
      type: "client_drift",
      severity: churn[0].probability >= 75 ? "critical" : "high",
      title: `${churn[0].name} may be drifting`,
      detail: `Churn probability ${churn[0].probability}%. ${churn[0].signals.slice(0, 2).join("; ")}.`,
      confidence: churn[0].probability,
    });
  }
  warnings.sort((a, b) => {
    const rank = { critical: 0, high: 1, medium: 2 };
    return rank[a.severity] - rank[b.severity] || b.confidence - a.confidence;
  });

  return { health, warnings, churn, deadlineRisks, revenue };
}
