import { NextRequest, NextResponse } from "next/server";
import { listMaterialOrders, createMaterialOrder } from "@/lib/industry-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/industry/manufacturing — material orders + a delayed count. */
export async function GET() {
  try {
    const orders = await listMaterialOrders();
    const delayed = orders.filter((o) => o.effectiveStatus === "delayed").length;
    return NextResponse.json({ orders, summary: { total: orders.length, delayed } });
  } catch (err) {
    console.error("[industry/manufacturing] list failed:", err);
    return NextResponse.json({ error: "Could not load material orders." }, { status: 500 });
  }
}

/** POST /api/industry/manufacturing — add a material order. */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  try {
    const order = await createMaterialOrder(body);
    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    console.error("[industry/manufacturing] create failed:", err);
    return NextResponse.json({ error: "Could not create the material order." }, { status: 500 });
  }
}
