import { NextRequest, NextResponse } from "next/server";
import { bulkConfirm } from "@/lib/review";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/review/bulk — confirm every unverified item at/above a confidence
 * threshold. Body: { minConfidence?: number } (default 70).
 */
export async function POST(req: NextRequest) {
  let body: { minConfidence?: number };
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  let min = Number(body.minConfidence);
  if (!Number.isFinite(min)) min = 70;
  min = Math.max(0, Math.min(79, Math.round(min)));

  try {
    const result = await bulkConfirm(min);
    return NextResponse.json({ ...result, minConfidence: min });
  } catch (err) {
    console.error("[review] bulk confirm failed:", err);
    return NextResponse.json({ error: "Bulk confirm failed." }, { status: 500 });
  }
}
