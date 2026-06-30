import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { startOfDay } from "date-fns";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Marks open commitments whose deadline is in the past (before today) as
 * "overdue". Designed to be called once a day by a scheduler (Vercel Cron,
 * GitHub Actions, etc.). See README "Overdue auto-detection".
 *
 * If CRON_SECRET is set, callers must provide it via either:
 *   - Authorization: Bearer <secret>
 *   - ?secret=<secret>
 */
async function run(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    const fromHeader = auth?.startsWith("Bearer ") ? auth.slice(7) : null;
    const fromQuery = req.nextUrl.searchParams.get("secret");
    if (fromHeader !== secret && fromQuery !== secret) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production") {
    // Fail closed: never run unauthenticated in production.
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  } else {
    console.warn(
      "[cron/update-overdue] CRON_SECRET is not set; allowing unauthenticated request (development only).",
    );
  }

  try {
    const cutoff = startOfDay(new Date());
    const result = await prisma.commitment.updateMany({
      where: { status: "open", deadline: { lt: cutoff } },
      data: { status: "overdue" },
    });
    return NextResponse.json({ updated: result.count, ranAt: new Date().toISOString() });
  } catch (err) {
    console.error("[cron/update-overdue] failed:", err);
    return NextResponse.json({ error: "Update failed." }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  return run(req);
}

export async function POST(req: NextRequest) {
  return run(req);
}
