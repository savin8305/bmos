"use client";

import { cn } from "@/lib/utils";
import type { ConfidenceFactor, VerificationStatus } from "@/lib/types";

// Thresholds mirror lib/confidence-engine.ts. Duplicated here (as plain consts)
// so client bundles don't pull in the engine's server-only deps (chrono-node).
const HIGH = 80;
const MED = 50;

export function confidenceTier(score: number): "high" | "medium" | "low" {
  if (score >= HIGH) return "high";
  if (score >= MED) return "medium";
  return "low";
}

const DOT_CLASS: Record<"high" | "medium" | "low", string> = {
  high: "bg-emerald-500",
  medium: "bg-amber-500",
  low: "bg-red-500",
};

const TIER_LABEL: Record<"high" | "medium" | "low", string> = {
  high: "High confidence — auto-verified",
  medium: "Medium confidence — flagged for review",
  low: "Low confidence — needs review",
};

const VERIFIED_STATUSES: VerificationStatus[] = ["human_verified", "human_corrected", "auto_verified"];

/** Multi-line text breakdown for a native tooltip (robust inside scroll areas). */
function breakdownText(score: number, factors: ConfidenceFactor[], status?: VerificationStatus): string {
  const lines = [`Confidence: ${score}/100 — ${TIER_LABEL[confidenceTier(score)]}`];
  if (status && status !== "unverified") lines.push(`Status: ${status.replace(/_/g, " ")}`);
  for (const f of factors) lines.push(`• ${f.label}: ${f.points}/${f.max} — ${f.detail}`);
  return lines.join("\n");
}

/**
 * Small colored dot indicating extraction confidence. Hovering shows the
 * factor breakdown (native title — never clipped by scroll containers).
 */
export function ConfidenceDot({
  score,
  factors = [],
  verificationStatus,
  className,
}: {
  score: number | null | undefined;
  factors?: ConfidenceFactor[];
  verificationStatus?: VerificationStatus;
  className?: string;
}) {
  if (score == null) return null;
  const tier = confidenceTier(score);
  const reviewed = verificationStatus ? VERIFIED_STATUSES.includes(verificationStatus) : false;
  return (
    <span
      title={breakdownText(score, factors, verificationStatus)}
      aria-label={`Confidence ${score} of 100`}
      className={cn(
        "inline-block size-2.5 shrink-0 rounded-full",
        DOT_CLASS[tier],
        reviewed && "ring-2 ring-offset-1 ring-emerald-400/50 ring-offset-background",
        className,
      )}
    />
  );
}

/** A 0-100 pill, e.g. "62". */
export function ScorePill({ score, className }: { score: number; className?: string }) {
  const tier = confidenceTier(score);
  const styles: Record<"high" | "medium" | "low", string> = {
    high: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    medium: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    low: "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
        styles[tier],
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", DOT_CLASS[tier])} />
      {score}
    </span>
  );
}

const FACTOR_BAR: Record<string, string> = {
  sourceClarity: "bg-blue-500",
  entityResolution: "bg-violet-500",
  languageCertainty: "bg-cyan-500",
  contextCompleteness: "bg-fuchsia-500",
};

/** Visual breakdown of the four confidence factors. */
export function ConfidenceBreakdown({
  score,
  factors,
  className,
}: {
  score: number;
  factors: ConfidenceFactor[];
  className?: string;
}) {
  return (
    <div className={cn("space-y-2.5", className)}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Confidence breakdown
        </span>
        <ScorePill score={score} />
      </div>
      <div className="space-y-2">
        {factors.map((f) => {
          const pct = f.max > 0 ? (f.points / f.max) * 100 : 0;
          return (
            <div key={f.key}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">{f.label}</span>
                <span className="tabular-nums text-muted-foreground">
                  {f.points}/{f.max}
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn("h-full rounded-full", FACTOR_BAR[f.key] ?? "bg-primary")}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="mt-0.5 text-[11px] leading-tight text-muted-foreground">{f.detail}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
