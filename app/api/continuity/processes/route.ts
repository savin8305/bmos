import { NextResponse } from "next/server";
import { detectProcesses } from "@/lib/process-dna";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/continuity/processes — heuristically detected recurring processes. */
export async function GET() {
  try {
    const processes = await detectProcesses();
    return NextResponse.json({ processes });
  } catch (err) {
    console.error("[continuity/processes] failed:", err);
    return NextResponse.json({ error: "Failed to detect processes." }, { status: 500 });
  }
}
