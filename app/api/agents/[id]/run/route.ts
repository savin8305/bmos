import { NextResponse } from "next/server";
import { getAgent, runAgent } from "@/lib/agents";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** POST /api/agents/:id/run — run the agent now (forces, even if disabled). */
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  if (!getAgent(params.id)) {
    return NextResponse.json({ error: "Unknown agent." }, { status: 404 });
  }
  try {
    const result = await runAgent(params.id, { force: true });
    return NextResponse.json(result);
  } catch (err) {
    console.error("[agents] run failed:", err);
    return NextResponse.json({ error: "Agent run failed." }, { status: 500 });
  }
}
