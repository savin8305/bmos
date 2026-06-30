/**
 * CRM Sync Agent — proposes CRM/ERP updates when local state changes.
 *
 * The app has no live Zoho/Salesforce deal link in its schema, so the payload
 * describes the intended external update; execution simulates it (and updates any
 * local mirror) until a real CRM integration exists. Single-tenant approximation.
 */

import { prisma } from "@/lib/prisma";
import { propose } from "./shared";
import type { AgentDefinition, AgentRunContext, AgentRunOutcome } from "./types";

const STAGE_HINT = /\b(proposal|quote|quotation|contract|demo|pitch|sow|estimate)\b/i;

async function run(ctx: AgentRunContext): Promise<AgentRunOutcome> {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  let proposed = 0;
  let skipped = 0;
  const details: string[] = [];

  // 1. Commitments recently completed that map to a CRM stage change.
  const doneCommitments = await prisma.commitment.findMany({
    where: { status: "done", updatedAt: { gte: since }, client: { not: null } },
    orderBy: { updatedAt: "desc" },
    take: 20,
  });
  for (const c of doneCommitments.filter((c) => STAGE_HINT.test(c.task))) {
    const stage = STAGE_HINT.exec(c.task)?.[0]?.toLowerCase() ?? "update";
    const result = await propose(ctx, {
      actionType: "update_crm_field",
      payload: {
        entity: "deal",
        client: c.client,
        field: "stage",
        value: `${stage} sent`,
        commitmentId: c.id,
      },
      reason: `Commitment "${c.task}" for ${c.client} was completed — the CRM deal stage likely needs updating.`,
      dedupeKey: `crm:commitment:${c.id}`,
      confidenceScore: 70,
    });
    result === "proposed" ? proposed++ : skipped++;
    details.push(`deal/${c.client}: ${result}`);
  }

  // 2. Invoices recently marked paid → reflect payment status in the CRM/ERP.
  const paidInvoices = await prisma.invoice.findMany({
    where: { status: "paid", paidDate: { gte: since } },
    orderBy: { paidDate: "desc" },
    take: 20,
  });
  for (const inv of paidInvoices) {
    const result = await propose(ctx, {
      actionType: "update_crm_field",
      payload: {
        entity: "invoice",
        invoiceId: inv.id,
        client: inv.clientName,
        field: "payment_status",
        value: "paid",
      },
      reason: `Invoice ${inv.invoiceNumber} (${inv.clientName}) was marked paid — sync payment status to the CRM/ERP.`,
      dedupeKey: `crm:invoice:${inv.id}`,
      confidenceScore: 85,
    });
    result === "proposed" ? proposed++ : skipped++;
    details.push(`invoice/${inv.invoiceNumber}: ${result}`);
  }

  return { proposed, skipped, details };
}

export const crmSyncAgent: AgentDefinition = {
  id: "crm_sync_agent",
  name: "CRM Sync Agent",
  description: "Keeps the CRM/ERP in sync when commitments complete or invoices get paid.",
  icon: "RefreshCw",
  example: 'Update Zoho deal "Project Phoenix" to stage "Proposal sent".',
  triggers: [
    { type: "event", config: { event: "commitment.status_changed" }, description: "When a commitment is completed" },
    { type: "event", config: { event: "invoice.status_changed" }, description: "When an invoice is paid" },
  ],
  actions: [{ type: "update_crm_field", requiresApproval: true }],
  defaultEnabled: false,
  run,
};
