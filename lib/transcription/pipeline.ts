import { prisma } from "@/lib/prisma";
import { extractCommitments, saveExtractedCommitments } from "@/lib/extract";
import { hasApiKey } from "@/lib/anthropic";
import { cleanByFormat, detectFormat, extractSpeakers } from "./cleaner";
import { meetingSystem } from "./extractor";
import type { ExtractedCommitment } from "@/lib/types";

/** Char-based chunking with overlap for very long transcripts. */
function chunk(text: string, size = 12000, overlap = 600): string[] {
  if (text.length <= size) return [text];
  const out: string[] = [];
  let i = 0;
  while (i < text.length) {
    out.push(text.slice(i, i + size));
    i += size - overlap;
  }
  return out;
}

/**
 * Clean → chunk → extract → dedupe → save (linked to the meeting) → mark
 * processed. Returns how many commitments were saved.
 */
export async function processMeetingTranscript(meetingId: string): Promise<{ saved: number; skipped: number }> {
  const meeting = await prisma.meeting.findUnique({ where: { id: meetingId } });
  if (!meeting) throw new Error("Meeting not found.");

  if (!meeting.transcriptRaw || !meeting.transcriptRaw.trim()) {
    await prisma.meeting.update({ where: { id: meetingId }, data: { status: "no_recording" } });
    return { saved: 0, skipped: 0 };
  }
  if (!hasApiKey()) {
    await prisma.meeting.update({
      where: { id: meetingId },
      data: { status: "failed", processingError: "No AI provider configured — set a provider key to extract." },
    });
    throw new Error("No AI provider configured.");
  }

  await prisma.meeting.update({ where: { id: meetingId }, data: { status: "extracting", processingError: null } });

  try {
    const format = (meeting.transcriptFormat as never) || detectFormat(meeting.transcriptRaw);
    const cleaned = cleanByFormat(meeting.transcriptRaw, format);
    const speakers = extractSpeakers(cleaned);
    const participants = Array.isArray(meeting.participants)
      ? (meeting.participants as { name?: string }[]).map((p) => p?.name).filter((n): n is string => !!n)
      : [];
    const system = meetingSystem({
      platform: meeting.platform,
      date: (meeting.scheduledStart ?? meeting.createdAt).toISOString().slice(0, 10),
      participants,
      speakers,
      duration: meeting.duration ? Math.round(meeting.duration / 60) : null,
    });

    const all: ExtractedCommitment[] = [];
    for (const part of chunk(cleaned)) {
      const items = await extractCommitments({ system, text: part });
      all.push(...items);
    }

    // Deduplicate across chunks (same owner + task).
    const seen = new Set<string>();
    const deduped = all.filter((it) => {
      const k = `${(it.owner || "").toLowerCase()}|${(it.task || "").toLowerCase()}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

    const res = await saveExtractedCommitments(deduped, {
      sourceType: "meeting",
      sourceTextFallback: meeting.title ?? "Meeting",
      sourceRef: meetingId,
    });
    if (res.commitments.length) {
      await prisma.commitment.updateMany({
        where: { id: { in: res.commitments.map((c) => c.id) } },
        data: { meetingId },
      });
    }

    await prisma.meeting.update({
      where: { id: meetingId },
      data: {
        status: "processed",
        commitmentCount: res.saved,
        keyTopics: speakers.length ? (speakers as never) : undefined,
        processedAt: new Date(),
      },
    });
    return { saved: res.saved, skipped: res.skipped };
  } catch (err) {
    await prisma.meeting.update({
      where: { id: meetingId },
      data: { status: "failed", processingError: err instanceof Error ? err.message : "Processing failed." },
    });
    throw err;
  }
}
