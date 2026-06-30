import { NextRequest, NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron";
import { prisma } from "@/lib/prisma";
import { getAnthropic, MODEL, hasApiKey } from "@/lib/anthropic";
import { computeOverview, periodRange, type AnalyticsData, type Range } from "@/lib/analytics";
import { todayLabel } from "@/lib/dates";
import type {
  AiInsights,
  AiTrendItem,
  AiAnomaly,
  AnalyticsOverview,
} from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const SYSTEM = `You are a senior business performance analyst. You are given two weeks of metrics for a small business — the current 7 days and the previous 7 days — covering commitments, invoices/collections, clients and team workload. Analyze week-over-week and surface what matters.

Return ONLY a JSON object (no text, no markdown, no code fences) with exactly these keys:
{
  "headline": "one-sentence summary of how the week went",
  "improving": [ { "metric": "...", "change": "+12%", "reason": "why it moved", "insight": "what it means" } ],
  "declining": [ { "metric": "...", "change": "-8%", "reason": "why it moved", "recommendation": "what to do" } ],
  "anomalies": [ { "observation": "what looks unusual", "significance": "why it matters", "action": "what to investigate or do" } ],
  "weeklyScore": 0-100,
  "topRecommendation": "the single most important action for next week"
}
No text before or after the JSON object.`;

function parseJsonObject(text: string): Record<string, unknown> {
  const cleaned = text.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const candidate = start !== -1 && end !== -1 && end > start ? cleaned.slice(start, end + 1) : cleaned;
  const value = JSON.parse(candidate);
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Model response was not a JSON object.");
  }
  return value as Record<string, unknown>;
}

const str = (v: unknown): string => (v === null || v === undefined ? "" : String(v).trim());

function trendItems(raw: unknown, kind: "improving" | "declining"): AiTrendItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
    .map((r) => {
      const item: AiTrendItem = {
        metric: str(r.metric),
        change: str(r.change),
        reason: str(r.reason),
      };
      if (kind === "improving") item.insight = str(r.insight);
      else item.recommendation = str(r.recommendation);
      return item;
    })
    .filter((i) => i.metric);
}

function anomalies(raw: unknown): AiAnomaly[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
    .map((r) => ({
      observation: str(r.observation),
      significance: str(r.significance),
      action: str(r.action),
    }))
    .filter((a) => a.observation);
}

function normalizeInsights(raw: Record<string, unknown>): AiInsights {
  const score = Number(raw.weeklyScore);
  return {
    headline: str(raw.headline),
    improving: trendItems(raw.improving, "improving"),
    declining: trendItems(raw.declining, "declining"),
    anomalies: anomalies(raw.anomalies),
    weeklyScore: Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : 0,
    topRecommendation: str(raw.topRecommendation),
  };
}

function summarize(o: AnalyticsOverview) {
  return {
    period: o.period,
    commitments: {
      total: o.commitments.total,
      open: o.commitments.open,
      overdue: o.commitments.overdue,
      completed: o.commitments.completed,
      completionRate: o.commitments.completionRate,
      bySourceType: o.commitments.bySourceType,
    },
    invoices: {
      totalInvoiced: o.invoices.totalInvoiced,
      totalCollected: o.invoices.totalCollected,
      totalOverdue: o.invoices.totalOverdue,
      collectionRate: o.invoices.collectionRate,
      avgDaysToCollect: o.invoices.avgDaysToCollect,
    },
    clients: o.clients,
    team: {
      topOwners: o.team.byOwner.slice(0, 5),
      workload: o.team.workloadDistribution.slice(0, 5),
    },
    aging: o.aging,
  };
}

/** Compute weekly AI insights from current vs previous 7-day metrics. */
async function computeInsights(): Promise<AiInsights> {
  const [commitments, invoices, clients, projects, payments] = await Promise.all([
    prisma.commitment.findMany(),
    prisma.invoice.findMany(),
    prisma.client.findMany(),
    prisma.project.findMany(),
    prisma.paymentHistory.findMany(),
  ]);
  const data: AnalyticsData = { commitments, invoices, clients, projects, payments };

  const current = periodRange("7d");
  const previous: Range = {
    from: current.prevFrom,
    to: current.prevTo,
    prevFrom: current.prevFrom,
    prevTo: current.prevTo,
    label: "Previous 7 days",
  };

  const metrics = {
    today: todayLabel(),
    current: summarize(computeOverview(data, current)),
    previous: summarize(computeOverview(data, previous)),
  };

  const anthropic = getAnthropic();
  const message = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 1500,
    system: SYSTEM,
    messages: [{ role: "user", content: JSON.stringify(metrics) }],
  });
  const raw = message.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  return normalizeInsights(parseJsonObject(raw));
}

/**
 * Weekly AI insights cron. Recomputes the business performance read so the
 * dashboard can serve a fresh, cached result. Configured in vercel.json.
 */
async function run(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    if (process.env.NODE_ENV === "production") {
      // Fail closed: never allow unauthenticated cron runs in production.
      console.error("[cron/ai-insights] CRON_SECRET is not set; rejecting request.");
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    console.warn("[cron/ai-insights] CRON_SECRET is not set; allowing request (development only).");
  } else if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!hasApiKey()) {
    return NextResponse.json({ skipped: "no API key" });
  }
  try {
    const insights = await computeInsights();
    return NextResponse.json({ insights, ranAt: new Date().toISOString() });
  } catch (err) {
    console.error("[cron/ai-insights] failed:", err);
    return NextResponse.json({ error: "AI insights cron failed." }, { status: 502 });
  }
}

export async function GET(req: NextRequest) {
  return run(req);
}
export async function POST(req: NextRequest) {
  return run(req);
}
