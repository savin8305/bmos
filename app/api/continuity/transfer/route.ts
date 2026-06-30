import { NextRequest, NextResponse } from "next/server";
import { generateTransferPlan } from "@/lib/continuity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/continuity/transfer { personId } — create handover commitments. */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const personId = String(body.personId ?? "");
  if (!personId) return NextResponse.json({ error: "personId is required." }, { status: 400 });
  try {
    const result = await generateTransferPlan(personId);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[continuity/transfer] failed:", err);
    const msg = err instanceof Error ? err.message : "Transfer plan failed.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
