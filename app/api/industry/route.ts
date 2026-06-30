import { NextRequest, NextResponse } from "next/server";
import { getIndustryModule, setIndustryModule, INDUSTRY_MODULES } from "@/lib/industry";
import type { IndustryModule } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/industry — the selected module (null = generic). */
export async function GET() {
  try {
    const module = await getIndustryModule();
    return NextResponse.json({ module, available: INDUSTRY_MODULES });
  } catch (err) {
    console.error("[industry] get failed:", err);
    return NextResponse.json({ error: "Could not load the industry module." }, { status: 500 });
  }
}

/** PUT /api/industry — set or clear the module. Body: { module: ... | null }. */
export async function PUT(req: NextRequest) {
  let body: { module?: string | null };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const raw = body.module;
  if (raw != null && !INDUSTRY_MODULES.includes(raw as IndustryModule)) {
    return NextResponse.json({ error: `Invalid module. Use one of: ${INDUSTRY_MODULES.join(", ")}, or null.` }, { status: 400 });
  }
  try {
    const module = await setIndustryModule((raw as IndustryModule) ?? null);
    return NextResponse.json({ module });
  } catch (err) {
    console.error("[industry] set failed:", err);
    return NextResponse.json({ error: "Could not set the industry module." }, { status: 500 });
  }
}
