import { startOfWeek, addWeeks, format, differenceInCalendarDays, subMonths } from "date-fns";
import { prisma } from "./prisma";

/**
 * Phase 14 — Cashflow & Runway Intelligence (single-tenant, computed live).
 *
 * Phase 8 forecasts revenue; nothing modeled *cash position over time* or
 * runway. This projects probability-weighted collections from outstanding
 * invoices across a 13-week horizon, overlays an operating burn assumption
 * (derived from historical collections unless overridden), and reports the
 * resulting cash curve, runway, and best/expected/worst scenarios. No new
 * tables.
 */

const HORIZON_WEEKS = 13;

export interface CashflowOpts {
  currentCash?: number; // current bank balance; 0/undefined = unknown
  monthlyBurn?: number; // override the derived burn
}

export interface CashflowWeek {
  weekStart: string; // ISO
  label: string; // "Jul 7"
  expectedInflow: number;
  burn: number;
  net: number;
  cumulativeCash: number;
}

export interface Scenario {
  name: "worst" | "expected" | "best";
  totalInflow: number;
  endCash: number;
  runwayWeeks: number | null;
}

export interface CashflowData {
  generatedAt: string;
  horizonWeeks: number;
  assumptions: {
    currentCash: number;
    monthlyBurn: number;
    weeklyBurn: number;
    burnIsDerived: boolean;
    hasCashBalance: boolean;
  };
  grossOutstanding: number;
  expectedInflow: number; // weighted, over horizon
  runwayWeeks: number | null; // null = indefinite (cash-positive) or unknown
  runwayLabel: string;
  weeks: CashflowWeek[];
  scenarios: Scenario[];
}

/** Probability a given outstanding invoice is collected within the horizon. */
function collectionProbability(
  inv: { status: string; dueDate: Date },
  clientRisk: number,
  now: Date,
): number {
  let p: number;
  const od = differenceInCalendarDays(now, inv.dueDate);
  if (inv.status === "disputed") p = 0.3;
  else if (od <= 0) p = 0.85; // not yet due
  else if (od < 30) p = 0.7;
  else if (od < 60) p = 0.5;
  else if (od < 90) p = 0.35;
  else p = 0.2;
  // Riskier clients pay less reliably.
  p -= Math.min(0.2, (clientRisk / 100) * 0.2);
  return Math.max(0.05, Math.min(0.95, p));
}

/** When we expect the cash to land: the later of the due date and today. */
function expectedLandingWeekIndex(dueDate: Date, weekStarts: Date[]): number {
  const target = dueDate.getTime() > Date.now() ? dueDate : new Date();
  for (let i = weekStarts.length - 1; i >= 0; i--) {
    if (target.getTime() >= weekStarts[i].getTime()) return i;
  }
  return 0;
}

