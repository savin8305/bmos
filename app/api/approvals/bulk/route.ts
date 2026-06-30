import { NextRequest, NextResponse } from "next/server";
import { bulkApprove, APPROVAL_ACTOR } from "@/lib/approval-engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/approvals/bulk — approve all pending requests matching a filter.
 *  Body: { requestedBy?: string, actionType?: string } */
export async function POST(req: NextRequest) {
  let body: { requestedBy?: string; actionType?: string };
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  try {
    const result = await bulkApprove(
      { requestedBy: body.requestedBy, actionType: body.actionType },
      APPROVAL_ACTOR,
    );
    return NextResponse.json(result);
  } catch (err) {
    console.error("[approvals] bulk approve failed:", err);
    return NextResponse.json({ error: "Bulk approve failed." }, { status: 500 });
  }
}
