import { NextResponse } from "next/server";
import { getSalesData } from "@/lib/sales";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/sales/data — sales intelligence dashboard stats, calls, deals, reps. */
export async function GET() {
  try {
    const data = await getSalesData();
    return NextResponse.json(data);
  } catch (err) {
    console.error("[sales/data] failed:", err);
    return NextResponse.json({ error: "Failed to compute sales data." }, { status: 500 });
  }
}
