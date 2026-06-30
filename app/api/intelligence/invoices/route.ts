import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAnthropic, MODEL, hasApiKey } from "@/lib/anthropic";
import { parseJsonArray } from "@/lib/extract";
import { computeInvoiceRisk, daysOverdue, effectiveInvoiceStatus, formatINR } from "@/lib/invoices";
import { todayLabel } from "@/lib/dates";
import type { CollectionInsight } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const URGENCIES = ["critical", "high", "medium", "low"];

function normalizeInsight(raw: unknown, validIds: Set<string>): CollectionInsight | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const invoiceId = String(r.invoiceId ?? "");
  if (!validIds.has(invoiceId)) return null;
  const urgency = String(r.urgency ?? "medium").toLowerCase();
  return {
    invoiceId,
    urgency: (URGENCIES.includes(urgency) ? urgency : "medium") as CollectionInsight["urgency"],
    suggestedAction: String(r.suggestedAction ?? ""),
    messageTemplate: String(r.messageTemplate ?? ""),
    escalationNeeded: Boolean(r.escalationNeeded),
    reasoning: String(r.reasoning ?? ""),
  };
}

/**
 * GET /api/intelligence/invoices
 * Recomputes risk scores for open invoices, persists them, and (when an API
 * key is set) asks Claude for a collection strategy on the highest-risk ones.
 */
export async function GET() {
  try {
    const all = await prisma.invoice.findMany();

    // Per-client payment history flags.
    const byClient = new Map<string, typeof all>();
    for (const inv of all) {
      const key = (inv.clientId ?? inv.clientName).toLowerCase();
      const arr = byClient.get(key) ?? [];
      arr.push(inv);
      byClient.set(key, arr);
    }
    const clientFlags = (inv: (typeof all)[number]) => {
      const key = (inv.clientId ?? inv.clientName).toLowerCase();
      const theirs = byClient.get(key) ?? [];
      const paid = theirs.filter((i) => i.status === "paid");
      const hadLate =
        theirs.some((i) => i.paidDate && i.paidDate > i.dueDate) ||
        theirs.some((i) => effectiveInvoiceStatus(i) === "overdue" && i.id !== inv.id);
      const goodHistory = paid.length > 0 && !hadLate;
      return { clientHadLate: hadLate, clientGoodHistory: goodHistory };
    };

    // Score + persist open invoices.
    const open = all.filter((i) => ["unpaid", "partial", "overdue"].includes(i.status));
    const scored = [];
    for (const inv of open) {
      const { score, reason } = computeInvoiceRisk(inv, clientFlags(inv));
      if (score !== inv.riskScore || reason !== inv.riskReason) {
        await prisma.invoice.update({ where: { id: inv.id }, data: { riskScore: score, riskReason: reason } });
      }
      scored.push({ ...inv, riskScore: score, riskReason: reason });
    }
    scored.sort((a, b) => b.riskScore - a.riskScore);

    // AI collection strategy for the highest-risk invoices.
    let insights: CollectionInsight[] = [];
    const highRisk = scored.filter((i) => i.riskScore >= 60).slice(0, 10);
    if (highRisk.length > 0 && hasApiKey()) {
      const payload = highRisk.map((i) => ({
        invoiceId: i.id,
        client: i.clientName,
        amount: formatINR(i.amount, i.currency),
        daysOverdue: daysOverdue(i),
        followUpCount: i.followUpCount,
        status: effectiveInvoiceStatus(i),
      }));
      const system = `You are a business finance advisor. For each overdue invoice, suggest a specific, professional follow-up action and a ready-to-send message. Be firmer as days-overdue and follow-up-count rise. Today is ${todayLabel()}.

Return ONLY a JSON array, one object per invoice:
{
  "invoiceId": "...",
  "urgency": "critical | high | medium | low",
  "suggestedAction": "specific action (call, WhatsApp reminder, formal notice, etc.)",
  "messageTemplate": "a short follow-up message to send the client",
  "escalationNeeded": true/false,
  "reasoning": "why this approach"
}
No text before or after the array.`;
      try {
        const anthropic = getAnthropic();
        const message = await anthropic.messages.create({
          model: MODEL,
          max_tokens: 2048,
          system,
          messages: [{ role: "user", content: JSON.stringify(payload) }],
        });
        const raw = message.content.map((b) => (b.type === "text" ? b.text : "")).join("");
        const validIds = new Set(highRisk.map((i) => i.id));
        insights = parseJsonArray(raw)
          .map((x) => normalizeInsight(x, validIds))
          .filter((x): x is CollectionInsight => x !== null);
      } catch (err) {
        console.error("[intelligence/invoices] AI failed:", err);
      }
    }

    return NextResponse.json({ invoices: scored, insights });
  } catch (err) {
    console.error("[intelligence/invoices] failed:", err);
    return NextResponse.json({ error: "Invoice intelligence failed.", invoices: [], insights: [] }, { status: 500 });
  }
}
