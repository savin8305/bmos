import { prisma } from "./prisma";
import { daysOverdue, formatINR } from "./invoices";
import { isOverdue, isDueToday } from "./dates";
import { getRelationshipData } from "./relationships";
import { createApprovalRequest } from "./approval-engine";
import type { ActionType } from "./types";

/**
 * Phase 11 — Playbooks (automation recipes), single-tenant.
 *
 * Agents (Phase 5) can act, but there was no transparent, founder-runnable rule
 * layer: "when X happens, propose Y." A playbook is a deterministic scanner that
 * turns current business conditions into *proposed* actions. Nothing executes
 * automatically — running a playbook creates ApprovalRequest rows that flow
 * through the existing governance inbox. No new tables; matches are computed
 * live each call.
 */

export type PlaybookCategory = "collections" | "relationships" | "delivery" | "reminders";

export interface PlaybookMatch {
  key: string; // stable id for this match (entity-scoped)
  title: string;
  subtitle: string;
  reason: string;
  confidence: number; // 0-100
  payload: Record<string, unknown>;
}

export interface PlaybookDef {
  id: string;
  name: string;
  description: string;
  trigger: string;
  actionType: ActionType;
  category: PlaybookCategory;
}

export interface PlaybookWithMatches extends PlaybookDef {
  matches: PlaybookMatch[];
}

export const PLAYBOOKS: PlaybookDef[] = [
  {
    id: "overdue_invoice_followup",
    name: "Overdue invoice follow-up",
    description: "Draft a payment reminder for invoices that slipped past their due date.",
    trigger: "Invoice unpaid > 7 days past due",
    actionType: "send_email",
    category: "collections",
  },
  {
    id: "cold_account_checkin",
    name: "Cold account check-in",
    description: "Re-open the conversation with accounts you've lost touch with.",
    trigger: "Client cold / silent > 21 days and not churned",
    actionType: "send_email",
    category: "relationships",
  },
  {
    id: "stale_commitment_nudge",
    name: "Stale commitment nudge",
    description: "Create a follow-up task for commitments that are overdue or drifting without a deadline.",
    trigger: "Commitment overdue, or open > 10 days with no deadline",
    actionType: "create_task",
    category: "delivery",
  },
  {
    id: "due_today_reminder",
    name: "Due-today reminder",
    description: "Remind owners of commitments that are due today before they slip.",
    trigger: "Open commitment due today",
    actionType: "send_whatsapp_message",
    category: "reminders",
  },
];

const CAP = 25;

async function matchOverdueInvoices(): Promise<PlaybookMatch[]> {
  const invoices = await prisma.invoice.findMany({
    where: { status: { in: ["unpaid", "partial"] } },
  });
  const now = new Date();
  return invoices
    .map((inv) => ({ inv, od: daysOverdue(inv, now) }))
    .filter(({ od }) => od > 7)
    .sort((a, b) => b.od - a.od)
    .slice(0, CAP)
    .map(({ inv, od }) => {
      const balance = Math.max(0, inv.amount - inv.paidAmount);
      return {
        key: `inv:${inv.id}`,
        title: `${inv.clientName} — ${inv.invoiceNumber}`,
        subtitle: `${formatINR(balance)} · ${od} days overdue`,
        reason: `Invoice ${inv.invoiceNumber} for ${formatINR(balance)} is ${od} days past due${
          inv.followUpCount > 0 ? ` (${inv.followUpCount} prior follow-ups)` : ""
        }.`,
        confidence: Math.min(95, 55 + od),
        payload: {
          invoiceId: inv.id,
          clientName: inv.clientName,
          amount: balance,
          subject: `Payment reminder: invoice ${inv.invoiceNumber}`,
          draft: `Hi ${inv.clientName}, a quick reminder that invoice ${inv.invoiceNumber} for ${formatINR(
            balance,
          )} is now ${od} days past due. Could you let us know the expected payment date? Thank you!`,
        },
      };
    });
}

async function matchColdAccounts(): Promise<PlaybookMatch[]> {
  const { accounts } = await getRelationshipData();
  return accounts
    .filter(
      (a) =>
        a.status !== "churned" &&
        (a.temperature === "cold" || (a.temperature === "cooling" && a.trend === "down")) &&
        (a.daysSinceTouch == null || a.daysSinceTouch > 21),
    )
    .slice(0, CAP)
    .map((a) => ({
      key: `client:${a.clientId}`,
      title: a.name,
      subtitle:
        a.daysSinceTouch == null
          ? "No tracked contact yet"
          : `Silent ${a.daysSinceTouch} days · warmth ${a.warmth}`,
      reason: a.signals.join("; ") || "Relationship cooling.",
      confidence: Math.min(90, 100 - a.warmth),
      payload: {
        clientId: a.clientId,
        clientName: a.name,
        subject: "Checking in",
        draft: `Hi ${a.name}, it's been a little while — wanted to check in and see how things are going on your side. Happy to jump on a quick call if useful.`,
      },
    }));
}

