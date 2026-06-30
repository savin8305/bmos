import { NextRequest, NextResponse } from "next/server";
import { getWorkloadData } from "@/lib/workload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/workload/data?capacity= — per-owner load, burnout, balance, rebalancing. */
export async function GET(req: NextRequest) {
  try {
    const capacityRaw = req.nextUrl.searchParams.get("capacity");
    const capacity = capacityRaw != null ? Number(capacityRaw) : undefined;
    const data = await getWorkloadData({
      capacity: Number.isFinite(capacity) ? capacity : undefined,
    });
    return NextResponse.json(data);
  } catch (err) {
    console.error("[workload/data] failed:", err);
    return NextResponse.json({ error: "Failed to compute workload." }, { status: 500 });
  }
}
