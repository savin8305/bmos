import { NextResponse } from "next/server";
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

/** Robustly recover a JSON object from a model response. */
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

/** Coerce a raw model object into the AiInsights shape. */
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

/** A compact, AI-friendly slice of an overview (avoids flooding the prompt). */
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

/**
 * GET /api/analytics/insights
 * Computes current vs previous 7-day metrics and asks Claude for a weekly
 * performance read. Always returns 200 with { insights, error? } so the
 * dashboard never breaks on a missing key or AI hiccup.
 */
export async function GET() {
  try {
    const [commitments, invoices, clients, projects, payments] = await Promise.all([
      prisma.commitment.findMany(),
      prisma.invoice.findMany(),
      prisma.client.findMany(),
      prisma.project.findMany(),
      prisma.paymentHistory.findMany(),
    ]);
    const data: AnalyticsData = { commitments, invoices, clients, projects, payments };

    const current = periodRange("7d");
    // The 7 days immediately before the current window.
    const previous: Range = {
      from: current.prevFrom,
      to: current.prevTo,
      prevFrom: current.prevFrom,
      prevTo: current.prevTo,
      label: "Previous 7 days",
    };

    const currentOverview = computeOverview(data, current);
    const previousOverview = computeOverview(data, previous);

    if (!hasApiKey()) {
      return NextResponse.json({ insights: null, error: "ANTHROPIC_API_KEY not configured" });
    }

    const metrics = {
      today: todayLabel(),
      current: summarize(currentOverview),
      previous: summarize(previousOverview),
    };

    try {
      const anthropic = getAnthropic();
      const message = await anthropic.messages.create({
        model: MODEL,
        max_tokens: 1500,
        system: SYSTEM,
        messages: [{ role: "user", content: JSON.stringify(metrics) }],
      });
      const raw = message.content.map((b) => (b.type === "text" ? b.text : "")).join("");
      const insights = normalizeInsights(parseJsonObject(raw));
      return NextResponse.json({ insights });
    } catch (err) {
      console.error("[analytics/insights] AI failed:", err);
      return NextResponse.json({ insights: null, error: "AI insights unavailable." });
    }
  } catch (err) {
    console.error("[analytics/insights] failed:", err);
    return NextResponse.json({ insights: null, error: "Insights failed." });
  }
}
