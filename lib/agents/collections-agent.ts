/** Collections Agent — drafts payment reminders for overdue, high-risk invoices. */

import { prisma } from "@/lib/prisma";
import { propose, draftJSON } from "./shared";
import type { AgentDefinition, AgentRunContext, AgentRunOutcome } from "./types";

const DEFAULT_OVERDUE_DAYS = 5;

function systemPrompt(business: string): string {
  return `You are a collections agent for ${business}. Draft a polite but firm payment reminder for an overdue invoice. Match the tone to how many times we've already followed up (1st reminder = gentle, 3rd+ = firmer).

Return ONLY a JSON object:
{ "channel": "whatsapp" | "email", "message": "the draft text", "tone": "gentle | neutral | firm" }
Keep WhatsApp messages short; emails may be a little longer. Do not invent payment links.`;
}

function fallbackMessage(clientName: string, amount: number, currency: string, daysOverdue: number): string {
  return `Hi ${clientName}, a friendly reminder that invoice for ${currency} ${amount.toLocaleString()} is now ${daysOverdue} days overdue. Could you share an update on the payment timeline? Thank you.`;
}

async function run(ctx: AgentRunContext): Promise<AgentRunOutcome> {
  const overdueDays = Number(ctx.config.overdueDays ?? DEFAULT_OVERDUE_DAYS);
  const cutoff = new Date(Date.now() - overdueDays * 24 * 60 * 60 * 1000);

  const invoices = await prisma.invoice.findMany({
    where: {
      riskScore: { gt: 50 },
      status: { notIn: ["paid", "written_off"] },
      OR: [{ lastFollowUp: null }, { lastFollowUp: { lt: cutoff } }],
    },
    orderBy: { riskScore: "desc" },
    take: 10,
  });

  let proposed = 0;
  let skipped = 0;
  const details: string[] = [];

  for (const inv of invoices) {
    const daysOverdue = Math.max(0, Math.floor((Date.now() - new Date(inv.dueDate).getTime()) / 86_400_000));
    const drafted = await draftJSON(
      systemPrompt(ctx.businessName),
      JSON.stringify({
        client: inv.clientName,
        amount: inv.amount,
        currency: inv.currency,
        daysOverdue,
        followUpCount: inv.followUpCount,
      }),
    );

    const channel = drafted?.channel === "email" ? "email" : "whatsapp";
    const message = String(drafted?.message ?? fallbackMessage(inv.clientName, inv.amount, inv.currency, daysOverdue));
    const tone = String(drafted?.tone ?? (inv.followUpCount >= 2 ? "firm" : "gentle"));
    const actionType = channel === "email" ? "send_email" : "send_whatsapp_message";

    const payload =
      channel === "email"
        ? {
            invoiceId: inv.id,
            clientName: inv.clientName,
            amount: inv.amount,
            channel,
            subject: `Payment reminder — invoice ${inv.invoiceNumber}`,
            body: message,
            tone,
          }
        : { invoiceId: inv.id, clientName: inv.clientName, amount: inv.amount, channel, message, tone };

    const reason = `Invoice ${inv.invoiceNumber} (${inv.clientName}) is ${daysOverdue} days overdue, risk ${inv.riskScore}/100; ${
      inv.lastFollowUp ? `last follow-up was over ${overdueDays} days ago` : "no follow-up sent yet"
    }.`;

    const confidence = Math.min(95, 55 + Math.round(inv.riskScore / 2));
    const result = await propose(ctx, {
      actionType,
      payload,
      reason,
      dedupeKey: `collections:${inv.id}`,
      confidenceScore: confidence,
    });
    result === "proposed" ? proposed++ : skipped++;
    details.push(`${inv.clientName} (${inv.invoiceNumber}): ${result}`);
  }

  return { proposed, skipped, details };
}

export const collectionsAgent: AgentDefinition = {
  id: "collections_agent",
  name: "Collections Agent",
  description: "Drafts and (with approval) sends payment reminders for overdue, high-risk invoices.",
  icon: "Wallet",
  example: 'Send a WhatsApp reminder to Acme Corp for ₹85,000 overdue by 15 days.',
  triggers: [
    { type: "schedule", config: { cron: "0 9 * * *" }, description: "Daily at 9 AM" },
    { type: "event", config: { event: "invoice.overdue" }, description: "When an invoice becomes overdue" },
  ],
  actions: [
    { type: "send_whatsapp_message", requiresApproval: true },
    { type: "send_email", requiresApproval: true },
  ],
  defaultEnabled: false,
  run,
};
