import { NextRequest, NextResponse } from "next/server";
import { getAgent, setAgentConfig } from "@/lib/agents";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** PATCH /api/agents/:id — toggle enabled and/or update trigger config. */
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  if (!getAgent(params.id)) {
    return NextResponse.json({ error: "Unknown agent." }, { status: 404 });
  }
  let body: { enabled?: boolean; config?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  try {
    const result = await setAgentConfig(params.id, {
      enabled: typeof body.enabled === "boolean" ? body.enabled : undefined,
      config: body.config && typeof body.config === "object" ? body.config : undefined,
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error("[agents] update failed:", err);
    return NextResponse.json({ error: "Could not update the agent." }, { status: 500 });
  }
}
