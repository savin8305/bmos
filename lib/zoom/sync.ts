import { prisma } from "@/lib/prisma";
import { getMetadata, mergeMetadata } from "@/lib/integrations";
import { listZoomRecordings, pickRecordingFile, downloadZoomFile, type ZoomMeetingRecording } from "./client";
import { processMeetingTranscript } from "@/lib/transcription/pipeline";
import { detectFormat } from "@/lib/transcription/cleaner";

/** Create a Meeting from one Zoom recording object and extract commitments. */
export async function processZoomMeetingObject(
  m: ZoomMeetingRecording,
): Promise<{ created: boolean; commitments: number }> {
  const externalId = m.uuid || String(m.id);
  const existing = await prisma.meeting.findFirst({ where: { platform: "zoom", externalId } });
  if (existing) return { created: false, commitments: 0 };

  const base = {
    platform: "zoom",
    externalId,
    title: m.topic ?? "Zoom meeting",
    organizer: m.host_email ?? null,
    scheduledStart: m.start_time ? new Date(m.start_time) : null,
    duration: m.duration ? m.duration * 60 : null,
  };

  const { transcript } = pickRecordingFile(m.recording_files);
  if (!transcript?.download_url) {
    await prisma.meeting.create({ data: { ...base, status: "no_recording" } });
    return { created: true, commitments: 0 };
  }

  let text = "";
  try {
    text = await downloadZoomFile(transcript.download_url);
  } catch {
    /* leave empty → no_recording */
  }

  const meeting = await prisma.meeting.create({
    data: {
      ...base,
      transcriptRaw: text || null,
      transcriptFormat: text ? detectFormat(text) : null,
      status: text ? "pending" : "no_recording",
    },
  });
  if (!text) return { created: true, commitments: 0 };

  try {
    const r = await processMeetingTranscript(meeting.id);
    return { created: true, commitments: r.saved };
  } catch {
    return { created: true, commitments: 0 };
  }
}

/** Pull cloud recordings since last sync (default: last 30 days) and process them. */
export async function syncZoomRecordings(): Promise<{ meetings: number; processed: number; commitments: number }> {
  const meta = await getMetadata("zoom");
  const to = new Date();
  const from = meta.lastSyncedAt ? new Date(meta.lastSyncedAt) : new Date(Date.now() - 30 * 86_400_000);
  const day = (d: Date) => d.toISOString().slice(0, 10);

  const data = await listZoomRecordings(day(from), day(to));
  let processed = 0;
  let commitments = 0;
  for (const m of data.meetings ?? []) {
    const r = await processZoomMeetingObject(m);
    if (r.created) processed++;
    commitments += r.commitments;
  }

  await mergeMetadata("zoom", {
    lastSyncedAt: to.toISOString(),
    itemsProcessed: (meta.itemsProcessed ?? 0) + processed,
    commitmentsFound: (meta.commitmentsFound ?? 0) + commitments,
  });

  return { meetings: data.meetings?.length ?? 0, processed, commitments };
}
