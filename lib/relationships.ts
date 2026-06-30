import { prisma } from "./prisma";
import { isOverdue } from "./dates";

/**
 * Phase 10 — Relationship Intelligence (single-tenant, computed live).
 *
 * The OS tracks commitments and revenue, but nothing measured the *health of the
 * relationship itself*: who you're losing touch with, which accounts are cooling
 * before they churn. This derives a "relationship temperature" per client from
 * interaction recency + cadence + open-loop hygiene + payment behavior — every
 * figure recomputed from existing data, no new tables.
 */

const DAY = 24 * 60 * 60 * 1000;

export type Temperature = "warm" | "cooling" | "cold";
export type Trend = "up" | "down" | "flat";

export interface AccountCard {
  clientId: string;
  name: string;
  status: string; // active | at-risk | churned
  warmth: number; // 0-100, higher = healthier relationship
  temperature: Temperature;
  trend: Trend;
  lastTouch: string | null; // ISO
  daysSinceTouch: number | null;
  interactions90d: number;
  openCommitments: number;
  overdueCommitments: number;
  unpaidBalance: number;
  signals: string[];
  nextStep: string;
}

export interface RelationshipData {
  generatedAt: string;
  overallWarmth: number;
  totalAccounts: number;
  warm: number;
  cooling: number;
  cold: number;
  coolingThisMonth: number; // accounts whose trend is down
  accounts: AccountCard[];
}

function temperatureOf(warmth: number, churned: boolean): Temperature {
  if (churned) return "cold";
  if (warmth >= 66) return "warm";
  if (warmth >= 40) return "cooling";
  return "cold";
}

