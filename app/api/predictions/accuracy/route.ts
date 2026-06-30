import { NextResponse } from "next/server";
import { getAccuracyAndHistory } from "@/lib/predictions-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/predictions/accuracy — accuracy by type + active/resolved history. */
export async function GET() {
  try {
    const data = await getAccuracyAndHistory();
    return NextResponse.json(data);
  } catch (err) {
    console.error("[predictions/accuracy] failed:", err);
    return NextResponse.json({ error: "Failed to load accuracy." }, { status: 500 });
  }
}