async function matchStaleCommitments(): Promise<PlaybookMatch[]> {
  const open = await prisma.commitment.findMany({
    where: { status: { in: ["open", "overdue"] } },
  });
  const now = Date.now();
  const TEN_DAYS = 10 * 24 * 60 * 60 * 1000;
  return open
    .filter((c) => {
      const overdue = isOverdue(c.deadline, c.status);
      const driftingNoDeadline = !c.deadline && now - c.createdAt.getTime() > TEN_DAYS;
      return overdue || driftingNoDeadline;
    })
    .slice(0, CAP)
    .map((c) => {
      const overdue = isOverdue(c.deadline, c.status);
      return {
        key: `commit:${c.id}`,
        title: c.task.length > 70 ? `${c.task.slice(0, 70)}…` : c.task,
        subtitle: `${c.owner}${c.client ? ` · ${c.client}` : ""} · ${overdue ? "overdue" : "no deadline"}`,
        reason: overdue
          ? "Commitment is overdue and still open."
          : "Open for over 10 days with no deadline set.",
        confidence: overdue ? 80 : 60,
        payload: {
          commitmentId: c.id,
          owner: c.owner,
          task: `Follow up on: ${c.task}`,
          note: overdue ? "Original commitment is overdue." : "Drifting without a deadline.",
        },
      };
    });
}

async function matchDueToday(): Promise<PlaybookMatch[]> {
  const open = await prisma.commitment.findMany({
    where: { status: { in: ["open", "overdue"] } },
  });
  return open
    .filter((c) => isDueToday(c.deadline))
    .slice(0, CAP)
    .map((c) => ({
      key: `due:${c.id}`,
      title: c.task.length > 70 ? `${c.task.slice(0, 70)}…` : c.task,
      subtitle: `${c.owner}${c.client ? ` · ${c.client}` : ""} · due today`,
      reason: "Open commitment is due today.",
      confidence: 75,
      payload: {
        commitmentId: c.id,
        owner: c.owner,
        message: `Reminder: "${c.task}" is due today.`,
      },
    }));
}

async function matchesFor(playbookId: string): Promise<PlaybookMatch[]> {
  switch (playbookId) {
    case "overdue_invoice_followup":
      return matchOverdueInvoices();
    case "cold_account_checkin":
      return matchColdAccounts();
    case "stale_commitment_nudge":
      return matchStaleCommitments();
    case "due_today_reminder":
      return matchDueToday();
    default:
      return [];
  }
}

export interface PlaybookReport {
  generatedAt: string;
  totalMatches: number;
  playbooks: PlaybookWithMatches[];
}

/** Evaluate every playbook against current data (read-only — proposes nothing). */
export async function evaluatePlaybooks(): Promise<PlaybookReport> {
  const playbooks: PlaybookWithMatches[] = [];
  for (const def of PLAYBOOKS) {
    const matches = await matchesFor(def.id).catch((err) => {
      console.error(`[playbooks] ${def.id} scan failed:`, err);
      return [] as PlaybookMatch[];
    });
    playbooks.push({ ...def, matches });
  }
  return {
    generatedAt: new Date().toISOString(),
    totalMatches: playbooks.reduce((s, p) => s + p.matches.length, 0),
    playbooks,
  };
}

/**
 * Run a playbook: create an ApprovalRequest for each selected match (or all
 * current matches if no keys are given). Returns how many proposals were created.
 */
export async function runPlaybook(
  playbookId: string,
  matchKeys?: string[],
): Promise<{ created: number; playbook: string }> {
  const def = PLAYBOOKS.find((p) => p.id === playbookId);
  if (!def) throw new Error("Unknown playbook.");

  const all = await matchesFor(playbookId);
  const selected =
    matchKeys && matchKeys.length ? all.filter((m) => matchKeys.includes(m.key)) : all;

  let created = 0;
  for (const m of selected) {
    await createApprovalRequest({
      requestedBy: `playbook:${playbookId}`,
      actionType: def.actionType,
      actionPayload: m.payload,
      reason: `[${def.name}] ${m.reason}`,
      confidenceScore: m.confidence,
    });
    created++;
  }
  return { created, playbook: def.name };
}
