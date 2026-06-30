import { prisma } from "./prisma";
import { isOverdue } from "./dates";

/**
 * Phase 12 — Strategic Alignment (single-tenant, computed live).
 *
 * The OS tracked thousands of individual commitments but had no layer that asked
 * "are we making progress on the things that matter?" This treats each active
 * Project as a strategic objective and derives progress, momentum, revenue tied,
 * and drift from the commitments + invoices already linked to it. No new tables —
 * objectives are just a strategic *view* over existing projects.
 */

const DAY = 24 * 60 * 60 * 1000;

export type ObjectiveHealth = "on_track" | "watch" | "at_risk";
export type Momentum = "up" | "down" | "flat";

export interface ObjectiveCard {
  projectId: string;
  name: string;
  client: string | null;
  projectStatus: string;
  health: ObjectiveHealth;
  progress: number; // 0-100 (done / total commitments)
  totalCommitments: number;
  doneCommitments: number;
  openCommitments: number;
  overdueCommitments: number;
  owners: string[];
  revenueTied: number;
  momentum: Momentum;
  insight: string;
}

export interface AlignmentData {
  generatedAt: string;
  totalObjectives: number;
  onTrack: number;
  watch: number;
  atRisk: number;
  avgProgress: number;
  revenueTied: number;
  objectives: ObjectiveCard[];
}

export async function getStrategicAlignment(): Promise<AlignmentData> {
  const now = Date.now();
  const [projects, commitments, invoices] = await Promise.all([
    prisma.project.findMany({ include: { client: true } }),
    prisma.commitment.findMany({
      select: {
        projectId: true,
        project: true,
        clientId: true,
        client: true,
        owner: true,
        status: true,
        deadline: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.invoice.findMany({
      select: { clientId: true, clientName: true, amount: true },
    }),
  ]);

  const objectives: ObjectiveCard[] = projects
    .filter((p) => p.status !== "completed")
    .map((p) => {
      const clientName = p.client?.name ?? null;
      const mine = commitments.filter(
        (c) =>
          c.projectId === p.id ||
          (!!c.project && c.project.toLowerCase() === p.name.toLowerCase()),
      );

      const total = mine.length;
      const done = mine.filter((c) => c.status === "done").length;
      const open = mine.filter((c) => c.status === "open" || c.status === "overdue").length;
      const overdue = mine.filter((c) => isOverdue(c.deadline, c.status)).length;
      const progress = total ? Math.round((done / total) * 100) : 0;
      const owners = Array.from(new Set(mine.map((c) => c.owner))).slice(0, 8);

      const revenueTied = invoices
        .filter(
          (i) =>
            (p.clientId && i.clientId === p.clientId) ||
            (!!clientName && i.clientName.toLowerCase() === clientName.toLowerCase()),
        )
        .reduce((s, i) => s + i.amount, 0);

      // Momentum: commitment activity in the last 30d vs the prior 30d.
      const activity = (fromDaysAgo: number, toDaysAgo: number) =>
        mine.filter((c) => {
          const age = (now - c.updatedAt.getTime()) / DAY;
          return age >= toDaysAgo && age < fromDaysAgo;
        }).length;
      const recent = activity(30, 0);
      const prior = activity(60, 30);
      const momentum: Momentum = recent > prior ? "up" : recent < prior ? "down" : "flat";

      // Health.
      let health: ObjectiveHealth = "on_track";
      if (
        p.status === "at-risk" ||
        p.status === "delayed" ||
        (overdue > 0 && progress < 60) ||
        (momentum === "down" && progress < 50)
      ) {
        health = "at_risk";
      } else if (overdue > 0 || (momentum === "flat" && progress < 70) || open > done) {
        health = "watch";
      }

      let insight: string;
      if (total === 0) {
        insight = "No commitments tracked against this objective yet — link work to make it measurable.";
        health = "watch";
      } else if (health === "at_risk") {
        insight = `At risk: ${progress}% done${overdue ? `, ${overdue} overdue` : ""}${
          momentum === "down" ? ", momentum slowing" : ""
        }.`;
      } else if (health === "watch") {
        insight = `Worth watching: ${open} open of ${total}${overdue ? `, ${overdue} overdue` : ""}.`;
      } else {
        insight = `On track: ${progress}% complete${momentum === "up" ? ", momentum building" : ""}.`;
      }

      return {
        projectId: p.id,
        name: p.name,
        client: clientName,
        projectStatus: p.status,
        health,
        progress,
        totalCommitments: total,
        doneCommitments: done,
        openCommitments: open,
        overdueCommitments: overdue,
        owners,
        revenueTied: Math.round(revenueTied),
        momentum,
        insight,
      };
    });

  // Most at-risk first, then by revenue tied.
  const order: Record<ObjectiveHealth, number> = { at_risk: 0, watch: 1, on_track: 2 };
  objectives.sort(
    (a, b) => order[a.health] - order[b.health] || b.revenueTied - a.revenueTied,
  );

  const onTrack = objectives.filter((o) => o.health === "on_track").length;
  const watch = objectives.filter((o) => o.health === "watch").length;
  const atRisk = objectives.filter((o) => o.health === "at_risk").length;
  const avgProgress = objectives.length
    ? Math.round(objectives.reduce((s, o) => s + o.progress, 0) / objectives.length)
    : 0;
  const revenueTied = objectives.reduce((s, o) => s + o.revenueTied, 0);

  return {
    generatedAt: new Date().toISOString(),
    totalObjectives: objectives.length,
    onTrack,
    watch,
    atRisk,
    avgProgress,
    revenueTied,
    objectives,
  };
}
