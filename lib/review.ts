/**
 * Phase 5 — Review Queue logic, shared by the single-item and bulk routes.
 *
 * The Review Queue surfaces AIOutput rows that are still `unverified` and scored
 * below the auto-verify threshold. A human can confirm, correct, or reject each,
 * which updates both the AIOutput (the canonical trust record) and its linked
 * Commitment. Corrections are retained in `correctedOutput` to feed the
 * extraction-feedback loop.
 *
 * Single-tenant: the reviewing actor is a fixed placeholder until auth exists.
 */

import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { parseDeadline } from "./dates";
import { AUTO_VERIFY_THRESHOLD } from "./confidence-engine";
import type { ConfidenceFactor, ExtractedCommitment, Priority, ReviewItem } from "./types";

/** Placeholder reviewer identity until a real auth/User layer exists. */
export const REVIEW_ACTOR = "founder";

const PRIORITIES: Priority[] = ["high", "medium", "low"];

export class ReviewError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export interface ReviewFilters {
  sourceType?: string | null;
  minConfidence?: number | null;
  maxConfidence?: number | null;
  from?: Date | null;
  to?: Date | null;
}

/** AIOutput rows awaiting human review (unverified + below auto-verify). */
export async function listReviewItems(filters: ReviewFilters = {}): Promise<ReviewItem[]> {
  const score: Prisma.IntFilter = { lt: AUTO_VERIFY_THRESHOLD };
  if (filters.minConfidence != null) score.gte = filters.minConfidence;
  if (filters.maxConfidence != null) {
    score.lte = Math.min(filters.maxConfidence, AUTO_VERIFY_THRESHOLD - 1);
  }

  const where: Prisma.AIOutputWhereInput = {
    outputType: "commitment_extraction", // the review card edits commitment fields
    verificationStatus: "unverified",
    confidenceScore: score,
  };
  if (filters.sourceType) where.sourceType = filters.sourceType;
  if (filters.from || filters.to) {
    where.createdAt = {
      ...(filters.from ? { gte: filters.from } : {}),
      ...(filters.to ? { lte: filters.to } : {}),
    };
  }

  const outputs = await prisma.aIOutput.findMany({
    where,
    orderBy: [{ confidenceScore: "asc" }, { createdAt: "desc" }],
    take: 500,
  });

  // Pull source context from the linked commitments in one query.
  const ids = outputs
    .map((o) => o.linkedEntityId)
    .filter((x): x is string => !!x);
  const commitments = ids.length
    ? await prisma.commitment.findMany({
        where: { id: { in: ids } },
        select: { id: true, sourceText: true, sourceQuote: true },
      })
    : [];
  const ctx = new Map(commitments.map((c) => [c.id, c.sourceQuote || c.sourceText || null]));

  return outputs.map((o) => ({
    id: o.id,
    outputType: o.outputType,
    sourceType: o.sourceType,
    sourceRef: o.sourceRef,
    confidenceScore: o.confidenceScore,
    confidenceFactors: (o.confidenceFactors as unknown as ConfidenceFactor[]) ?? [],
    verificationStatus: o.verificationStatus as ReviewItem["verificationStatus"],
    rawOutput: o.rawOutput as unknown as ReviewItem["rawOutput"],
    correctedOutput: (o.correctedOutput as unknown as ReviewItem["correctedOutput"]) ?? null,
    linkedEntityId: o.linkedEntityId,
    linkedEntityType: o.linkedEntityType,
    sourceText: o.linkedEntityId ? ctx.get(o.linkedEntityId) ?? null : null,
    createdAt: o.createdAt.toISOString(),
  }));
}

export type ReviewAction = "confirm" | "correct" | "reject";

