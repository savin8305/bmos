import { NextRequest, NextResponse } from "next/server";
import { simulate } from "@/lib/continuity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/continuity/simulate { personId, days } — what-if absence report. */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const personId = String(body.personId ?? "");
  const days = [30, 60, 90].includes(Number(body.days)) ? Number(body.days) : 30;
  if (!personId) return NextResponse.json({ error: "personId is required." }, { status: 400 });

  try {
    const report = await simulate(personId, days);
    return NextResponse.json(report);
  } catch (err) {
    console.error("[continuity/simulate] failed:", err);
    const msg = err instanceof Error ? err.message : "Simulation failed.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
