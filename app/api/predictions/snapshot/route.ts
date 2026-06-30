import { NextResponse } from "next/server";
import { snapshotPredictions } from "@/lib/predictions-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/predictions/snapshot — persist current predictions + auto-resolve. */
export async function POST() {
  try {
    const result = await snapshotPredictions();
    return NextResponse.json(result);
  } catch (err) {
    console.error("[predictions/snapshot] failed:", err);
    return NextResponse.json({ error: "Snapshot failed." }, { status: 500 });
  }
}