/** Apply a single review decision to an AIOutput and its linked Commitment. */
export async function applyReviewAction(opts: {
  id: string;
  action: ReviewAction;
  correctedOutput?: Partial<ExtractedCommitment> | null;
}): Promise<{ ok: true; verificationStatus: string }> {
  const output = await prisma.aIOutput.findUnique({ where: { id: opts.id } });
  if (!output) throw new ReviewError("Review item not found.", 404);
  if (output.verificationStatus !== "unverified") {
    throw new ReviewError("This item has already been reviewed.", 409);
  }

  const now = new Date();
  // The linked entity may have been deleted since extraction — tolerate that.
  const linkedId = output.linkedEntityType === "Commitment" ? output.linkedEntityId : null;
  const commitment = linkedId
    ? await prisma.commitment.findUnique({ where: { id: linkedId } })
    : null;

  if (opts.action === "confirm") {
    await prisma.aIOutput.update({
      where: { id: output.id },
      data: { verificationStatus: "human_verified", verifiedBy: REVIEW_ACTOR, verifiedAt: now },
    });
    if (commitment) {
      await prisma.commitment.update({ where: { id: commitment.id }, data: { needsReview: false } });
    }
    return { ok: true, verificationStatus: "human_verified" };
  }

  if (opts.action === "reject") {
    await prisma.aIOutput.update({
      where: { id: output.id },
      data: { verificationStatus: "rejected", verifiedBy: REVIEW_ACTOR, verifiedAt: now },
    });
    // Cancel rather than delete — keeps the row auditable for governance (Prompt 2).
    if (commitment) {
      await prisma.commitment.update({
        where: { id: commitment.id },
        data: { status: "cancelled", needsReview: false },
      });
    }
    return { ok: true, verificationStatus: "rejected" };
  }

  // correct
  const raw = (output.rawOutput as unknown as Record<string, unknown>) ?? {};
  const merged: Record<string, unknown> = { ...raw, ...(opts.correctedOutput ?? {}) };
  await prisma.aIOutput.update({
    where: { id: output.id },
    data: {
      verificationStatus: "human_corrected",
      verifiedBy: REVIEW_ACTOR,
      verifiedAt: now,
      correctedOutput: merged as unknown as Prisma.InputJsonValue,
    },
  });

  if (commitment) {
    const data: Prisma.CommitmentUpdateInput = { needsReview: false };
    if (typeof merged.owner === "string" && merged.owner.trim()) data.owner = merged.owner.trim();
    if (typeof merged.task === "string" && merged.task.trim()) data.task = merged.task.trim();
    if ("client" in merged) data.client = merged.client ? String(merged.client).trim() || null : null;
    if ("project" in merged) data.project = merged.project ? String(merged.project).trim() || null : null;
    if (typeof merged.priority === "string" && PRIORITIES.includes(merged.priority as Priority)) {
      data.priority = merged.priority as Priority;
    }
    if ("deadlineRaw" in merged) {
      const dr = merged.deadlineRaw ? String(merged.deadlineRaw).trim() : null;
      data.deadlineRaw = dr;
      data.deadline = parseDeadline(dr);
    }
    await prisma.commitment.update({ where: { id: commitment.id }, data });
  }
  return { ok: true, verificationStatus: "human_corrected" };
}

/** Confirm every unverified item scoring at or above `minConfidence` (and < auto-verify). */
export async function bulkConfirm(minConfidence: number): Promise<{ confirmed: number }> {
  const where: Prisma.AIOutputWhereInput = {
    verificationStatus: "unverified",
    confidenceScore: { gte: minConfidence, lt: AUTO_VERIFY_THRESHOLD },
  };
  const outputs = await prisma.aIOutput.findMany({
    where,
    select: { id: true, linkedEntityId: true, linkedEntityType: true },
  });
  if (outputs.length === 0) return { confirmed: 0 };

  const now = new Date();
  await prisma.aIOutput.updateMany({
    where,
    data: { verificationStatus: "human_verified", verifiedBy: REVIEW_ACTOR, verifiedAt: now },
  });

  const commitmentIds = outputs
    .filter((o) => o.linkedEntityType === "Commitment" && o.linkedEntityId)
    .map((o) => o.linkedEntityId as string);
  if (commitmentIds.length) {
    await prisma.commitment.updateMany({
      where: { id: { in: commitmentIds } },
      data: { needsReview: false },
    });
  }
  return { confirmed: outputs.length };
}

/** Count of items currently awaiting review (for badges/notes). */
export async function pendingReviewCount(): Promise<number> {
  return prisma.aIOutput.count({
    where: { verificationStatus: "unverified", confidenceScore: { lt: AUTO_VERIFY_THRESHOLD } },
  });
}
