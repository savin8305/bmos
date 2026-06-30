import { NextResponse } from "next/server";
import { getRelationshipData } from "@/lib/relationships";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/relationships/data — relationship temperature per client account. */
export async function GET() {
  try {
    const data = await getRelationshipData();
    return NextResponse.json(data);
  } catch (err) {
    console.error("[relationships/data] failed:", err);
    return NextResponse.json({ error: "Failed to compute relationship data." }, { status: 500 });
  }
}
