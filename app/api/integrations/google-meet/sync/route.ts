import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getIntegration, getMetadata, mergeMetadata } from "@/lib/integrations";
import { searchDriveFiles, downloadDriveTextFile } from "@/lib/google/drive";
import { processMeetingTranscript } from "@/lib/transcription/pipeline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** GET — Google Meet sync status. */
export async function GET() {
  const connected = Boolean(await getIntegration("gmail"));
  if (!connected) return NextResponse.json({ connected: false });
  const meta = await getMetadata("gmail");
  const meetings = await prisma.meeting.count({ where: { platform: "google_meet" } });
  return NextResponse.json({
    connected: true,
    meetings,
    lastSyncedAt: (meta as Record<string, unknown>).meetLastSyncedAt ?? null,
  });
}

/** POST — find Google Meet recordings/transcripts in Drive and extract commitments. */
export async function POST() {
  if (!(await getIntegration("gmail"))) {
    return NextResponse.json({ error: "Google is not connected." }, { status: 409 });
  }
  try {
    const [videos, transcripts] = await Promise.all([
      searchDriveFiles("mimeType='video/mp4' and name contains 'Meet' and trashed=false"),
      searchDriveFiles("mimeType='text/plain' and name contains 'Meet' and trashed=false"),
    ]);

    const baseName = (name: string) => name.replace(/\.(mp4|txt)$/i, "").trim();
    const txtByBase = new Map(transcripts.map((t) => [baseName(t.name), t]));

    let processed = 0;
    let commitments = 0;

    for (const v of videos) {
      const existing = await prisma.meeting.findFirst({ where: { platform: "google_meet", externalId: v.id } });
      if (existing) continue;

      const dateMatch = v.name.match(/(\d{4}-\d{2}-\d{2})/);
      const scheduledStart = dateMatch ? new Date(dateMatch[1]) : new Date(v.createdTime);
      const transcriptFile = txtByBase.get(baseName(v.name));

      let text = "";
      if (transcriptFile) {
        try {
          text = await downloadDriveTextFile(transcriptFile.id);
        } catch {
          /* leave empty */
        }
      }

      const meeting = await prisma.meeting.create({
        data: {
          platform: "google_meet",
          externalId: v.id,
          title: v.name.replace(/\.mp4$/i, ""),
          scheduledStart,
          recordingUrl: null,
          transcriptRaw: text || null,
          transcriptFormat: text ? "gmeet" : null,
          status: text ? "pending" : "no_recording",
        },
      });
      processed++;

      if (text) {
        try {
          const r = await processMeetingTranscript(meeting.id);
          commitments += r.saved;
        } catch {
          /* pipeline marks the meeting failed */
        }
      }
    }

    await mergeMetadata("gmail", { meetLastSyncedAt: new Date().toISOString() });
    return NextResponse.json({ recordings: videos.length, processed, commitments });
  } catch (err) {
    console.error("[google-meet/sync] failed:", err);
    const msg = err instanceof Error ? err.message : "Google Meet sync failed.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
