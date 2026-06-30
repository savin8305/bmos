import { NextResponse } from "next/server";
import { getStrategicAlignment } from "@/lib/alignment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/alignment/data — projects as strategic objectives with progress/health. */
export async function GET() {
  try {
    const data = await getStrategicAlignment();
    return NextResponse.json(data);
  } catch (err) {
    console.error("[alignment/data] failed:", err);
    return NextResponse.json({ error: "Failed to compute alignment." }, { status: 500 });
  }
}
