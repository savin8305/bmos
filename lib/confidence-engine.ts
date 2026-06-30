/**
 * Phase 5 — Trust & Confidence Layer: the scoring engine.
 *
 * Every AI extraction goes through `scoreExtraction()` before it is trusted.
 * The score is a deterministic, explainable 0-100 sum of four weighted factors
 * (no extra LLM call) so the same input always yields the same score and the
 * breakdown can be shown to a human in the Review Queue.
 *
 *   Source clarity        0-30   how concrete is the deadline?
 *   Entity resolution     0-25   does the owner map to a known person?
 *   Language certainty    0-25   commitment language vs. hedged/implied?
 *   Context completeness  0-20   are client AND project identified?
 *
 * Thresholds:
 *   80-100  auto_verified  — high confidence, proceed automatically
 *   50-79   unverified     — shown on the dashboard, flagged for quick review
 *    0-49   unverified     — requires explicit human review before any agent
 *                            action or inclusion in a briefing
 */

import { parseDeadline } from "./dates";
import type {
  ConfidenceFactor,
  ConfidenceResult,
  ExtractedCommitment,
  VerificationStatus,
} from "./types";

/** Scores at or above this are treated as auto-verified. */
export const AUTO_VERIFY_THRESHOLD = 80;
/** Below this, an item must be human-reviewed before it can be acted on/briefed. */
export const REVIEW_THRESHOLD = 50;

/** Context the engine needs beyond the extracted fields themselves. */
export interface SourceContext {
  /** Names of existing Person records (any case) — for entity resolution. */
  knownPeople?: string[];
  /** Names of existing Client records (any case) — reserved for future use. */
  knownClients?: string[];
  /** Raw text the commitment came from — fallback for language certainty when
   *  no exact sourceQuote was captured. */
  sourceText?: string | null;
}

const MONTHS =
  /\b(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|jun(e)?|jul(y)?|aug(ust)?|sep(t|tember)?|oct(ober)?|nov(ember)?|dec(ember)?)\b/i;
// 12/06, 12-06-2026, 2026-06-30 …
const NUMERIC_DATE = /\b\d{1,4}[/-]\d{1,2}([/-]\d{2,4})?\b/;
const ORDINAL_DAY = /\b\d{1,2}(st|nd|rd|th)\b/i;
const YEAR = /\b(20\d{2})\b/;
const RELATIVE =
  /\b(today|tonight|tomorrow|tmrw|mon(day)?|tue(s|sday)?|wed(nesday)?|thu(r|rs|rsday)?|fri(day)?|sat(urday)?|sun(day)?|next|this|coming|eod|cob|end of|by end|in \d+ (day|days|week|weeks|hour|hours|month|months)|within)\b/i;
const VAGUE =
  /\b(asap|soon|shortly|sometime|some time|later|whenever|eventually|tbd|to be (decided|confirmed)|in a (bit|while)|at some point|down the line|in due course)\b/i;

const CONDITIONAL =
  /\b(might|maybe|perhaps|possibly|probably|hopefully|should be able|try(ing)? to|hope to|aim to|plan to|tentativ|if (we|i|you|they|it|possible)|would|could|may |not sure|depends)\b/i;
const DIRECT =
  /\b(will|i'll|we'll|you'll|they'll|shall|going to|gonna|committ?|promise|guarantee|deliver|i am|we are|let's|i'm going|by (mon|tue|wed|thu|fri|sat|sun|today|tomorrow|next|end))\b/i;

function norm(s: string | null | undefined): string {
  return (s ?? "").trim().toLowerCase();
}

/** 0-30 — how concrete is the deadline as written. */
function scoreSourceClarity(deadlineRaw: string | null | undefined): ConfidenceFactor {
  const base = { key: "sourceClarity" as const, label: "Deadline clarity", max: 30 };
  const raw = (deadlineRaw ?? "").trim();
  if (!raw) {
    return { ...base, points: 0, detail: "No deadline mentioned." };
  }
  const lower = raw.toLowerCase();
  const explicit =
    MONTHS.test(lower) || NUMERIC_DATE.test(lower) || ORDINAL_DAY.test(lower) || YEAR.test(lower);
  if (explicit) {
    return { ...base, points: 30, detail: `Explicit calendar date ("${raw}").` };
  }
  if (VAGUE.test(lower)) {
    return { ...base, points: 10, detail: `Vague timing ("${raw}").` };
  }
  // Relative wording, or anything chrono can still resolve to a real date.
  if (RELATIVE.test(lower) || parseDeadline(raw)) {
    return { ...base, points: 20, detail: `Relative deadline ("${raw}").` };
  }
  return { ...base, points: 10, detail: `Deadline text could not be interpreted ("${raw}").` };
}

