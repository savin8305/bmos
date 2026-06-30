import { Resend } from "resend";
import { prisma } from "./prisma";
import { generateBriefing } from "./briefing";
import { isOverdue } from "./dates";

/** Notification channels: email (Resend) + WhatsApp (WATI or Twilio). */

export function hasResend(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.NOTIFICATION_EMAIL);
}
export function hasWati(): boolean {
  return Boolean(process.env.WATI_API_KEY && process.env.WATI_API_ENDPOINT && process.env.NOTIFICATION_WHATSAPP);
}
export function hasTwilio(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_WHATSAPP_FROM &&
      process.env.NOTIFICATION_WHATSAPP,
  );
}
export function hasWhatsApp(): boolean {
  return hasWati() || hasTwilio();
}

export async function sendEmail(subject: string, text: string): Promise<boolean> {
  if (!hasResend()) return false;
  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({
      from: process.env.RESEND_FROM || "BizMemory <onboarding@resend.dev>",
      to: process.env.NOTIFICATION_EMAIL!,
      subject,
      text,
    });
    return true;
  } catch (err) {
    console.error("[notify] email failed:", err);
    return false;
  }
}

export async function sendWhatsApp(text: string): Promise<boolean> {
  const to = process.env.NOTIFICATION_WHATSAPP;
  if (!to) return false;
  try {
    if (hasTwilio()) {
      const sid = process.env.TWILIO_ACCOUNT_SID!;
      const auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64");
      const body = new URLSearchParams({
        From: `whatsapp:${process.env.TWILIO_WHATSAPP_FROM}`,
        To: `whatsapp:${to}`,
        Body: text.slice(0, 1500),
      });
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: "POST",
        headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
        body,
      });
      return res.ok;
    }
    if (hasWati()) {
      const res = await fetch(
        `${process.env.WATI_API_ENDPOINT}/api/v1/sendSessionMessage/${encodeURIComponent(to)}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.WATI_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ messageText: text.slice(0, 1500) }),
        },
      );
      return res.ok;
    }
  } catch (err) {
    console.error("[notify] whatsapp failed:", err);
  }
  return false;
}

/** Send to whichever channels are configured. */
export async function dispatch(
  subject: string,
  text: string,
  channels: { email?: boolean; whatsapp?: boolean } = { email: true, whatsapp: true },
): Promise<{ email: boolean; whatsapp: boolean }> {
  const [email, whatsapp] = await Promise.all([
    channels.email ? sendEmail(subject, text) : Promise.resolve(false),
    channels.whatsapp ? sendWhatsApp(`*${subject}*\n\n${text}`) : Promise.resolve(false),
  ]);
  return { email, whatsapp };
}

// --- message composers ------------------------------------------------------

export async function composeOverdueAlert(): Promise<{ subject: string; text: string; count: number }> {
  const commitments = await prisma.commitment.findMany({ orderBy: { deadline: "asc" } });
  const overdue = commitments.filter((c) => isOverdue(c.deadline, c.status));
  const text = overdue.length
    ? overdue.map((c) => `• ${c.owner}: ${c.task}${c.client ? ` (${c.client})` : ""}`).join("\n")
    : "No overdue commitments. 🎉";
  return { subject: `⚠️ ${overdue.length} overdue commitment(s)`, text, count: overdue.length };
}

export async function composeBriefing(): Promise<{ subject: string; text: string }> {
  const { date, briefing } = await generateBriefing();
  return { subject: `Your morning briefing — ${date}`, text: briefing };
}

export async function composeAtRiskClients(): Promise<{ subject: string; text: string; count: number }> {
  const clients = await prisma.client.findMany({ where: { riskScore: { gte: 60 } }, orderBy: { riskScore: "desc" } });
  const text = clients.length
    ? clients.map((c) => `• ${c.name} — risk ${c.riskScore}/100 (${c.status})`).join("\n")
    : "No clients are currently at risk.";
  return { subject: `🚩 ${clients.length} client(s) at risk`, text, count: clients.length };
}
