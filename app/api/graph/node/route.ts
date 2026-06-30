import { NextResponse } from "next/server";
import { getNodeBrief, type NodeRef, type NodeType } from "@/lib/node-intelligence";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TYPES: NodeType[] = ["person", "client", "project"];

/** POST /api/graph/node — { type, entityId, label } → sources, summary, suggestions, recs. */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as Partial<NodeRef>;
    if (!body.type || !TYPES.includes(body.type) || !body.entityId) {
      return NextResponse.json({ error: "type and entityId are required." }, { status: 400 });
    }
    const brief = await getNodeBrief({
      type: body.type,
      entityId: body.entityId,
      label: body.label || "this node",
    });
    return NextResponse.json(brief);
  } catch (err) {
    console.error("[graph/node] failed:", err);
    return NextResponse.json({ error: "Failed to build node brief." }, { status: 500 });
  }
}
