import { NextRequest, NextResponse } from "next/server";
import { recordFeedback } from "@/lib/predictions-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/predictions/feedback { id, correct } — confirm a prediction's outcome. */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const id = String(body.id ?? "");
  if (!id || typeof body.correct !== "boolean") {
    return NextResponse.json({ error: "id and boolean `correct` are required." }, { status: 400 });
  }
  try {
    await recordFeedback(id, body.correct);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[predictions/feedback] failed:", err);
    const msg = err instanceof Error ? err.message : "Feedback failed.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
