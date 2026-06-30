import { subDays } from "date-fns";
import { prisma } from "./prisma";
import { formatINR } from "./invoices";

/**
 * Phase 18 — Momentum / "What Changed" Intelligence (single-tenant, computed live).
 *
 * Every other module shows a current snapshot. Pulse shows the *delta*: what
 * changed in the last N days vs the prior N days — new/completed/slipped
 * commitments, cash collected, new clients, meetings — plus a momentum verdict
 * and a chronological change feed. Deterministic, no LLM, no new tables.
 */

export type Trend = "up" | "down" | "neutral";
export type Direction = "positive" | "negative" | "neutral";
export type Momentum = "accelerating" | "steady" | "slowing";
export type ChangeCategory = "commitments" | "revenue" | "clients" | "meetings";

export interface MetricDelta {
  key: string;
  label: string;
  current: number;
  prior: number;
  delta: number;
  deltaPct: number;
  trend: Trend;
  invert: boolean; // true when "up" is bad (e.g. slipped)
  positive: boolean; // net good/bad accounting for invert
  isCurrency?: boolean;
}

export interface ChangeItem {
  id: string;
  category: ChangeCategory;
  direction: Direction;
  title: string;
  detail: string;
  date: string | null;
}

export interface PulseData {
  generatedAt: string;
  windowDays: number;
  momentum: Momentum;
  summary: string;
  metrics: MetricDelta[];
  wins: ChangeItem[];
  concerns: ChangeItem[];
  feed: ChangeItem[];
}

function mkMetric(
  key: string,
  label: string,
  current: number,
  prior: number,
  opts: { invert?: boolean; isCurrency?: boolean } = {},
): MetricDelta {
  const invert = !!opts.invert;
  const delta = current - prior;
  const deltaPct = prior === 0 ? (current > 0 ? 100 : 0) : Math.round((delta / prior) * 100);
  const trend: Trend = delta > 0 ? "up" : delta < 0 ? "down" : "neutral";
  const positive = delta === 0 ? true : invert ? delta < 0 : delta > 0;
  return { key, label, current, prior, delta, deltaPct, trend, invert, positive, isCurrency: opts.isCurrency };
}

