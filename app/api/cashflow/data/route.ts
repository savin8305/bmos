import { NextRequest, NextResponse } from "next/server";
import { getCashflowData } from "@/lib/cashflow";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/cashflow/data?currentCash=&monthlyBurn= — cash curve + runway. */
export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const currentCashRaw = sp.get("currentCash");
    const monthlyBurnRaw = sp.get("monthlyBurn");
    const currentCash = currentCashRaw != null ? Number(currentCashRaw) : undefined;
    const monthlyBurn = monthlyBurnRaw != null ? Number(monthlyBurnRaw) : undefined;

    const data = await getCashflowData({
      currentCash: Number.isFinite(currentCash) ? currentCash : undefined,
      monthlyBurn: Number.isFinite(monthlyBurn) ? monthlyBurn : undefined,
    });
    return NextResponse.json(data);
  } catch (err) {
    console.error("[cashflow/data] failed:", err);
    return NextResponse.json({ error: "Failed to compute cashflow." }, { status: 500 });
  }
}
