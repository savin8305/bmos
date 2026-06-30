import { NextRequest, NextResponse } from "next/server";
import { listConstructionDashboard, createSiteUpdate } from "@/lib/industry-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/industry/construction — project progress + recent site updates. */
export async function GET() {
  try {
    const data = await listConstructionDashboard();
    return NextResponse.json(data);
  } catch (err) {
    console.error("[industry/construction] load failed:", err);
    return NextResponse.json({ error: "Could not load construction data." }, { status: 500 });
  }
}

/** POST /api/industry/construction — add a site update. */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  try {
    const update = await createSiteUpdate(body);
    return NextResponse.json({ update }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not create the site update.";
    console.error("[industry/construction] create failed:", err);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