export async function getPulse(opts: { days?: number } = {}): Promise<PulseData> {
  const days = opts.days && opts.days > 0 && opts.days <= 90 ? opts.days : 7;
  const now = new Date();
  const curStart = subDays(now, days);
  const priorStart = subDays(now, days * 2);

  const inCur = (d: Date | null) => !!d && d >= curStart && d <= now;
  const inPrior = (d: Date | null) => !!d && d >= priorStart && d < curStart;

  const [commitments, invoices, clients, meetings] = await Promise.all([
    prisma.commitment.findMany({
      select: {
        id: true,
        task: true,
        owner: true,
        client: true,
        status: true,
        deadline: true,
        priority: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.invoice.findMany({
      select: {
        id: true,
        invoiceNumber: true,
        clientName: true,
        amount: true,
        paidAmount: true,
        status: true,
        issueDate: true,
        dueDate: true,
        paidDate: true,
      },
    }),
    prisma.client.findMany({ select: { id: true, name: true, createdAt: true } }),
    prisma.meeting.findMany({
      select: { id: true, title: true, platform: true, commitmentCount: true, createdAt: true },
    }),
  ]);

  // --- commitments ------------------------------------------------------------
  const createdCur = commitments.filter((c) => inCur(c.createdAt)).length;
  const createdPrior = commitments.filter((c) => inPrior(c.createdAt)).length;

  const isDone = (s: string) => s === "done";
  const completedCur = commitments.filter((c) => isDone(c.status) && inCur(c.updatedAt)).length;
  const completedPrior = commitments.filter((c) => isDone(c.status) && inPrior(c.updatedAt)).length;

  const open = (s: string) => s === "open" || s === "overdue";
  const slippedCurList = commitments.filter(
    (c) => open(c.status) && c.deadline && c.deadline >= curStart && c.deadline < now,
  );
  const slippedPrior = commitments.filter(
    (c) => open(c.status) && c.deadline && c.deadline >= priorStart && c.deadline < curStart,
  ).length;

  // --- revenue ----------------------------------------------------------------
  const collectedCur = invoices
    .filter((i) => inCur(i.paidDate))
    .reduce((s, i) => s + i.paidAmount, 0);
  const collectedPrior = invoices
    .filter((i) => inPrior(i.paidDate))
    .reduce((s, i) => s + i.paidAmount, 0);

  const invoicedCur = invoices.filter((i) => inCur(i.issueDate)).reduce((s, i) => s + i.amount, 0);
  const invoicedPrior = invoices.filter((i) => inPrior(i.issueDate)).reduce((s, i) => s + i.amount, 0);

  const overdueInvCurList = invoices.filter(
    (i) =>
      (i.status === "unpaid" || i.status === "partial") &&
      i.dueDate >= curStart &&
      i.dueDate < now,
  );

  // --- clients & meetings -----------------------------------------------------
  const newClientsCur = clients.filter((c) => inCur(c.createdAt));
  const newClientsPrior = clients.filter((c) => inPrior(c.createdAt)).length;

  const meetingsCurList = meetings.filter((m) => inCur(m.createdAt));
  const meetingsPrior = meetings.filter((m) => inPrior(m.createdAt)).length;

  const metrics: MetricDelta[] = [
    mkMetric("created", "New commitments", createdCur, createdPrior),
    mkMetric("completed", "Completed", completedCur, completedPrior),
    mkMetric("slipped", "Newly overdue", slippedCurList.length, slippedPrior, { invert: true }),
    mkMetric("collected", "Collected", Math.round(collectedCur), Math.round(collectedPrior), { isCurrency: true }),
    mkMetric("invoiced", "Invoiced", Math.round(invoicedCur), Math.round(invoicedPrior), { isCurrency: true }),
    mkMetric("clients", "New clients", newClientsCur.length, newClientsPrior),
    mkMetric("meetings", "Meetings", meetingsCurList.length, meetingsPrior),
  ];

  // --- momentum verdict -------------------------------------------------------
  let momentumScore = 0;
  momentumScore += completedCur - completedPrior;
  momentumScore -= (slippedCurList.length - slippedPrior) * 1.5;
  momentumScore += collectedCur > collectedPrior ? 2 : collectedCur < collectedPrior ? -2 : 0;
  momentumScore += createdCur - createdPrior > 0 ? 1 : 0;
  const momentum: Momentum =
    momentumScore >= 2 ? "accelerating" : momentumScore <= -2 ? "slowing" : "steady";

  // --- change feed (wins / concerns / chronological) --------------------------
  const feed: ChangeItem[] = [];

  if (completedCur > 0) {
    feed.push({
      id: "completed-batch",
      category: "commitments",
      direction: "positive",
      title: `${completedCur} commitment${completedCur === 1 ? "" : "s"} completed`,
      detail:
        completedCur >= completedPrior
          ? `Up from ${completedPrior} the prior ${days} days.`
          : `Down from ${completedPrior} the prior ${days} days.`,
      date: now.toISOString(),
    });
  }
  if (collectedCur > 0) {
    feed.push({
      id: "collected-batch",
      category: "revenue",
      direction: "positive",
      title: `${formatINR(Math.round(collectedCur))} collected`,
      detail: `Across ${invoices.filter((i) => inCur(i.paidDate)).length} payment(s).`,
      date: now.toISOString(),
    });
  }
  for (const c of newClientsCur.slice(0, 8)) {
    feed.push({
      id: `client-${c.id}`,
      category: "clients",
      direction: "positive",
      title: `New client: ${c.name}`,
      detail: "Added this period.",
      date: c.createdAt.toISOString(),
    });
  }
  for (const m of meetingsCurList.slice(0, 8)) {
    feed.push({
      id: `meeting-${m.id}`,
      category: "meetings",
      direction: m.commitmentCount > 0 ? "positive" : "neutral",
      title: `Meeting: ${m.title || m.platform}`,
      detail: m.commitmentCount > 0 ? `${m.commitmentCount} commitment(s) extracted.` : "Captured.",
      date: m.createdAt.toISOString(),
    });
  }
  for (const c of slippedCurList.slice(0, 10)) {
    feed.push({
      id: `slip-${c.id}`,
      category: "commitments",
      direction: "negative",
      title: `Slipped: ${c.task.length > 60 ? c.task.slice(0, 60) + "…" : c.task}`,
      detail: `${c.owner}${c.client ? ` · ${c.client}` : ""} — deadline passed, still open.`,
      date: c.deadline ? c.deadline.toISOString() : null,
    });
  }
  for (const i of overdueInvCurList.slice(0, 10)) {
    feed.push({
      id: `inv-${i.id}`,
      category: "revenue",
      direction: "negative",
      title: `Invoice overdue: ${i.invoiceNumber}`,
      detail: `${i.clientName} — ${formatINR(Math.max(0, i.amount - i.paidAmount))} now past due.`,
      date: i.dueDate.toISOString(),
    });
  }

  feed.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const wins = feed.filter((f) => f.direction === "positive");
  const concerns = feed.filter((f) => f.direction === "negative");

  // --- narrative --------------------------------------------------------------
  const summary = buildSummary(momentum, {
    days,
    completedCur,
    createdCur,
    slipped: slippedCurList.length,
    collectedCur,
    newClients: newClientsCur.length,
    meetings: meetingsCurList.length,
  });

  return {
    generatedAt: now.toISOString(),
    windowDays: days,
    momentum,
    summary,
    metrics,
    wins,
    concerns,
    feed: feed.slice(0, 25),
  };
}

function buildSummary(
  momentum: Momentum,
  d: {
    days: number;
    completedCur: number;
    createdCur: number;
    slipped: number;
    collectedCur: number;
    newClients: number;
    meetings: number;
  },
): string {
  const parts: string[] = [];
  const lead =
    momentum === "accelerating"
      ? "Momentum is building."
      : momentum === "slowing"
        ? "Momentum is slowing."
        : "A steady week.";
  parts.push(lead);
  if (d.completedCur > 0) parts.push(`${d.completedCur} closed`);
  if (d.createdCur > 0) parts.push(`${d.createdCur} new`);
  if (d.collectedCur > 0) parts.push(`${formatINR(Math.round(d.collectedCur))} collected`);
  if (d.newClients > 0) parts.push(`${d.newClients} new client${d.newClients === 1 ? "" : "s"}`);
  if (d.meetings > 0) parts.push(`${d.meetings} meeting${d.meetings === 1 ? "" : "s"}`);
  if (d.slipped > 0) parts.push(`but ${d.slipped} item${d.slipped === 1 ? "" : "s"} slipped`);
  if (parts.length === 1) parts.push(`nothing notable changed in the last ${d.days} days`);
  return parts.join(" · ") + ".";
}
