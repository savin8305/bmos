import { Prisma } from "@prisma/client";
import { getAnthropic, MODEL } from "./anthropic";
import { parseDeadline } from "./dates";
import { prisma } from "./prisma";
import {
  scoreExtraction,
  getVerificationStatus,
  shouldRequireReview,
} from "./confidence-engine";
import type { ExtractedCommitment, Priority, Confidence, SourceType } from "./types";

const PRIORITIES: Priority[] = ["high", "medium", "low"];
const CONFIDENCES: Confidence[] = ["high", "medium", "low"];

/** Best-effort recovery of a JSON array from a model response. */
export function parseJsonArray(text: string): unknown[] {
  const attempts: string[] = [text.trim()];
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) attempts.push(fenced[1].trim());
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start !== -1 && end !== -1 && end > start) attempts.push(text.slice(start, end + 1));

  for (const candidate of attempts) {
    try {
      const value = JSON.parse(candidate);
      if (Array.isArray(value)) return value;
    } catch {
      /* try next */
    }
  }
  throw new Error("Could not parse a JSON array from the AI response.");
}

function clean(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  if (!s || ["null", "none", "n/a", "-"].includes(s.toLowerCase())) return null;
  return s;
}

/** Coerce a raw model object into a safe ExtractedCommitment (or null to skip). */
export function normalizeExtracted(raw: unknown): ExtractedCommitment | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const task = clean(r.task);
  if (!task) return null;

  const priority = String(r.priority ?? "").toLowerCase() as Priority;
  const confidence = String(r.confidence ?? "").toLowerCase() as Confidence;

  return {
    owner: clean(r.owner) ?? "Unassigned",
    task,
    client: clean(r.client),
    project: clean(r.project),
    deadlineRaw: clean(r.deadlineRaw),
    priority: PRIORITIES.includes(priority) ? priority : "medium",
    confidence: CONFIDENCES.includes(confidence) ? confidence : "medium",
    sourceQuote: clean(r.sourceQuote),
  };
}

/**
 * Call Claude with a module-specific system prompt to extract commitments from
 * a block of text (a meeting, an email, a chat window). Returns [] on a clean
 * "nothing found" and throws on transport errors.
 */
export async function extractCommitments(opts: {
  system: string;
  text: string;
  maxTokens?: number;
}): Promise<ExtractedCommitment[]> {
  const anthropic = getAnthropic();
  const message = await anthropic.messages.create({
    model: MODEL,
    max_tokens: opts.maxTokens ?? 4096,
    system: opts.system,
    messages: [{ role: "user", content: opts.text }],
  });
  const raw = message.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  return parseJsonArray(raw)
    .map(normalizeExtracted)
    .filter((c): c is ExtractedCommitment => c !== null);
}

const dedupeKey = (owner: string, task: string) =>
  `${owner.trim().toLowerCase()}|${task.trim().toLowerCase().replace(/\s+/g, " ")}`;

/**
 * Persist extracted commitments, skipping duplicates (same owner + task) that
 * already exist in the DB or appear earlier in this batch.
 *
 * Phase 5: every saved commitment is run through the confidence engine. The
 * 0-100 score + factor breakdown are denormalized onto the Commitment (for fast
 * list rendering) and recorded canonically as an AIOutput row, which the Review
 * Queue, governance, and agents build on. Items scoring below the review
 * threshold are flagged `needsReview`.
 */
export async function saveExtractedCommitments(
  items: ExtractedCommitment[],
  opts: { sourceType: SourceType; sourceTextFallback?: string; sourceRef?: string | null },
): Promise<{ saved: number; skipped: number; commitments: Awaited<ReturnType<typeof prisma.commitment.create>>[] }> {
  const existing = await prisma.commitment.findMany({ select: { owner: true, task: true } });
  const seen = new Set(existing.map((c) => dedupeKey(c.owner, c.task)));

  // "Known people" for entity resolution: canonical Person names plus any owner
  // already attached to a commitment.
  const people = await prisma.person.findMany({ select: { name: true } });
  const knownPeople = Array.from(
    new Set([...people.map((p) => p.name), ...existing.map((c) => c.owner)].filter(Boolean)),
  );

  const commitments = [];
  let skipped = 0;
  for (const item of items) {
    const key = dedupeKey(item.owner, item.task);
    if (seen.has(key)) {
      skipped++;
      continue;
    }
    seen.add(key);

    const sourceText = (item.sourceQuote || opts.sourceTextFallback || "").slice(0, 2000) || null;
    const { score, factors } = scoreExtraction(item, { knownPeople, sourceText });
    const needsReview = shouldRequireReview(score);

    const created = await prisma.commitment.create({
      data: {
        owner: item.owner,
        task: item.task,
        client: item.client,
        project: item.project,
        deadlineRaw: item.deadlineRaw,
        deadline: parseDeadline(item.deadlineRaw),
        priority: item.priority,
        confidence: item.confidence,
        status: "open",
        sourceType: opts.sourceType,
        sourceQuote: item.sourceQuote ?? null,
        sourceText,
        confidenceScore: score,
        needsReview,
      },
    });

    await prisma.aIOutput.create({
      data: {
        outputType: "commitment_extraction",
        sourceType: opts.sourceType,
        sourceRef: opts.sourceRef ?? null,
        rawOutput: item as unknown as Prisma.InputJsonValue,
        confidenceScore: score,
        confidenceFactors: factors as unknown as Prisma.InputJsonValue,
        verificationStatus: getVerificationStatus(score),
        linkedEntityId: created.id,
        linkedEntityType: "Commitment",
      },
    });

    commitments.push(created);
  }
  return { saved: commitments.length, skipped, commitments };
}
