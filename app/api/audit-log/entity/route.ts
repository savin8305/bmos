import { NextRequest, NextResponse } from "next/server";
import { entityHistory } from "@/lib/audit-query";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/audit-log/entity?type=Commitment&id=... — full history for one entity. */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const type = sp.get("type");
  const id = sp.get("id");
  if (!type || !id) {
    return NextResponse.json({ error: "type and id are required." }, { status: 400 });
  }
  try {
    const entries = await entityHistory(type, id);
    return NextResponse.json({ entries });
  } catch (err) {
    console.error("[audit-log] entity history failed:", err);
    return NextResponse.json({ error: "Could not load entity history." }, { status: 500 });
  }
}
