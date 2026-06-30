import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAnthropic, MODEL, hasApiKey } from "@/lib/anthropic";
import { parseJsonArray } from "@/lib/extract";
import { todayLabel, isOverdue } from "@/lib/dates";
import type { Risk, RiskSeverity, RiskCategory } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SEVERITIES: RiskSeverity[] = ["critical", "high", "medium", "low"];
const SEVERITY_RANK: Record<RiskSeverity, number> = { critical: 0, high: 1, medium: 2, low: 3 };
const CATEGORIES: RiskCategory[] = [
  "client_risk",
  "employee_overload",
  "project_delay",
  "commitment_gap",
  "dependency",
];

function normalizeRisk(raw: unknown): Risk | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const title = typeof r.title === "string" ? r.title.trim() : "";
  if (!title) return null;
  const severity = String(r.severity ?? "").toLowerCase() as RiskSeverity;
  const category = String(r.category ?? "").toLowerCase() as RiskCategory;
  return {
    severity: SEVERITIES.includes(severity) ? severity : "medium",
    category: CATEGORIES.includes(category) ? category : "commitment_gap",
    title,
    description: typeof r.description === "string" ? r.description : "",
    affectedEntities: Array.isArray(r.affectedEntities)
      ? r.affectedEntities.map(String).slice(0, 8)
      : [],
    suggestedAction: typeof r.suggestedAction === "string" ? r.suggestedAction : "",
  };
}

/** GET /api/intelligence/risks — Claude analyzes the graph and returns top risks. */
export async function GET() {
  if (!hasApiKey()) {
    return NextResponse.json(
      { error: "ANTHROPIC_API_KEY is not configured. Add it to .env.local.", risks: [] },
      { status: 503 },
    );
  }

  try {
    const [commitments, clients, projects, persons] = await Promise.all([
      prisma.commitment.findMany({ orderBy: { deadline: "asc" } }),
      prisma.client.findMany(),
      prisma.project.findMany(),
      prisma.person.findMany(),
    ]);

    if (commitments.length === 0) {
      return NextResponse.json({ risks: [] });
    }

    // Compact, analysis-ready snapshot.
    const snapshot = {
      today: todayLabel(),
      commitments: commitments.map((c) => ({
        owner: c.owner,
        task: c.task,
        client: c.client,
        project: c.project,
        deadline: c.deadline,
        status: isOverdue(c.deadline, c.status) ? "overdue" : c.status,
        priority: c.priority,
      })),
      clients: clients.map((c) => ({ name: c.name, riskScore: c.riskScore, status: c.status })),
      projects: projects.map((p) => ({ name: p.name, status: p.status })),
      people: persons.map((p) => ({ name: p.name, role: p.role })),
    };

    const system = `You are a business risk analyst. Analyze this business data and identify the top risks the founder should know about today.

Focus on:
- Clients at risk of churn (multiple overdue commitments, high risk score)
- Employees who are overloaded (too many open commitments)
- Projects likely to miss deadlines
- Commitment gaps (made but no progress / repeatedly slipping)
- Dependency risks (something blocked by another commitment)

Current date: ${todayLabel()}.

Return ONLY a JSON array of risks (most severe first), each:
{
  "severity": "critical | high | medium | low",
  "category": "client_risk | employee_overload | project_delay | commitment_gap | dependency",
  "title": "short title",
  "description": "1-2 sentence explanation",
  "affectedEntities": ["Client X", "John", "Project Alpha"],
  "suggestedAction": "what the founder should do"
}
If there are no notable risks, return []. No text before or after the array.`;

    const anthropic = getAnthropic();
    const message = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 2048,
      system,
      messages: [{ role: "user", content: JSON.stringify(snapshot) }],
    });
    const raw = message.content.map((b) => (b.type === "text" ? b.text : "")).join("");

    let risks: Risk[] = [];
    try {
      risks = parseJsonArray(raw)
        .map(normalizeRisk)
        .filter((r): r is Risk => r !== null)
        .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
    } catch (err) {
      console.error("[intelligence/risks] parse failed:", err);
      return NextResponse.json({ error: "Could not parse risk analysis.", risks: [] }, { status: 422 });
    }

    return NextResponse.json({ risks });
  } catch (err) {
    console.error("[intelligence/risks] failed:", err);
    return NextResponse.json({ error: "Risk analysis failed.", risks: [] }, { status: 502 });
  }
}
