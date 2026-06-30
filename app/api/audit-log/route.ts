import { NextRequest, NextResponse } from "next/server";
import { listAuditLogs } from "@/lib/audit-query";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/audit-log — filterable, paginated audit trail. */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const num = (v: string | null, d: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : d;
  };
  const date = (v: string | null) => {
    if (!v) return null;
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  };

  try {
    const { entries, total } = await listAuditLogs({
      actorType: sp.get("actorType"),
      entityType: sp.get("entityType"),
      action: sp.get("action"),
      search: sp.get("search"),
      from: date(sp.get("from")),
      to: date(sp.get("to")),
      limit: num(sp.get("limit"), 100),
      offset: num(sp.get("offset"), 0),
    });
    return NextResponse.json({ entries, total });
  } catch (err) {
    console.error("[audit-log] list failed:", err);
    return NextResponse.json({ error: "Could not load the audit log." }, { status: 500 });
  }
}