export async function getRelationshipData(): Promise<RelationshipData> {
  const now = Date.now();
  const [clients, commitments, invoices] = await Promise.all([
    prisma.client.findMany(),
    prisma.commitment.findMany({
      select: {
        clientId: true,
        client: true,
        status: true,
        deadline: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.invoice.findMany({
      select: {
        clientId: true,
        clientName: true,
        amount: true,
        paidAmount: true,
        status: true,
        issueDate: true,
        paidDate: true,
        lastFollowUp: true,
      },
    }),
  ]);

  const accounts: AccountCard[] = clients.map((client) => {
    const byId = (cId: string | null) => cId === client.id;
    const byName = (name: string | null) =>
      !!name && name.toLowerCase() === client.name.toLowerCase();

    const clientCommitments = commitments.filter((c) => byId(c.clientId) || byName(c.client));
    const clientInvoices = invoices.filter((i) => byId(i.clientId) || byName(i.clientName));

    // --- last touch + cadence -------------------------------------------------
    const touchTimes: number[] = [];
    for (const c of clientCommitments) {
      touchTimes.push(c.createdAt.getTime());
      touchTimes.push(c.updatedAt.getTime());
    }
    for (const i of clientInvoices) {
      touchTimes.push(i.issueDate.getTime());
      if (i.paidDate) touchTimes.push(i.paidDate.getTime());
      if (i.lastFollowUp) touchTimes.push(i.lastFollowUp.getTime());
    }
    const lastTouchMs = touchTimes.length ? Math.max(...touchTimes) : null;
    const daysSinceTouch = lastTouchMs == null ? null : Math.floor((now - lastTouchMs) / DAY);

    const inWindow = (ms: number, fromDaysAgo: number, toDaysAgo: number) => {
      const age = (now - ms) / DAY;
      return age >= toDaysAgo && age < fromDaysAgo;
    };
    const touchesIn = (fromDaysAgo: number, toDaysAgo: number) =>
      touchTimes.filter((ms) => inWindow(ms, fromDaysAgo, toDaysAgo)).length;

    const interactions90d = touchesIn(90, 0);
    const recent30 = touchesIn(30, 0);
    const prior30 = touchesIn(60, 30);

    // --- open loops + money ---------------------------------------------------
    const openCommitments = clientCommitments.filter(
      (c) => c.status === "open" || c.status === "overdue",
    ).length;
    const overdueCommitments = clientCommitments.filter((c) =>
      isOverdue(c.deadline, c.status),
    ).length;
    const unpaidBalance = clientInvoices
      .filter((i) => i.status !== "paid" && i.status !== "written_off")
      .reduce((sum, i) => sum + Math.max(0, i.amount - i.paidAmount), 0);

    // --- warmth score ---------------------------------------------------------
    const signals: string[] = [];
    let warmth = 100;

    if (daysSinceTouch == null) {
      warmth -= 50;
      signals.push("No tracked interactions yet");
    } else if (daysSinceTouch > 60) {
      warmth -= 65;
      signals.push(`Silent for ${daysSinceTouch} days`);
    } else if (daysSinceTouch > 30) {
      warmth -= 45;
      signals.push(`No contact in ${daysSinceTouch} days`);
    } else if (daysSinceTouch > 14) {
      warmth -= 25;
      signals.push(`Last touch ${daysSinceTouch} days ago`);
    } else if (daysSinceTouch > 7) {
      warmth -= 10;
    }

    const cadenceBoost = Math.min(20, interactions90d * 4);
    warmth += cadenceBoost;
    if (interactions90d >= 5) signals.push(`Active — ${interactions90d} touches in 90d`);

    if (overdueCommitments > 0) {
      warmth -= Math.min(20, overdueCommitments * 5);
      signals.push(`${overdueCommitments} overdue commitment${overdueCommitments === 1 ? "" : "s"}`);
    }
    if (unpaidBalance > 0) {
      signals.push(`₹${Math.round(unpaidBalance).toLocaleString("en-IN")} outstanding`);
    }
    if (client.riskScore > 0) {
      warmth -= Math.round(client.riskScore * 0.2);
    }
    if (client.status === "churned") {
      warmth = Math.min(warmth, 20);
      signals.push("Marked churned");
    }

    warmth = Math.max(0, Math.min(100, Math.round(warmth)));

    // --- trend ----------------------------------------------------------------
    let trend: Trend = "flat";
    if (recent30 > prior30) trend = "up";
    else if (recent30 < prior30) trend = "down";
    if (trend === "down") signals.push("Engagement slowing vs last month");

    const temperature = temperatureOf(warmth, client.status === "churned");

    // --- next step ------------------------------------------------------------
    let nextStep: string;
    if (client.status === "churned") {
      nextStep = "Win-back: a personal note acknowledging the gap can reopen the door.";
    } else if (overdueCommitments > 0) {
      nextStep = `Close the ${overdueCommitments} overdue item${
        overdueCommitments === 1 ? "" : "s"
      } — unmet promises cool relationships fastest.`;
    } else if (daysSinceTouch != null && daysSinceTouch > 21) {
      nextStep = `Reach out — it's been ${daysSinceTouch} days. A quick check-in resets the cadence.`;
    } else if (unpaidBalance > 0) {
      nextStep = "Pair the next touch with a gentle payment nudge.";
    } else if (temperature === "warm") {
      nextStep = "Healthy. Keep the rhythm; consider an expansion conversation.";
    } else {
      nextStep = "Schedule a proactive check-in this week.";
    }

    return {
      clientId: client.id,
      name: client.name,
      status: client.status,
      warmth,
      temperature,
      trend,
      lastTouch: lastTouchMs == null ? null : new Date(lastTouchMs).toISOString(),
      daysSinceTouch,
      interactions90d,
      openCommitments,
      overdueCommitments,
      unpaidBalance: Math.round(unpaidBalance),
      signals,
      nextStep,
    };
  });

  // Coldest / most at-risk first.
  accounts.sort((a, b) => a.warmth - b.warmth);

  const warm = accounts.filter((a) => a.temperature === "warm").length;
  const cooling = accounts.filter((a) => a.temperature === "cooling").length;
  const cold = accounts.filter((a) => a.temperature === "cold").length;
  const overallWarmth = accounts.length
    ? Math.round(accounts.reduce((s, a) => s + a.warmth, 0) / accounts.length)
    : 0;

  return {
    generatedAt: new Date().toISOString(),
    overallWarmth,
    totalAccounts: accounts.length,
    warm,
    cooling,
    cold,
    coolingThisMonth: accounts.filter((a) => a.trend === "down").length,
    accounts,
  };
}
