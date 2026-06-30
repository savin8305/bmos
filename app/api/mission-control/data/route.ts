import { NextResponse } from "next/server";
import { getMissionControl } from "@/lib/mission-control";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/mission-control/data — fused OS health, modules, coverage, insights. */
export async function GET() {
  try {
    const data = await getMissionControl();
    return NextResponse.json(data);
  } catch (err) {
    console.error("[mission-control/data] failed:", err);
    return NextResponse.json({ error: "Failed to compute mission control." }, { status: 500 });
  }
}
