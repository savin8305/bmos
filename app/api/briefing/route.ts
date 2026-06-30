import { NextResponse } from "next/server";
import { generateBriefing } from "@/lib/briefing";
import { todayLabel } from "@/lib/dates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/briefing — the founder's morning briefing. Returns { briefing, date }. */
export async function GET() {
  try {
    const { date, briefing } = await generateBriefing();
    return NextResponse.json({ date, briefing });
  } catch (err) {
    console.error("[briefing] failed:", err);
    return NextResponse.json(
      { error: "Could not generate the briefing.", date: todayLabel() },
      { status: 502 },
    );
  }
}
