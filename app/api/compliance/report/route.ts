import { NextRequest, NextResponse } from "next/server";
import { buildComplianceReport } from "@/lib/compliance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Parse from/to query params, defaulting to the last 30 days. */
function rangeFrom(sp: URLSearchParams): { from: Date; to: Date } {
  const to = sp.get("to") ? new Date(sp.get("to") as string) : new Date();
  const from = sp.get("from")
    ? new Date(sp.get("from") as string)
    : new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
  return {
    from: isNaN(from.getTime()) ? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) : from,
    to: isNaN(to.getTime()) ? new Date() : to,
  };
}

/** GET /api/compliance/report?from=&to= — compliance summary JSON. */
export async function GET(req: NextRequest) {
  const { from, to } = rangeFrom(req.nextUrl.searchParams);
  try {
    const report = await buildComplianceReport(from, to);
    return NextResponse.json(report);
  } catch (err) {
    console.error("[compliance/report] failed:", err);
    return NextResponse.json({ error: "Could not generate the compliance report." }, { status: 500 });
  }
}
