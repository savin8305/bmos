import { NextResponse } from "next/server";
import { getMeetingDetail } from "@/lib/meetings";
import { prisma } from "@/lib/prisma";
import { ownsRecord } from "@/lib/tenant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/meetings/[id] — full meeting detail incl. extracted commitments. */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    // Tenant ownership guard (findUnique by id is not auto-scoped).
    const existing = await prisma.meeting.findUnique({ where: { id: params.id } });
    if (!existing || !ownsRecord(existing)) {
      return NextResponse.json({ error: "Meeting not found." }, { status: 404 });
    }

    const meeting = await getMeetingDetail(params.id);
    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found." }, { status: 404 });
    }
    return NextResponse.json({ meeting });
  } catch (err) {
    console.error("[meetings/:id] failed:", err);
    return NextResponse.json({ error: "Failed to load meeting." }, { status: 500 });
  }
}
