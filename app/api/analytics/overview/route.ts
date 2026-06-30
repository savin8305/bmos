import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { periodRange, computeOverview, type Period } from "@/lib/analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/analytics/overview — full analytics overview for a period. */
export async function GET(req: NextRequest) {
  try {
    const params = req.nextUrl.searchParams;
    const period = (params.get("period") || "30d") as Period;
    const from = params.get("from");
    const to = params.get("to");

    const [commitments, invoices, clients, projects, payments] = await Promise.all([
      prisma.commitment.findMany(),
      prisma.invoice.findMany(),
      prisma.client.findMany(),
      prisma.project.findMany(),
      prisma.paymentHistory.findMany(),
    ]);

    const range = periodRange(period, from || undefined, to || undefined);
    const overview = computeOverview({ commitments, invoices, clients, projects, payments }, range);

    return NextResponse.json(overview);
  } catch (err) {
    console.error("[analytics/overview] failed:", err);
    return NextResponse.json({ error: "Could not load analytics overview." }, { status: 500 });
  }
}
