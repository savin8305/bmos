import { NextRequest, NextResponse } from "next/server";
import { getPulse } from "@/lib/pulse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/pulse/data?days= — period-over-period change intelligence. */
export async function GET(req: NextRequest) {
  try {
    const daysRaw = req.nextUrl.searchParams.get("days");
    const days = daysRaw != null ? Number(daysRaw) : undefined;
    const data = await getPulse({ days: Number.isFinite(days) ? days : undefined });
    return NextResponse.json(data);
  } catch (err) {
    console.error("[pulse/data] failed:", err);
    return NextResponse.json({ error: "Failed to compute pulse." }, { status: 500 });
  }
}
