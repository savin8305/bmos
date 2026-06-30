import { NextRequest, NextResponse } from "next/server";
import { startOfDay } from "date-fns";
import { isCronAuthorized } from "@/lib/cron";
import { prisma } from "@/lib/prisma";
import { runWithBusiness } from "@/lib/tenant";
import { computeSnapshot } from "@/lib/analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Daily analytics snapshot. Captures the current state of commitments,
 * invoices, clients and projects into AnalyticsSnapshot — one row per day PER
 * tenant, so each business charts only its own historical trends. Configured in
 * vercel.json. Runs every business inside runWithBusiness so all reads/writes
 * are scoped and stamped to that tenant.
 */
async function run(req: NextRequest) {
  const hasSecret = !!process.env.CRON_SECRET;
  if (!hasSecret) {
    if (process.env.NODE_ENV === "production") {
      // Fail closed: never allow unauthenticated cron runs in production.
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    console.warn(
      "[cron/analytics-snapshot] CRON_SECRET is not set; allowing unauthenticated request (development only).",
    );
  }

  if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const date = startOfDay(new Date());
    // Business is the tenant table itself (not scoped) → returns every tenant.
    const businesses = await prisma.business.findMany({ select: { id: true } });
    let snapshotted = 0;

    for (const b of businesses) {
      await runWithBusiness(b.id, async () => {
        // Inside this scope every read auto-filters to b.id and every write is stamped.
        const [commitments, invoices, clients, projects, payments] = await Promise.all([
          prisma.commitment.findMany(),
          prisma.invoice.findMany(),
          prisma.client.findMany(),
          prisma.project.findMany(),
          prisma.paymentHistory.findMany(),
        ]);

        const snap = computeSnapshot({ commitments, invoices, clients, projects, payments });
        const existing = await prisma.analyticsSnapshot.findFirst({ where: { date } });
        if (existing) {
          await prisma.analyticsSnapshot.update({ where: { id: existing.id }, data: snap });
        } else {
          await prisma.analyticsSnapshot.create({ data: { date, ...snap } });
        }
      });
      snapshotted++;
    }

    return NextResponse.json({ snapshotted, ranAt: new Date().toISOString() });
  } catch (err) {
    console.error("[cron/analytics-snapshot] failed:", err);
    return NextResponse.json({ error: "Snapshot cron failed." }, { status: 502 });
  }
}

export async function GET(req: NextRequest) {
  return run(req);
}
export async function POST(req: NextRequest) {
  return run(req);
}
