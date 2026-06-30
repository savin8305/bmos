import { NextResponse } from "next/server";
import { getSentimentData } from "@/lib/sentiment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/sentiment/data — tone analysis across recent communications. */
export async function GET() {
  try {
    const data = await getSentimentData();
    return NextResponse.json(data);
  } catch (err) {
    console.error("[sentiment/data] failed:", err);
    return NextResponse.json({ error: "Failed to compute sentiment." }, { status: 500 });
  }
}
