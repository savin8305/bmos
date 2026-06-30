import { NextResponse } from "next/server";
import { getPredictionData } from "@/lib/predictions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/predictions/data — health, early warnings, churn, deadline risk, forecast. */
export async function GET() {
  try {
    const data = await getPredictionData();
    return NextResponse.json(data);
  } catch (err) {
    console.error("[predictions/data] failed:", err);
    return NextResponse.json({ error: "Failed to compute predictions." }, { status: 500 });
  }
}
