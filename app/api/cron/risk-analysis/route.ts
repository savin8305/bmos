import { NextRequest, NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron";
import { prisma } from "@/lib/prisma";
import { isOverdue, startOfDayLike } from "@/lib/dates";
import { composeAtRiskClients, dispatch, hasResend, hasWhatsApp } from "@/lib/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Daily risk analysis (08:00). Refreshes client risk scores from current
 * commitments, then alerts the founder if any clients are at risk.
 * (Lightweight + deterministic — does not spend AI tokens.)
 */
async function run(req: NextRequest) {
  // Fail closed in production: if no CRON_SECRET is configured, reject before
  // doing any work (isCronAuthorized() returns true when the secret is unset).
  if (!process.env.CRON_SECRET) {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    console.warn("[cron/risk-analysis] CRON_SECRET is not set — allowing request (development only).");
  } else if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    // Recompute risk scores for known clients.
    const [clients, commitments] = await Promise.all([
      prisma.client.findMany(),
      prisma.commitment.findMany(),
    ]);
    const norm = (s: string) => s.trim().toLowerCase();
    for (const client of clients) {
      const theirs = commitments.filter((c) => c.client && norm(c.client) === norm(client.name));
      const open = theirs.filter((c) => c.status === "open" || c.status === "overdue");
      let risk = 0;
      for (const c of theirs) {
        if (isOverdue(c.deadline, c.status)) risk += 20;
        else if (
          (c.status === "open" || c.status === "overdue") &&
          c.deadline &&
          c.deadline.getTime() - Date.now() <= 3 * 86_400_000 &&
          c.deadline.getTime() >= startOfDayLike()
        )
          risk += 10;
      }
      if (open.length > 3) risk += 5;
      risk = Math.min(100, risk);
      await prisma.client.update({
        where: { id: client.id },
        data: { riskScore: risk, status: risk >= 60 ? "at-risk" : "active" },
      });
    }

    let sent: { email: boolean; whatsapp: boolean } | null = null;
    const { subject, text, count } = await composeAtRiskClients();
    if (count > 0 && (hasResend() || hasWhatsApp())) {
      sent = await dispatch(subject, text);
    }

    return NextResponse.json({ clientsScored: clients.length, atRisk: count, sent, ranAt: new Date().toISOString() });
  } catch (err) {
    console.error("[cron/risk-analysis] failed:", err);
    return NextResponse.json({ error: "Risk cron failed." }, { status: 502 });
  }
}

export async function GET(req: NextRequest) {
  return run(req);
}
export async function POST(req: NextRequest) {
  return run(req);
}
