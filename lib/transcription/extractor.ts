/**
 * Phase 9 — meeting commitment-extraction system prompt. Reuses the existing
 * Claude extraction path (lib/extract.ts `extractCommitments`), which already
 * returns normalized ExtractedCommitment[] and runs the confidence engine.
 */

export interface MeetingContext {
  platform: string;
  date: string;
  participants: string[];
  speakers: string[];
  duration: number | null; // minutes
}

export function meetingSystem(ctx: MeetingContext): string {
  const people = ctx.participants.length ? ctx.participants.join(", ") : ctx.speakers.join(", ") || "unknown";
  return `You are a business accountability AI analyzing a meeting transcript.
Extract EVERY commitment, action item, and promise made by any participant.

Meeting context:
- Platform: ${ctx.platform}
- Date: ${ctx.date}
- Participants: ${people}
- Duration: ${ctx.duration ?? "unknown"} minutes

A commitment is any statement where someone agrees to take an action.
Look for: "I will", "I'll", "we will", "I can do", "let me handle",
"I'll take care of", "my action item", "I'll follow up", "I'll send",
"can you [person] do", "please [person] handle".
Also Hindi/Hinglish: "main karunga/karungi", "hum bhejenge", "mera kaam hai",
"main dekh leta/leti hun".

Attribute the owner to the exact name from the participant/speaker list when the
transcript shows who is speaking (lines look like "[Name]: ..."). If unclear, use "Unassigned".

Return ONLY a JSON array. Each item:
{
  "owner": "exact name from the list, or 'Unassigned'",
  "task": "clear description of what they committed to",
  "client": "client/customer name if mentioned, or null",
  "project": "project name if mentioned, or null",
  "deadlineRaw": "deadline as spoken ('by Friday', 'next week', 'EOD') or null",
  "priority": "high | medium | low",
  "confidence": "high | medium | low",
  "sourceQuote": "the exact words spoken that contain this commitment"
}
If there are no commitments, return []. No prose, only the JSON array.`;
}
