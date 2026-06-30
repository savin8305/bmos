import { NextRequest, NextResponse } from "next/server";
import { listReviewItems, pendingReviewCount } from "@/lib/review";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/review — list AIOutput rows awaiting human review.
 * Query params: source, min, max (confidence), from, to (ISO dates).
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const num = (v: string | null) => {
    if (v == null || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const date = (v: string | null) => {
    if (!v) return null;
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  };

  try {
    const items = await listReviewItems({
      sourceType: sp.get("source"),
      minConfidence: num(sp.get("min")),
      maxConfidence: num(sp.get("max")),
      from: date(sp.get("from")),
      to: date(sp.get("to")),
    });
    const total = await pendingReviewCount();
    return NextResponse.json({ items, count: items.length, total });
  } catch (err) {
    console.error("[review] list failed:", err);
    return NextResponse.json({ error: "Could not load the review queue." }, { status: 500 });
  }
}
