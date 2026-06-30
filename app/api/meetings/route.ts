import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { processMeetingTranscript } from "@/lib/transcription/pipeline";
import { detectFormat } from "@/lib/transcription/cleaner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const PLATFORMS = ["zoom", "google_meet", "teams", "upload", "manual"];

/** GET /api/meetings — list meetings, newest first. */
export async function GET() {
  try {
    const meetings = await prisma.meeting.findMany({
      orderBy: [{ scheduledStart: "desc" }, { createdAt: "desc" }],
      take: 100,
      select: {
        id: true,
        title: true,
        platform: true,
        status: true,
        commitmentCount: true,
        duration: true,
        scheduledStart: true,
        createdAt: true,
        processingError: true,
      },
    });
    const [count, processed] = await Promise.all([
      prisma.meeting.count(),
      prisma.meeting.aggregate({ _sum: { commitmentCount: true } }),
    ]);
    return NextResponse.json({
      meetings,
      total: count,
      totalCommitments: processed._sum.commitmentCount ?? 0,
    });
  } catch (err) {
    console.error("[meetings] list failed:", err);
    return NextResponse.json({ error: "Could not load meetings." }, { status: 500 });
  }
}

/** POST /api/meetings — create a meeting from a transcript and process it. */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const transcript = String(body.transcript ?? "").trim();
  if (!transcript) {
    return NextResponse.json({ error: "A transcript is required." }, { status: 400 });
  }
  const platform = PLATFORMS.includes(String(body.platform)) ? String(body.platform) : "upload";
  const title = body.title ? String(body.title).trim() : "Untitled meeting";
  const transcriptFormat = body.transcriptFormat ? String(body.transcriptFormat) : detectFormat(transcript);

  let participants: unknown = undefined;
  if (Array.isArray(body.participants)) {
    participants = body.participants;
  } else if (typeof body.participants === "string" && body.participants.trim()) {
    participants = body.participants
      .split(",")
      .map((n) => n.trim())
      .filter(Boolean)
      .map((name) => ({ name }));
  }

  try {
    const meeting = await prisma.meeting.create({
      data: {
        platform,
        title,
        transcriptRaw: transcript,
        transcriptFormat,
        status: "pending",
        scheduledStart: body.scheduledStart ? new Date(String(body.scheduledStart)) : null,
        ...(participants ? { participants: participants as never } : {}),
      },
    });

    try {
      const result = await processMeetingTranscript(meeting.id);
      const fresh = await prisma.meeting.findUnique({ where: { id: meeting.id } });
      return NextResponse.json({ meeting: fresh, ...result }, { status: 201 });
    } catch (procErr) {
      // Meeting is saved; processing failed (e.g. no AI key). Surface gracefully.
      const fresh = await prisma.meeting.findUnique({ where: { id: meeting.id } });
      return NextResponse.json(
        { meeting: fresh, saved: 0, error: procErr instanceof Error ? procErr.message : "Processing failed." },
        { status: 200 },
      );
    }
  } catch (err) {
    console.error("[meetings] create failed:", err);
    return NextResponse.json({ error: "Could not create meeting." }, { status: 500 });
  }
}
