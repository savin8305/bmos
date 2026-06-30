import { NextRequest, NextResponse } from "next/server";
import { listDeliveryTrips, listVehicles, createVehicle, createDeliveryTrip } from "@/lib/industry-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/industry/logistics — trips + fleet. */
export async function GET() {
  try {
    const [trips, vehicles] = await Promise.all([listDeliveryTrips(), listVehicles()]);
    return NextResponse.json({ trips, vehicles });
  } catch (err) {
    console.error("[industry/logistics] list failed:", err);
    return NextResponse.json({ error: "Could not load logistics data." }, { status: 500 });
  }
}

/** POST /api/industry/logistics — add a vehicle or a trip. Body: { kind: "vehicle"|"trip", ... }. */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  try {
    if (body.kind === "vehicle") {
      const vehicle = await createVehicle(body);
      return NextResponse.json({ vehicle }, { status: 201 });
    }
    const trip = await createDeliveryTrip(body);
    return NextResponse.json({ trip }, { status: 201 });
  } catch (err) {
    console.error("[industry/logistics] create failed:", err);
    return NextResponse.json({ error: "Could not create the record." }, { status: 500 });
  }
}
