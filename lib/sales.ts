import { subMonths, startOfMonth } from "date-fns";
import { prisma } from "./prisma";

/**
 * Phase 10 — Sales Intelligence dashboard data (single-tenant, computed live).
 */

export interface SalesCallRow {
  id: string;
  platform: string;
  clientName: string | null;
  salesRepName: string | null;
  outcome: string | null;
  sentiment: string | null;
  sentimentScore: number | null;
  duration: number | null;
  status: string;
  summary: string | null;
  commitmentCount: number;
  createdAt: string;
}

export interface DealRow {
  clientId: string;
  clientName: string;
  dealStatus: string;
  riskScore: number;
  lastContact: string | null;
  daysSinceContact: number | null;
}

export interface RepRow {
  personId: string;
  name: string;
  totalCalls: number;
  winRate: number;
  commitmentMissRate: number;
  avgSentiment: number;
}

export interface SalesData {
  generatedAt: string;
  stats: {
    callsThisMonth: number;
    callsLastMonth: number;
    processed: number;
    totalCalls: number;
    commitmentsFromCalls: number;
    commitmentsFulfilledPct: number;
    avgSentiment: number;
    winRate: number;
    activeDeals: number;
    atRiskDeals: number;
  };
  recentCalls: SalesCallRow[];
  deals: DealRow[];
  reps: RepRow[];
}

function avg(nums: number[]): number {
  return nums.length ? Math.round(nums.reduce((s, n) => s + n, 0) / nums.length) : 0;
}

export async function getSalesData(): Promise<SalesData> {
  const now = new Date();
  const thisMonthStart = startOfMonth(now);
  const lastMonthStart = startOfMonth(subMonths(now, 1));

  const [calls, dealRows, repProfiles, clients, salesCommitments] = await Promise.all([
    prisma.salesCall.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.dealTimeline.findMany({ orderBy: { riskScore: "desc" }, take: 200 }),
    prisma.salesRepProfile.findMany({ include: { person: { select: { name: true } } } }),
    prisma.client.findMany({ select: { id: true, name: true } }),
    prisma.commitment.findMany({ where: { sourceType: "sales_call" }, select: { salesCallId: true, status: true } }),
  ]);

  const clientName = new Map(clients.map((c) => [c.id, c.name]));

  // commitments per call + fulfillment
  const perCall = new Map<string, number>();
  for (const c of salesCommitments) {
    if (c.salesCallId) perCall.set(c.salesCallId, (perCall.get(c.salesCallId) ?? 0) + 1);
  }
  const commitmentsFromCalls = salesCommitments.length;
  const fulfilled = salesCommitments.filter((c) => c.status === "done").length;
  const commitmentsFulfilledPct = commitmentsFromCalls
    ? Math.round((fulfilled / commitmentsFromCalls) * 100)
    : 0;

  const processed = calls.filter((c) => c.status === "processed").length;
  const callsThisMonth = calls.filter((c) => c.createdAt >= thisMonthStart).length;
  const callsLastMonth = calls.filter((c) => c.createdAt >= lastMonthStart && c.createdAt < thisMonthStart).length;
  const avgSentiment = avg(
    calls.filter((c) => c.sentimentScore != null).map((c) => c.sentimentScore as number),
  );

  const won = dealRows.filter((d) => d.dealStatus === "won").length;
  const lost = dealRows.filter((d) => d.dealStatus === "lost").length;
  const winRate = won + lost > 0 ? Math.round((won / (won + lost)) * 100) : 0;
  const activeDeals = dealRows.filter((d) => d.dealStatus === "active" || d.dealStatus === "at_risk").length;
  const atRiskDeals = dealRows.filter((d) => d.dealStatus === "at_risk").length;

  const recentCalls: SalesCallRow[] = calls.slice(0, 50).map((c) => ({
    id: c.id,
    platform: c.platform,
    clientName: c.clientName,
    salesRepName: c.salesRepName,
    outcome: c.outcome,
    sentiment: c.sentiment,
    sentimentScore: c.sentimentScore,
    duration: c.duration,
    status: c.status,
    summary: c.summary,
    commitmentCount: perCall.get(c.id) ?? 0,
    createdAt: c.createdAt.toISOString(),
  }));

  const deals: DealRow[] = dealRows.map((d) => ({
    clientId: d.clientId,
    clientName: clientName.get(d.clientId) ?? "Unknown client",
    dealStatus: d.dealStatus,
    riskScore: d.riskScore,
    lastContact: d.lastContact ? d.lastContact.toISOString() : null,
    daysSinceContact: d.lastContact
      ? Math.floor((now.getTime() - d.lastContact.getTime()) / 86_400_000)
      : null,
  }));

  const reps: RepRow[] = repProfiles
    .map((r) => ({
      personId: r.personId,
      name: r.person?.name ?? "Unknown",
      totalCalls: r.totalCalls,
      winRate: Math.round(r.winRate * 100),
      commitmentMissRate: Math.round(r.commitmentMissRate * 100),
      avgSentiment: avg(Array.isArray(r.sentimentTrend) ? (r.sentimentTrend as number[]) : []),
    }))
    .sort((a, b) => b.totalCalls - a.totalCalls);

  return {
    generatedAt: now.toISOString(),
    stats: {
      callsThisMonth,
      callsLastMonth,
      processed,
      totalCalls: calls.length,
      commitmentsFromCalls,
      commitmentsFulfilledPct,
      avgSentiment,
      winRate,
      activeDeals,
      atRiskDeals,
    },
    recentCalls,
    deals,
    reps,
  };
}
