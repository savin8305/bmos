import { NextRequest, NextResponse } from "next/server";
import {
  composeOverdueAlert,
  composeBriefing,
  composeAtRiskClients,
  dispatch,
  hasResend,
  hasWhatsApp,
} from "@/lib/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type NotificationType = "overdue_alert" | "morning_briefing" | "at_risk_client";

/** POST /api/notifications/send — send a notification via email / WhatsApp. */
export async function POST(req: NextRequest) {
  let body: { type?: NotificationType; channels?: { email?: boolean; whatsapp?: boolean } };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const type = body.type;
  if (!type) return NextResponse.json({ error: "type is required." }, { status: 400 });

  if (!hasResend() && !hasWhatsApp()) {
    return NextResponse.json(
      { error: "No notification channel configured. Set RESEND_API_KEY or WhatsApp credentials." },
      { status: 503 },
    );
  }

  try {
    let composed: { subject: string; text: string };
    if (type === "overdue_alert") composed = await composeOverdueAlert();
    else if (type === "morning_briefing") composed = await composeBriefing();
    else if (type === "at_risk_client") composed = await composeAtRiskClients();
    else return NextResponse.json({ error: `Unknown type: ${type}` }, { status: 400 });

    const sent = await dispatch(composed.subject, composed.text, body.channels);
    return NextResponse.json({ type, subject: composed.subject, sent });
  } catch (err) {
    console.error("[notifications/send] failed:", err);
    return NextResponse.json({ error: "Failed to send notification." }, { status: 502 });
  }
}
