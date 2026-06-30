/**
 * Shared types for the Idea Simulator / Digital Twin Engine.
 *
 * This file is intentionally pure (no SDK / server imports) so it can be
 * imported from client components without pulling the Anthropic SDK into the
 * browser bundle. Server-only logic (the tool schema + the Anthropic call)
 * lives in `lib/simulator.ts`.
 */

export type Level = "low" | "medium" | "high";

/** Step 11 — the adjustable variables the user can tweak before/after a run. */
export interface CustomizationVariables {
  targetAudience: string;
  businessModel: string;
  pricing: string;
  country: string;
  teamSize: string;
  marketingBudget: string;
  techStack: string;
  timeline: string;
  growthTarget: string;
}

export interface Actor {
  name: string;
  type: string; // Customer / User / Admin / Employee / Vendor / AI Agent / System / Partner
  does: string;
  gets: string;
}

export interface Character {
  name: string;
  role: string;
  goal: string;
  motivation: string;
  painPoints: string[];
  dailyActivities: string[];
  decisionProcess: string;
  dayInLife: string;
}

export interface InteractionStep {
  stage: string; // Trigger / User Action / System Response / Backend Process / Business Impact / Final Outcome
  detail: string;
}

export interface Interaction {
  name: string;
  steps: InteractionStep[];
}

export interface FunnelStep {
  stage: string;
  detail: string;
}

export interface BusinessEngine {
  funnel: FunnelStep[];
  revenueSources: string[];
  costs: string[];
  margins: string;
  bottlenecks: string[];
  risks: string[];
}

export interface Risk {
  category: string; // Technical / Business / Operational / Financial / Scaling
  title: string;
  probability: Level;
  impact: Level;
  solution: string;
}

export interface Scenario {
  key: string; // A..F
  title: string;
  narrative: string;
  outcome: string;
}

export interface Feature {
  name: string;
  why: string;
  who: string;
  businessImpact: string;
  revenueImpact: string;
  operationalImpact: string;
  ifRemoved: string;
}

export interface FutureVersion {
  label: string; // "Version 1", "Version 3"...
  horizon: string; // "1 Year", "3 Years"...
  description: string;
}

export interface RoadmapPhase {
  phase: string; // "Phase 1"
  name: string; // "MVP"
  goals: string[];
  features: string[];
  team: string;
  cost: string;
  revenue: string;
  risks: string[];
}

export interface TwinScores {
  problemStrength: number;
  marketNeed: number;
  scalability: number;
  revenuePotential: number;
  moat: number;
  complexity: number;
  executionDifficulty: number;
  investmentReadiness: number;
}

export interface DigitalTwin {
  ideaName: string;
  oneSentence: string;
  simpleExplanations: {
    child: string;
    customer: string;
    investor: string;
    teamMember: string;
  };
  actors: Actor[];
  characters: Character[];
  interactions: Interaction[];
  architecture: {
    systemMap: string; // mermaid source
    dataFlow: string;
    processMap: string;
  };
  businessEngine: BusinessEngine;
  risks: Risk[];
  scenarios: Scenario[];
  features: Feature[];
  futureVersions: FutureVersion[];
  roadmap: RoadmapPhase[];
  scores: TwinScores;
  assumptions: string[];
}

/** Definition of each editable customization field, used to render the panel. */
export const VARIABLE_FIELDS: {
  key: keyof CustomizationVariables;
  label: string;
  placeholder: string;
}[] = [
  { key: "targetAudience", label: "Target Audience", placeholder: "infer from document" },
  { key: "businessModel", label: "Business Model", placeholder: "e.g. B2B SaaS subscription" },
  { key: "pricing", label: "Pricing", placeholder: "e.g. $29/mo per seat" },
  { key: "country", label: "Country / Market", placeholder: "e.g. United States" },
  { key: "teamSize", label: "Team Size", placeholder: "e.g. 5 people" },
  { key: "marketingBudget", label: "Marketing Budget", placeholder: "e.g. $10k / month" },
  { key: "techStack", label: "Technology Stack", placeholder: "e.g. Next.js + Postgres" },
  { key: "timeline", label: "Timeline", placeholder: "e.g. MVP in 3 months" },
  { key: "growthTarget", label: "Growth Target", placeholder: "e.g. 10k users in year 1" },
];

export const EMPTY_VARIABLES: CustomizationVariables = {
  targetAudience: "",
  businessModel: "",
  pricing: "",
  country: "",
  teamSize: "",
  marketingBudget: "",
  techStack: "",
  timeline: "",
  growthTarget: "",
};

/**
 * The eight Digital Twin scores. `invert: true` means a HIGH value is bad
 * (more complexity / harder execution) — used to flip the bar color.
 */
export const SCORE_FIELDS: {
  key: keyof TwinScores;
  label: string;
  invert?: boolean;
}[] = [
  { key: "problemStrength", label: "Problem Strength" },
  { key: "marketNeed", label: "Market Need" },
  { key: "scalability", label: "Scalability" },
  { key: "revenuePotential", label: "Revenue Potential" },
  { key: "moat", label: "Moat" },
  { key: "complexity", label: "Complexity", invert: true },
  { key: "executionDifficulty", label: "Execution Difficulty", invert: true },
  { key: "investmentReadiness", label: "Investment Readiness" },
];

/** The canonical order/labels for the six scenario-engine cards. */
export const SCENARIO_ORDER: { key: string; title: string }[] = [
  { key: "A", title: "Best Case" },
  { key: "B", title: "Average Case" },
  { key: "C", title: "Worst Case" },
  { key: "D", title: "Viral Growth" },
  { key: "E", title: "1 Million Users" },
  { key: "F", title: "Market Competition" },
];

/** Stages of a single interaction chain, in canonical order. */
export const INTERACTION_STAGES = [
  "Trigger",
  "User Action",
  "System Response",
  "Backend Process",
  "Business Impact",
  "Final Outcome",
];

/**
 * "Goodness" of a single score on a 0–10 scale where higher is always better.
 * For inverted metrics (complexity, execution difficulty) a high raw value is
 * bad, so we flip it.
 */
export function scoreGoodness(key: keyof TwinScores, value: number): number {
  const inverted = SCORE_FIELDS.find((f) => f.key === key)?.invert;
  return inverted ? 10 - value : value;
}

/** Overall Digital Twin score: the average goodness across all eight metrics. */
export function overallScore(scores: TwinScores): number {
  const vals = SCORE_FIELDS.map((f) => scoreGoodness(f.key, scores[f.key]));
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}
