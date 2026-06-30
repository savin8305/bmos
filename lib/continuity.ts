import { prisma } from "./prisma";

/**
 * Phase 7 — Business Continuity Brain (single-tenant, computed live).
 *
 * Derives "key-person risk" from existing behavioral data (commitments →
 * people, clients, projects). No new tables: every figure is recomputed from
 * the current graph so it's always fresh. Persisted snapshots arrive with
 * Phase 8 (baselines).
 */

const isOpen = (s: string) => s === "open" || s === "overdue";

export type Tier = "critical" | "high" | "medium" | "low";

export interface ClientDependency {
  client: string;
  pct: number; // share of this person's commitments
  sole: boolean; // true if nobody else handles this client
}

export interface PersonCard {
  personId: string;
  name: string;
  role: string | null;
  irreplaceabilityScore: number;
  tier: Tier;
  openCommitments: number;
  totalCommitments: number;
  dependents: number;
  clientDependencies: ClientDependency[];
  backupCoverage: { name: string; coveragePct: number }[];
  riskFactors: string[];
}

export interface ContinuityData {
  continuityScore: number; // higher = more resilient
  totalPeople: number;
  critical: number;
  high: number;
  cards: PersonCard[];
}

export interface SimulationReport {
  person: string;
  days: number;
  impact: "low" | "medium" | "high";
  revenueAtRisk: number;
  clientsAtRisk: { client: string; reason: string; coverage: string }[];
  commitmentsAtRisk: { task: string; deadline: string | null; priority: string; coverage: string }[];
  recommendedActions: string[];
}

export function tierOf(score: number): Tier {
  if (score >= 80) return "critical";
  if (score >= 60) return "high";
  if (score >= 40) return "medium";
  return "low";
}

type CommitmentLite = {
  personId: string | null;
  clientId: string | null;
  projectId: string | null;
  status: string;
  deadline: Date | null;
  priority: string;
  task: string;
};
type PersonLite = { id: string; name: string; role: string | null };
type ClientLite = { id: string; name: string };

async function gather() {
  const [persons, commitments, clients] = await Promise.all([
    prisma.person.findMany({ select: { id: true, name: true, role: true } }),
    prisma.commitment.findMany({
      select: {
        personId: true,
        clientId: true,
        projectId: true,
        status: true,
        deadline: true,
        priority: true,
        task: true,
      },
    }),
    prisma.client.findMany({ select: { id: true, name: true } }),
  ]);
  return { persons, commitments, clients };
}

function computeCard(
  p: PersonLite,
  commitments: CommitmentLite[],
  persons: PersonLite[],
  clientName: (id: string) => string,
): PersonCard {
  const theirs = commitments.filter((c) => c.personId === p.id);
  const total = theirs.length;
  const clientIds = Array.from(new Set(theirs.map((c) => c.clientId).filter((x): x is string => !!x)));

  let sole = 0;
  const clientDependencies: ClientDependency[] = clientIds
    .map((cid) => {
      const mine = theirs.filter((c) => c.clientId === cid).length;
      const sharedByOthers = commitments.some(
        (c) => c.clientId === cid && c.personId && c.personId !== p.id,
      );
      if (!sharedByOthers) sole++;
      return { client: clientName(cid), pct: total ? Math.round((mine / total) * 100) : 0, sole: !sharedByOthers };
    })
    .sort((a, b) => b.pct - a.pct);

  const open = theirs.filter((c) => isOpen(c.status)).length;

  // Dependents: distinct other people who share a client or project with them.
  const myClients = new Set(clientIds);
  const myProjects = new Set(theirs.map((c) => c.projectId).filter((x): x is string => !!x));
  const deps = new Set<string>();
  for (const c of commitments) {
    if (
      c.personId &&
      c.personId !== p.id &&
      ((c.clientId && myClients.has(c.clientId)) || (c.projectId && myProjects.has(c.projectId)))
    ) {
      deps.add(c.personId);
    }
  }
  const dependents = deps.size;

  const raw = sole * 22 + clientIds.length * 6 + open * 3 + dependents * 4 + (total > 0 ? 8 : 0);
  const score = Math.max(0, Math.min(100, Math.round(raw)));

  const backupCoverage = persons
    .filter((o) => o.id !== p.id)
    .map((o) => {
      const oClients = new Set(
        commitments.filter((c) => c.personId === o.id).map((c) => c.clientId).filter((x): x is string => !!x),
      );
      const overlap = clientIds.filter((cid) => oClients.has(cid)).length;
      return { name: o.name, coveragePct: clientIds.length ? Math.round((overlap / clientIds.length) * 100) : 0 };
    })
    .filter((b) => b.coveragePct > 0)
    .sort((a, b) => b.coveragePct - a.coveragePct)
    .slice(0, 3);

  const riskFactors: string[] = [];
  if (sole > 0) riskFactors.push(`Sole handler of ${sole} client${sole > 1 ? "s" : ""}`);
  if (open >= 6) riskFactors.push(`${open} open commitments (high load)`);
  if (dependents >= 3) riskFactors.push(`${dependents} people depend on them`);
  if (backupCoverage.length === 0 && clientIds.length > 0)
    riskFactors.push("No backup coverage for their clients");
  if (riskFactors.length === 0) riskFactors.push("Well distributed — low concentration risk");

  return {
    personId: p.id,
    name: p.name,
    role: p.role,
    irreplaceabilityScore: score,
    tier: tierOf(score),
    openCommitments: open,
    totalCommitments: total,
    dependents,
    clientDependencies: clientDependencies.slice(0, 5),
    backupCoverage,
    riskFactors,
  };
}

