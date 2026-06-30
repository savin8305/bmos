import { NextResponse } from "next/server";
import { listAgentViews } from "@/lib/agents";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/agents — all agents with config + 30-day stats. */
export async function GET() {
  try {
    const agents = await listAgentViews();
    return NextResponse.json({ agents });
  } catch (err) {
    console.error("[agents] list failed:", err);
    return NextResponse.json({ error: "Could not load agents." }, { status: 500 });
  }
}
