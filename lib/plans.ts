/**
 * Phase 19 (Stage 1) — Plans & feature entitlements.
 *
 * The single source of truth mapping pricing tiers → features. Used by:
 *  - the server (/api/auth/me returns entitlements; route guards),
 *  - the client (FeatureGate, sidebar locks, upgrade prompts),
 *  - the billing page.
 * Stripe is wired later; for now switching plans updates Business.plan.
 */

export type PlanId = "trial" | "starter" | "pro" | "enterprise";

export const PLAN_ORDER: Record<PlanId, number> = {
  trial: 0,
  starter: 1,
  pro: 2,
  enterprise: 3,
};

export interface PlanInfo {
  id: PlanId;
  name: string;
  priceMonthly: number; // INR; 0 = free/trial, -1 = custom
  tagline: string;
  highlights: string[];
}

export const PLANS: PlanInfo[] = [
  {
    id: "trial",
    name: "Trial",
    priceMonthly: 0,
    tagline: "Capture & track — free to start.",
    highlights: ["Ingest & commitments", "Dashboard & briefing", "Ask AI", "14-day full-access trial"],
  },
  {
    id: "starter",
    name: "Starter",
    priceMonthly: 1499,
    tagline: "For solo founders getting organized.",
    highlights: ["Everything in Trial", "Gmail / Slack / WhatsApp", "Meeting intelligence", "Knowledge graph"],
  },
  {
    id: "pro",
    name: "Pro",
    priceMonthly: 4999,
    tagline: "The full intelligence stack.",
    highlights: [
      "Everything in Starter",
      "Predictions & cashflow",
      "Relationships & Tone Radar",
      "Team Load, Alignment, Recall",
      "Agents & Playbooks",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    priceMonthly: -1,
    tagline: "Governance, compliance & verticals.",
    highlights: [
      "Everything in Pro",
      "Audit, approvals & compliance",
      "Industry modules",
      "Priority support & SSO (soon)",
    ],
  },
];

export function planInfo(plan: PlanId): PlanInfo {
  return PLANS.find((p) => p.id === plan) ?? PLANS[0];
}

// --- features ---------------------------------------------------------------

export type Feature =
  | "core" // dashboard, ingest, commitments, ask, briefing, command center
  | "integrations" // gmail, slack, whatsapp
  | "meetings" // meeting hub
  | "intelligence" // predictions, relationships, sentiment, workload, cashflow, alignment, continuity, mission-control, pulse, recall, graph
  | "sales" // sales call intelligence (Phase 10)
  | "agents" // agents, playbooks
  | "governance" // audit, approvals, governance, compliance, review, ai-quality
  | "industry"; // manufacturing / logistics / construction

export const FEATURE_MIN_PLAN: Record<Feature, PlanId> = {
  core: "trial",
  integrations: "starter",
  meetings: "starter",
  intelligence: "pro",
  sales: "pro",
  agents: "pro",
  governance: "enterprise",
  industry: "enterprise",
};

export const FEATURE_LABEL: Record<Feature, string> = {
  core: "Core",
  integrations: "Integrations",
  meetings: "Meeting intelligence",
  intelligence: "Intelligence suite",
  sales: "Sales call intelligence",
  agents: "Agents & playbooks",
  governance: "Governance & compliance",
  industry: "Industry modules",
};

export function hasFeature(plan: PlanId, feature: Feature): boolean {
  // Trial gets full access for evaluation; otherwise compare plan tiers.
  if (plan === "trial") return true;
  return PLAN_ORDER[plan] >= PLAN_ORDER[FEATURE_MIN_PLAN[feature]];
}

export type Entitlements = Record<Feature, boolean>;

export function entitlementsFor(plan: PlanId): Entitlements {
  return (Object.keys(FEATURE_MIN_PLAN) as Feature[]).reduce((acc, f) => {
    acc[f] = hasFeature(plan, f);
    return acc;
  }, {} as Entitlements);
}

/** Map an app route to the feature that gates it (null = ungated). */
export function featureForPath(path: string): Feature | null {
  const p = path.split("?")[0];
  const map: { prefix: string; feature: Feature }[] = [
    { prefix: "/predictions", feature: "intelligence" },
    { prefix: "/relationships", feature: "intelligence" },
    { prefix: "/sentiment", feature: "intelligence" },
    { prefix: "/workload", feature: "intelligence" },
    { prefix: "/cashflow", feature: "intelligence" },
    { prefix: "/alignment", feature: "intelligence" },
    { prefix: "/continuity", feature: "intelligence" },
    { prefix: "/mission-control", feature: "intelligence" },
    { prefix: "/pulse", feature: "intelligence" },
    { prefix: "/recall", feature: "intelligence" },
    { prefix: "/graph", feature: "intelligence" },
    { prefix: "/chief-of-staff", feature: "intelligence" },
    { prefix: "/meetings", feature: "meetings" },
    { prefix: "/sales", feature: "sales" },
    { prefix: "/agents", feature: "agents" },
    { prefix: "/playbooks", feature: "agents" },
    { prefix: "/settings/agents", feature: "agents" },
    { prefix: "/approvals", feature: "governance" },
    { prefix: "/review", feature: "governance" },
    { prefix: "/admin/ai-quality", feature: "governance" },
    { prefix: "/settings/audit-log", feature: "governance" },
    { prefix: "/settings/governance", feature: "governance" },
    { prefix: "/settings/compliance", feature: "governance" },
    { prefix: "/settings/industry", feature: "industry" },
  ];
  const hit = map.find((m) => p === m.prefix || p.startsWith(m.prefix + "/"));
  return hit ? hit.feature : null;
}
