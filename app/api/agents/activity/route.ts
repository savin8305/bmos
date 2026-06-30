import { NextResponse } from "next/server";
import { listAgentActivity } from "@/lib/agents";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/agents/activity — recent agent actions (proposed/approved/executed/rejected). */
export async function GET() {
  try {
    const activity = await listAgentActivity(30);
    return NextResponse.json({ activity });
  } catch (err) {
    console.error("[agents] activity failed:", err);
    return NextResponse.json({ error: "Could not load agent activity." }, { status: 500 });
  }
}
