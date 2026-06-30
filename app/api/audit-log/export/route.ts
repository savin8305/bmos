import { NextRequest, NextResponse } from "next/server";
import { auditCsv } from "@/lib/audit-query";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/audit-log/export — download the (filtered) audit trail as CSV. */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const date = (v: string | null) => {
    if (!v) return null;
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  };
  try {
    const csv = await auditCsv({
      actorType: sp.get("actorType"),
      entityType: sp.get("entityType"),
      action: sp.get("action"),
      search: sp.get("search"),
      from: date(sp.get("from")),
      to: date(sp.get("to")),
    });
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="audit-log.csv"`,
      },
    });
  } catch (err) {
    console.error("[audit-log] export failed:", err);
    return NextResponse.json({ error: "Could not export the audit log." }, { status: 500 });
  }
}