export async function getContinuityData(): Promise<ContinuityData> {
  const { persons, commitments, clients } = await gather();
  const clientName = (id: string) => clients.find((c) => c.id === id)?.name ?? "Unknown";
  const cards = persons
    .map((p) => computeCard(p, commitments, persons, clientName))
    .sort((a, b) => b.irreplaceabilityScore - a.irreplaceabilityScore);

  const scores = cards.map((c) => c.irreplaceabilityScore);
  const avg = scores.length ? scores.reduce((s, n) => s + n, 0) / scores.length : 0;
  const max = scores.length ? Math.max(...scores) : 0;
  const continuityScore = Math.round(Math.max(0, Math.min(100, 100 - (0.5 * max + 0.5 * avg))));

  return {
    continuityScore,
    totalPeople: cards.length,
    critical: cards.filter((c) => c.tier === "critical").length,
    high: cards.filter((c) => c.tier === "high").length,
    cards,
  };
}

export async function simulate(personId: string, days: number): Promise<SimulationReport> {
  const { persons, commitments, clients } = await gather();
  const invoices = await prisma.invoice.findMany({
    select: { clientId: true, amount: true, paidAmount: true, status: true },
  });
  const p = persons.find((x) => x.id === personId);
  if (!p) throw new Error("Person not found");
  const clientName = (id: string) => clients.find((c) => c.id === id)?.name ?? "Unknown";

  const theirs = commitments.filter((c) => c.personId === personId);
  const horizon = Date.now() + days * 86_400_000;

  const openClientIds = Array.from(
    new Set(theirs.filter((c) => isOpen(c.status)).map((c) => c.clientId).filter((x): x is string => !!x)),
  );
  const soleClientIds = openClientIds.filter(
    (cid) => !commitments.some((c) => c.clientId === cid && c.personId && c.personId !== personId),
  );

  const clientsAtRisk = soleClientIds.map((cid) => {
    const backups = persons.filter(
      (o) => o.id !== personId && commitments.some((c) => c.personId === o.id && c.clientId === cid),
    );
    return {
      client: clientName(cid),
      reason: `Only ${p.name} handles this client`,
      coverage: backups.length ? `${backups.map((b) => b.name).join(", ")} (partial)` : "No backup — uncovered",
    };
  });

  const atRiskC = theirs.filter(
    (c) =>
      isOpen(c.status) &&
      ((c.deadline && new Date(c.deadline).getTime() <= horizon) || (!c.deadline && c.priority === "high")),
  );
  const commitmentsAtRisk = atRiskC.map((c) => {
    const backups = c.clientId
      ? persons.filter((o) => o.id !== personId && commitments.some((x) => x.personId === o.id && x.clientId === c.clientId))
      : [];
    return {
      task: c.task,
      deadline: c.deadline ? new Date(c.deadline).toISOString() : null,
      priority: c.priority,
      coverage: backups.length ? `${backups[0].name} could cover` : "Unassigned",
    };
  });

  const revenueAtRisk = invoices
    .filter((inv) => inv.clientId && soleClientIds.includes(inv.clientId) && inv.status !== "paid")
    .reduce((s, inv) => s + (inv.amount - inv.paidAmount), 0);

  const highPrio = atRiskC.filter((c) => c.priority === "high").length;
  const impact: SimulationReport["impact"] =
    clientsAtRisk.length >= 2 || highPrio >= 2 ? "high" : clientsAtRisk.length >= 1 || atRiskC.length >= 3 ? "medium" : "low";

  const recommendedActions: string[] = [];
  for (const cr of clientsAtRisk.slice(0, 3))
    recommendedActions.push(`Document ${p.name}'s knowledge of ${cr.client} and introduce a backup now.`);
  if (atRiskC.length)
    recommendedActions.push(
      `Reassign or pre-extend ${atRiskC.length} of ${p.name}'s commitment${atRiskC.length > 1 ? "s" : ""} due in the next ${days} days.`,
    );
  if (recommendedActions.length === 0)
    recommendedActions.push(`${p.name} has solid coverage — no urgent continuity actions for a ${days}-day absence.`);

  return { person: p.name, days, impact, revenueAtRisk, clientsAtRisk, commitmentsAtRisk, recommendedActions };
}

/**
 * Phase 7.2 — Knowledge transfer. Turns a person's risk profile into concrete,
 * tracked handover commitments (real Commitment rows owned by that person).
 */
export async function generateTransferPlan(personId: string): Promise<{ created: number; tasks: string[] }> {
  const data = await getContinuityData();
  const card = data.cards.find((c) => c.personId === personId);
  if (!card) throw new Error("Person not found");

  const planned: { task: string; client: string | null }[] = [];
  for (const d of card.clientDependencies.filter((x) => x.sole)) {
    planned.push({ task: `Document ${card.name}'s knowledge & key contacts for ${d.client} (handover-ready)`, client: d.client });
  }
  if (card.backupCoverage.length === 0 && card.clientDependencies.length > 0) {
    planned.push({ task: `Identify and brief a backup for ${card.name}`, client: null });
  }
  if (card.openCommitments >= 6) {
    planned.push({ task: `Review and redistribute ${card.name}'s open commitments to reduce single-point load`, client: null });
  }
  if (planned.length === 0) {
    planned.push({ task: `Cross-train a teammate on ${card.name}'s core responsibilities`, client: null });
  }

  let created = 0;
  for (const t of planned) {
    await prisma.commitment.create({
      data: {
        owner: card.name,
        task: t.task,
        client: t.client,
        priority: "high",
        status: "open",
        sourceType: "manual",
      },
    });
    created++;
  }
  return { created, tasks: planned.map((t) => t.task) };
}