/** 0-25 — does the owner resolve to a known person. */
function scoreEntityResolution(
  owner: string,
  knownPeople: string[] = [],
): ConfidenceFactor {
  const base = { key: "entityResolution" as const, label: "Owner resolution", max: 25 };
  const o = norm(owner);
  if (!o || o === "unassigned") {
    return { ...base, points: 0, detail: "Owner is Unassigned." };
  }
  const known = knownPeople.map(norm).filter(Boolean);
  if (known.includes(o)) {
    return { ...base, points: 25, detail: `Exact match to a known person ("${owner}").` };
  }
  const ownerTokens = o.split(/\s+/);
  const fuzzy = known.some((k) => {
    if (k.startsWith(o) || o.startsWith(k) || k.includes(o) || o.includes(k)) return true;
    const kTokens = k.split(/\s+/);
    return kTokens.some((t) => ownerTokens.includes(t));
  });
  if (fuzzy) {
    return { ...base, points: 15, detail: `Fuzzy match to a known person ("${owner}").` };
  }
  return { ...base, points: 10, detail: `New / unrecognized owner ("${owner}").` };
}

/** 0-25 — commitment language strength in the source quote/text. */
function scoreLanguageCertainty(
  sourceQuote: string | null | undefined,
  sourceText: string | null | undefined,
): ConfidenceFactor {
  const base = { key: "languageCertainty" as const, label: "Language certainty", max: 25 };
  const text = norm(sourceQuote) || norm(sourceText);
  if (!text) {
    return { ...base, points: 5, detail: "No quote captured — commitment was inferred." };
  }
  // Hedging wins: a conditional phrase caps certainty even if "will" appears.
  if (CONDITIONAL.test(text)) {
    return { ...base, points: 12, detail: "Conditional / hedged language." };
  }
  if (DIRECT.test(text)) {
    return { ...base, points: 25, detail: "Direct commitment language." };
  }
  return { ...base, points: 5, detail: "Implied — no explicit commitment language." };
}

/** 0-20 — were both client and project identified. */
function scoreContextCompleteness(
  client: string | null | undefined,
  project: string | null | undefined,
): ConfidenceFactor {
  const base = { key: "contextCompleteness" as const, label: "Context completeness", max: 20 };
  const hasClient = !!(client && client.trim());
  const hasProject = !!(project && project.trim());
  if (hasClient && hasProject) {
    return { ...base, points: 20, detail: "Client and project both identified." };
  }
  if (hasClient || hasProject) {
    return {
      ...base,
      points: 10,
      detail: hasClient ? "Client identified; project missing." : "Project identified; client missing.",
    };
  }
  return { ...base, points: 0, detail: "Neither client nor project identified." };
}

/**
 * Score a single extracted commitment. Pure + deterministic.
 * Returns the 0-100 score and the four-factor breakdown.
 */
export function scoreExtraction(
  extracted: ExtractedCommitment,
  ctx: SourceContext = {},
): ConfidenceResult {
  const factors: ConfidenceFactor[] = [
    scoreSourceClarity(extracted.deadlineRaw),
    scoreEntityResolution(extracted.owner, ctx.knownPeople),
    scoreLanguageCertainty(extracted.sourceQuote, ctx.sourceText),
    scoreContextCompleteness(extracted.client, extracted.project),
  ];
  const raw = factors.reduce((sum, f) => sum + f.points, 0);
  const score = Math.max(0, Math.min(100, raw));
  return { score, factors };
}

/** Initial verification status implied by a score (humans set the rest). */
export function getVerificationStatus(score: number): VerificationStatus {
  return score >= AUTO_VERIFY_THRESHOLD ? "auto_verified" : "unverified";
}

/** Whether a score is low enough to require explicit human review. */
export function shouldRequireReview(score: number): boolean {
  return score < REVIEW_THRESHOLD;
}

/** Dot/tier for UI: green ≥80, amber 50-79, red <50. */
export function confidenceTier(score: number): "high" | "medium" | "low" {
  if (score >= AUTO_VERIFY_THRESHOLD) return "high";
  if (score >= REVIEW_THRESHOLD) return "medium";
  return "low";
}
