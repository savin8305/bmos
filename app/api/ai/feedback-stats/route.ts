import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type {
  ConfidenceFactor,
  ConfidenceFactorKey,
  FeedbackStats,
  VerificationStatus,
} from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FACTOR_KEYS: ConfidenceFactorKey[] = [
  "sourceClarity",
  "entityResolution",
  "languageCertainty",
  "contextCompleteness",
];
const FACTOR_MAX: Record<ConfidenceFactorKey, number> = {
  sourceClarity: 30,
  entityResolution: 25,
  languageCertainty: 25,
  contextCompleteness: 20,
};

const STATUSES: VerificationStatus[] = [
  "unverified",
  "auto_verified",
  "human_verified",
  "human_corrected",
  "rejected",
];

const pct = (num: number, den: number) => (den > 0 ? Math.round((num / den) * 100) : 0);

/**
 * GET /api/ai/feedback-stats — analyzes correction patterns to inform prompt
 * improvements over time.
 *
 * "Accuracy" here is honest: of the extractions a human actually reviewed, the
 * share confirmed correct as-extracted (human_verified ÷ all human decisions).
 * Auto-verified items are not counted as "reviewed" — they were never checked.
 */
export async function GET() {
  try {
    const outputs = await prisma.aIOutput.findMany({
      where: { outputType: "commitment_extraction" },
    });

    const verificationBreakdown = Object.fromEntries(
      STATUSES.map((s) => [s, 0]),
    ) as Record<VerificationStatus, number>;

    // Per-source tallies.
    const bySource: Record<
      string,
      { total: number; autoVerified: number; verified: number; corrected: number; rejected: number }
    > = {};

    // Per-factor tallies.
    const factorSum: Record<ConfidenceFactorKey, number> = {
      sourceClarity: 0,
      entityResolution: 0,
      languageCertainty: 0,
      contextCompleteness: 0,
    };
    const factorCount: Record<ConfidenceFactorKey, number> = {
      sourceClarity: 0,
      entityResolution: 0,
      languageCertainty: 0,
      contextCompleteness: 0,
    };
    // Of reviewed items where a factor scored full marks, how many were correct.
    const factorFullReviewed: Record<ConfidenceFactorKey, number> = { ...factorCount };
    const factorFullCorrect: Record<ConfidenceFactorKey, number> = { ...factorCount };

    // Correction pattern tallies.
    const fieldCorrections: Record<string, number> = {};
    const sourceCorrections: Record<string, number> = {};

    let humanVerified = 0;
    let humanReviewed = 0; // human_verified + human_corrected + rejected

    for (const o of outputs) {
      const status = (o.verificationStatus as VerificationStatus) ?? "unverified";
      verificationBreakdown[status] = (verificationBreakdown[status] ?? 0) + 1;

      const src = o.sourceType || "unknown";
      const s = (bySource[src] ??= {
        total: 0,
        autoVerified: 0,
        verified: 0,
        corrected: 0,
        rejected: 0,
      });
      s.total++;
      if (status === "auto_verified") s.autoVerified++;
      if (status === "human_verified") s.verified++;
      if (status === "human_corrected") s.corrected++;
      if (status === "rejected") s.rejected++;

      const reviewed =
        status === "human_verified" || status === "human_corrected" || status === "rejected";
      const correct = status === "human_verified";
      if (reviewed) humanReviewed++;
      if (correct) humanVerified++;

      const factors = (o.confidenceFactors as unknown as ConfidenceFactor[]) ?? [];
      for (const f of factors) {
        if (!FACTOR_KEYS.includes(f.key)) continue;
        factorSum[f.key] += f.points;
        factorCount[f.key] += 1;
        if (reviewed && f.points >= (FACTOR_MAX[f.key] ?? f.max)) {
          factorFullReviewed[f.key] += 1;
          if (correct) factorFullCorrect[f.key] += 1;
        }
      }

      // Correction patterns: diff rawOutput vs correctedOutput.
      if (status === "human_corrected" && o.correctedOutput) {
        const raw = (o.rawOutput as Record<string, unknown>) ?? {};
        const corr = (o.correctedOutput as Record<string, unknown>) ?? {};
        for (const field of ["owner", "task", "client", "project", "deadlineRaw", "priority"]) {
          const before = (raw[field] ?? "") === null ? "" : String(raw[field] ?? "");
          const after = (corr[field] ?? "") === null ? "" : String(corr[field] ?? "");
          if (before.trim() !== after.trim()) fieldCorrections[field] = (fieldCorrections[field] ?? 0) + 1;
        }
      }
      if (status === "human_corrected" || status === "rejected") {
        sourceCorrections[src] = (sourceCorrections[src] ?? 0) + 1;
      }
    }

    const bySourceType: FeedbackStats["bySourceType"] = {};
    for (const [src, t] of Object.entries(bySource)) {
      const reviewed = t.verified + t.corrected + t.rejected;
      bySourceType[src] = {
        total: t.total,
        autoVerified: t.autoVerified,
        corrected: t.corrected,
        rejected: t.rejected,
        accuracy: pct(t.verified, reviewed),
      };
    }

    const byConfidenceFactor = Object.fromEntries(
      FACTOR_KEYS.map((k) => [
        k,
        {
          avgPoints: factorCount[k] > 0 ? Math.round((factorSum[k] / factorCount[k]) * 10) / 10 : 0,
          max: FACTOR_MAX[k],
          accuracy: pct(factorFullCorrect[k], factorFullReviewed[k]),
        },
      ]),
    ) as FeedbackStats["byConfidenceFactor"];

    // Build human-readable correction patterns, most frequent first.
    const patterns: { text: string; n: number }[] = [];
    for (const [field, n] of Object.entries(fieldCorrections)) {
      patterns.push({ text: `"${field}" was corrected ${n} time${n === 1 ? "" : "s"}`, n });
    }
    const worstSource = Object.entries(sourceCorrections).sort((a, b) => b[1] - a[1])[0];
    if (worstSource && worstSource[1] > 0) {
      patterns.push({
        text: `${worstSource[0]} extractions were corrected/rejected most often (${worstSource[1]}×)`,
        n: worstSource[1] + 0.5, // float tiebreak so it tends to surface near the top
      });
    }
    const commonCorrectionPatterns = patterns
      .sort((a, b) => b.n - a.n)
      .slice(0, 6)
      .map((p) => p.text);

    const stats: FeedbackStats = {
      overallAccuracy: pct(humanVerified, humanReviewed),
      totalScored: outputs.length,
      bySourceType,
      byConfidenceFactor,
      commonCorrectionPatterns,
      verificationBreakdown,
    };
    return NextResponse.json(stats);
  } catch (err) {
    console.error("[ai/feedback-stats] failed:", err);
    return NextResponse.json({ error: "Could not compute feedback stats." }, { status: 500 });
  }
}