export async function getCashflowData(opts: CashflowOpts = {}): Promise<CashflowData> {
  const now = new Date();
  const [invoices, clients] = await Promise.all([
    prisma.invoice.findMany({
      where: { status: { in: ["unpaid", "partial", "disputed", "overdue"] } },
    }),
    prisma.client.findMany({ select: { id: true, riskScore: true } }),
  ]);
  const riskById = new Map(clients.map((c) => [c.id, c.riskScore]));

  // --- derive burn from the last 6 months of collections ----------------------
  const sixMonthsAgo = subMonths(now, 6);
  const collected = await prisma.invoice.findMany({
    where: { paidDate: { gte: sixMonthsAgo } },
    select: { paidAmount: true },
  });
  const totalCollected6mo = collected.reduce((s, i) => s + i.paidAmount, 0);
  const derivedMonthlyBurn = Math.round((totalCollected6mo / 6) * 0.8); // assume opex ≈ 80% of intake

  const monthlyBurn =
    opts.monthlyBurn != null && opts.monthlyBurn >= 0 ? opts.monthlyBurn : derivedMonthlyBurn;
  const burnIsDerived = !(opts.monthlyBurn != null && opts.monthlyBurn >= 0);
  const weeklyBurn = Math.round((monthlyBurn * 12) / 52);
  const currentCash = opts.currentCash && opts.currentCash > 0 ? opts.currentCash : 0;
  const hasCashBalance = currentCash > 0;

  // --- week buckets -----------------------------------------------------------
  const firstWeek = startOfWeek(now, { weekStartsOn: 1 });
  const weekStarts = Array.from({ length: HORIZON_WEEKS }, (_, i) => addWeeks(firstWeek, i));

  const weighted = new Array(HORIZON_WEEKS).fill(0);
  const best = new Array(HORIZON_WEEKS).fill(0);
  let grossOutstanding = 0;

  for (const inv of invoices) {
    const balance = Math.max(0, inv.amount - inv.paidAmount);
    if (balance <= 0) continue;
    grossOutstanding += balance;
    const idx = expectedLandingWeekIndex(inv.dueDate, weekStarts);
    const risk = inv.clientId ? riskById.get(inv.clientId) ?? 0 : 0;
    const p = collectionProbability(inv, risk, now);
    weighted[idx] += balance * p;
    best[idx] += balance; // best case = everything collected on schedule
  }

  // --- build the weekly cash curve (expected scenario) ------------------------
  const weeks: CashflowWeek[] = [];
  let running = currentCash;
  let runwayWeeks: number | null = null;
  for (let i = 0; i < HORIZON_WEEKS; i++) {
    const inflow = Math.round(weighted[i]);
    const net = inflow - weeklyBurn;
    running += net;
    if (hasCashBalance && runwayWeeks === null && running < 0) runwayWeeks = i;
    weeks.push({
      weekStart: weekStarts[i].toISOString(),
      label: format(weekStarts[i], "MMM d"),
      expectedInflow: inflow,
      burn: weeklyBurn,
      net,
      cumulativeCash: Math.round(running),
    });
  }

  const expectedInflow = Math.round(weighted.reduce((s, v) => s + v, 0));
  const bestInflow = Math.round(best.reduce((s, v) => s + v, 0));
  const worstInflow = Math.round(expectedInflow * 0.55);

  const totalBurn = weeklyBurn * HORIZON_WEEKS;
  const mkScenario = (name: Scenario["name"], inflow: number): Scenario => {
    const endCash = Math.round(currentCash + inflow - totalBurn);
    let rw: number | null = null;
    if (hasCashBalance) {
      // approximate runway as weeks until cash crosses zero at an even inflow rate
      const weeklyInflow = inflow / HORIZON_WEEKS;
      const weeklyNet = weeklyInflow - weeklyBurn;
      if (weeklyNet >= 0) rw = null;
      else rw = Math.max(0, Math.floor(currentCash / Math.abs(weeklyNet)));
    }
    return { name, totalInflow: inflow, endCash, runwayWeeks: rw };
  };

  const scenarios: Scenario[] = [
    mkScenario("worst", worstInflow),
    mkScenario("expected", expectedInflow),
    mkScenario("best", bestInflow),
  ];

  let runwayLabel: string;
  if (!hasCashBalance) {
    runwayLabel = "Set your current cash balance to project runway.";
  } else if (runwayWeeks === null) {
    runwayLabel = "Cash-positive across the 13-week horizon.";
  } else {
    runwayLabel = `Cash runs negative in ~${runwayWeeks} week${runwayWeeks === 1 ? "" : "s"} at the current burn.`;
  }

  return {
    generatedAt: now.toISOString(),
    horizonWeeks: HORIZON_WEEKS,
    assumptions: {
      currentCash,
      monthlyBurn,
      weeklyBurn,
      burnIsDerived,
      hasCashBalance,
    },
    grossOutstanding: Math.round(grossOutstanding),
    expectedInflow,
    runwayWeeks,
    runwayLabel,
    weeks,
    scenarios,
  };
}
