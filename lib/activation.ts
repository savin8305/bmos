import { prisma } from "./prisma";

/**
 * Progressive disclosure — "Calm Start" (computed live, no new tables).
 *
 * The whole product (18+ modules) is overwhelming at first contact, which is the
 * #1 reason an SME owner abandons a tool like this. So we reveal the OS in tiers
 * based on how much real data exists:
 *
 *   stage / unlockedTier 0  — fresh account: show only the essentials + a
 *                             getting-started checklist. The other modules stay
 *                             hidden until they'd actually have something to show.
 *   stage / unlockedTier 1  — there's data flowing: unlock core ops (mission
 *                             control, meetings, clients, graph, revenue…).
 *   stage / unlockedTier 2  — the business is established: reveal the full
 *                             intelligence / agents / governance suite.
 *
 * The user can always flip "Show all features" in the sidebar to override this —
 * progressive disclosure hides complexity, it never blocks access. Plan-based
 * gating (lib/plans.ts) is a separate, orthogonal concern.
 */

export type ActivationStage = 0 | 1 | 2;

export interface ChecklistStep {
  id: string;
  label: string;
  hint: string;
  href: string;
  cta: string;
  done: boolean;
}

export interface ActivationData {
  generatedAt: string;
  stage: ActivationStage;
  stageName: string;
  unlockedTier: 0 | 1 | 2;
  counts: {
    commitments: number;
    clients: number;
    invoices: number;
    meetings: number;
    integrations: number;
    projects: number;
  };
  checklist: ChecklistStep[];
  completedSteps: number;
  totalSteps: number;
  /** The first three steps are the core loop — once done, onboarding can recede. */
  allEssentialDone: boolean;
  nextStep: ChecklistStep | null;
}

export async function getActivationData(): Promise<ActivationData> {
  const [commitments, clients, invoices, meetings, integrations, projects] = await Promise.all([
    prisma.commitment.count().catch(() => 0),
    prisma.client.count().catch(() => 0),
    prisma.invoice.count().catch(() => 0),
    prisma.meeting.count().catch(() => 0),
    prisma.integration.count({ where: { active: true } }).catch(() => 0),
    prisma.project.count().catch(() => 0),
  ]);

  const counts = { commitments, clients, invoices, meetings, integrations, projects };

  // Tier gating uses only tenant-scoped signals. (Integration is shared infra
  // until Stage 2b, so it must NOT influence a fresh tenant's stage — see
  // lib/tenant.ts.)
  const hasAnyData = commitments > 0 || meetings > 0 || clients > 0;
  const isEstablished = commitments >= 8 || clients >= 3 || invoices >= 1 || meetings >= 2;

  const unlockedTier: 0 | 1 | 2 = isEstablished ? 2 : hasAnyData ? 1 : 0;
  const stage = unlockedTier;
  const stageName =
    stage === 0 ? "Getting started" : stage === 1 ? "Finding your rhythm" : "Established";

  const checklist: ChecklistStep[] = [
    {
      id: "capture",
      label: "Capture your first conversation",
      hint: "Paste a call note, email or chat — the OS pulls out every promise automatically.",
      href: "/ingest",
      cta: "Paste notes",
      done: commitments > 0,
    },
    {
      id: "track",
      label: "Track a few commitments",
      hint: "Reach 3 tracked promises and your daily priorities come alive.",
      href: "/dashboard",
      cta: "Open dashboard",
      done: commitments >= 3,
    },
    {
      id: "connect",
      label: "Connect a channel",
      hint: "Link Gmail, WhatsApp or Slack so nothing has to be copy-pasted again.",
      href: "/settings?tab=integrations",
      cta: "Connect",
      done: integrations > 0,
    },
    {
      id: "clients",
      label: "Add your clients",
      hint: "Tie promises to clients to unlock relationship and revenue intelligence.",
      href: "/clients",
      cta: "Add clients",
      done: clients > 0,
    },
    {
      id: "meeting",
      label: "Capture a meeting",
      hint: "Drop in a transcript or summary — decisions become tracked action items.",
      href: "/meetings",
      cta: "Add meeting",
      done: meetings > 0,
    },
  ];

  const completedSteps = checklist.filter((s) => s.done).length;
  const totalSteps = checklist.length;
  const allEssentialDone = checklist.slice(0, 3).every((s) => s.done);
  const nextStep = checklist.find((s) => !s.done) ?? null;

  return {
    generatedAt: new Date().toISOString(),
    stage,
    stageName,
    unlockedTier,
    counts,
    checklist,
    completedSteps,
    totalSteps,
    allEssentialDone,
    nextStep,
  };
}
