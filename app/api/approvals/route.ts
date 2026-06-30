import { NextRequest, NextResponse } from "next/server";
import { listApprovals } from "@/lib/approval-engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/approvals — list requests. Query: status (default pending), actionType, requestedBy. */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  try {
    const items = await listApprovals({
      status: sp.get("status") ?? "pending",
      actionType: sp.get("actionType"),
      requestedBy: sp.get("requestedBy"),
    });
    return NextResponse.json({ items, count: items.length });
  } catch (err) {
    console.error("[approvals] list failed:", err);
    return NextResponse.json({ error: "Could not load approvals." }, { status: 500 });
  }
}
