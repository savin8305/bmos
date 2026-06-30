import { NextResponse } from "next/server";
import { getContinuityData } from "@/lib/continuity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/continuity/data — org continuity score + per-person risk cards. */
export async function GET() {
  try {
    const data = await getContinuityData();
    return NextResponse.json(data);
  } catch (err) {
    console.error("[continuity/data] failed:", err);
    return NextResponse.json({ error: "Failed to compute continuity data." }, { status: 500 });
  }
}
