import { NextResponse } from "next/server";
import { generateMeetingSummary } from "@/lib/meetings";
import { prisma } from "@/lib/prisma";
import { ownsRecord } from "@/lib/tenant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/meetings/[id]/summarize — (re)generate AI summary/decisions/topics. */
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  try {
    // Tenant ownership guard (the by-id findUnique/update in generateMeetingSummary is not auto-scoped).
    const meeting = await prisma.meeting.findUnique({ where: { id: params.id } });
    if (!meeting || !ownsRecord(meeting)) {
      return NextResponse.json({ error: "Meeting not found." }, { status: 404 });
    }

    const result = await generateMeetingSummary(params.id);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[meetings/:id/summarize] failed:", err);
    const message = err instanceof Error ? err.message : "Failed to summarize meeting.";
    const status = message === "Meeting not found." ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
