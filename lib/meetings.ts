import { prisma } from "./prisma";
import { getAnthropic, MODEL, hasApiKey } from "./anthropic";
import { cleanByFormat, detectFormat, type TranscriptFormat } from "./transcription/cleaner";

/**
 * Phase 9 (completion) — Meeting Intelligence Hub.
 *
 * The transcript→commitment pipeline (Prompt 0) already extracts and saves
 * commitments per meeting. This module adds the deferred "meeting intelligence"
 * layer on top of the EXISTING Meeting columns (summary / keyDecisions /
 * keyTopics — present in the schema but never populated): a per-meeting detail
 * view and an AI summary/decisions/topics generator. No new tables.
 *
 * Single-tenant, graceful without an LLM key (falls back to a deterministic
 * summary derived from the extracted commitments).
 */

export interface MeetingCommitmentLite {
  id: string;
  owner: string;
  task: string;
  client: string | null;
  deadline: string | null;
  status: string;
  priority: string;
  confidenceScore: number | null;
}

export interface MeetingDetail {
  id: string;
  platform: string;
  title: string | null;
  organizer: string | null;
  status: string;
  processingError: string | null;
  scheduledStart: string | null;
  actualStart: string | null;
  duration: number | null;
  recordingUrl: string | null;
  transcriptFormat: string | null;
  hasTranscript: boolean;
  transcriptPreview: string | null;
  summary: string | null;
  keyDecisions: string[];
  keyTopics: string[];
  commitmentCount: number;
  commitments: MeetingCommitmentLite[];
  createdAt: string;
  processedAt: string | null;
}

function asStringArray(v: unknown): string[] {
  if (Array.isArray(v)) return v.filter((x): x is string => typeof x === "string");
  return [];
}

/** Clean a meeting transcript, detecting the format if it wasn't stored. */
function cleanTranscript(raw: string | null, storedFormat: string | null): string {
  if (!raw) return "";
  const fmt = (storedFormat as TranscriptFormat | null) ?? detectFormat(raw);
  return cleanByFormat(raw, fmt);
}

export async function getMeetingDetail(id: string): Promise<MeetingDetail | null> {
  const m = await prisma.meeting.findUnique({
    where: { id },
    include: { commitments: { orderBy: { createdAt: "asc" } } },
  });
  if (!m) return null;

  const cleaned = cleanTranscript(m.transcriptRaw, m.transcriptFormat);

  return {
    id: m.id,
    platform: m.platform,
    title: m.title,
    organizer: m.organizer,
    status: m.status,
    processingError: m.processingError,
    scheduledStart: m.scheduledStart?.toISOString() ?? null,
    actualStart: m.actualStart?.toISOString() ?? null,
    duration: m.duration,
    recordingUrl: m.recordingUrl,
    transcriptFormat: m.transcriptFormat,
    hasTranscript: !!m.transcriptRaw,
    transcriptPreview: cleaned ? cleaned.slice(0, 1600) : null,
    summary: m.summary,
    keyDecisions: asStringArray(m.keyDecisions),
    keyTopics: asStringArray(m.keyTopics),
    commitmentCount: m.commitmentCount,
    commitments: m.commitments.map((c) => ({
      id: c.id,
      owner: c.owner,
      task: c.task,
      client: c.client,
      deadline: c.deadline?.toISOString() ?? null,
      status: c.status,
      priority: c.priority,
      confidenceScore: c.confidenceScore,
    })),
    createdAt: m.createdAt.toISOString(),
    processedAt: m.processedAt?.toISOString() ?? null,
  };
}

interface SummaryShape {
  summary: string;
  keyDecisions: string[];
  keyTopics: string[];
}

/** Deterministic fallback when no LLM is configured. */
function fallbackSummary(
  title: string | null,
  commitments: { owner: string; task: string }[],
): SummaryShape {
  const owners = Array.from(new Set(commitments.map((c) => c.owner))).slice(0, 6);
  const summary = commitments.length
    ? `${title ?? "This meeting"} produced ${commitments.length} tracked commitment${
        commitments.length === 1 ? "" : "s"
      } across ${owners.length} owner${owners.length === 1 ? "" : "s"} (${owners.join(", ")}).`
    : `${title ?? "This meeting"} was processed but no clear commitments were detected.`;
  return {
    summary,
    keyDecisions: commitments.slice(0, 5).map((c) => `${c.owner} to ${c.task}`),
    keyTopics: owners,
  };
}

function parseJsonObject(text: string): Record<string, unknown> | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Generate (or regenerate) the AI summary / key decisions / key topics for a
 * meeting and persist them onto the Meeting row. Always succeeds — falls back to
 * a deterministic summary if the LLM is unavailable or returns garbage.
 */
export async function generateMeetingSummary(id: string): Promise<SummaryShape> {
  const m = await prisma.meeting.findUnique({
    where: { id },
    include: { commitments: { select: { owner: true, task: true } } },
  });
  if (!m) throw new Error("Meeting not found.");

  let result: SummaryShape;

  const cleaned = cleanTranscript(m.transcriptRaw, m.transcriptFormat);

  if (hasApiKey() && cleaned.trim().length > 0) {
    const transcript = cleaned.slice(0, 24_000);
    const system = `You are a meeting analyst. Read the transcript and return STRICT JSON (no prose, no markdown fences) of the form:
{"summary": "<2-4 sentence executive summary>", "keyDecisions": ["<decision>", ...], "keyTopics": ["<topic>", ...]}
- summary: what the meeting was about and what was concluded.
- keyDecisions: concrete decisions made (max 6). Empty array if none.
- keyTopics: short topic labels discussed (max 8).
Handle English and Hinglish. Return ONLY the JSON object.`;
    try {
      const llm = getAnthropic();
      const message = await llm.messages.create({
        model: MODEL,
        max_tokens: 1024,
        system,
        messages: [{ role: "user", content: transcript }],
      });
      const text = message.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
      const obj = parseJsonObject(text);
      if (obj && typeof obj.summary === "string") {
        result = {
          summary: obj.summary,
          keyDecisions: asStringArray(obj.keyDecisions),
          keyTopics: asStringArray(obj.keyTopics),
        };
      } else {
        result = fallbackSummary(m.title, m.commitments);
      }
    } catch (err) {
      console.error("[meetings] summary generation failed, using fallback:", err);
      result = fallbackSummary(m.title, m.commitments);
    }
  } else {
    result = fallbackSummary(m.title, m.commitments);
  }

  await prisma.meeting.update({
    where: { id },
    data: {
      summary: result.summary,
      keyDecisions: result.keyDecisions,
      keyTopics: result.keyTopics,
    },
  });

  return result;
}
