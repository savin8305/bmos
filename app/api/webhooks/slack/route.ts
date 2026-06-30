import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { processSlack } from "@/lib/slack";
import { getMetadata, resolveBusinessIdForSlackTeam } from "@/lib/integrations";
import { runWithBusiness } from "@/lib/tenant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Verify Slack's request signature (v0 HMAC-SHA256). */
function verifySignature(raw: string, timestamp: string | null, signature: string | null): boolean {
  const secret = process.env.SLACK_SIGNING_SECRET;
  if (!secret) return false;
  if (!timestamp || !signature) return false;
  // Reject requests older than 5 minutes (replay protection).
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;

  const base = `v0:${timestamp}:${raw}`;
  const computed = "v0=" + crypto.createHmac("sha256", secret).update(base).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(computed), Buffer.from(signature));
  } catch {
    return false;
  }
}

/** POST /api/webhooks/slack — Slack Events API (url_verification + message events). */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const timestamp = req.headers.get("x-slack-request-timestamp");
  const signature = req.headers.get("x-slack-signature");

  if (!verifySignature(raw, timestamp, signature)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let payload: any;
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  // Slack URL verification handshake.
  if (payload.type === "url_verification") {
    return NextResponse.json({ challenge: payload.challenge });
  }

  if (payload.type === "event_callback") {
    const event = payload.event;
    if (
      event?.type === "message" &&
      event.text &&
      !event.bot_id &&
      !event.subtype &&
      String(event.text).trim().split(/\s+/).length >= 3
    ) {
      // Identify which tenant owns this Slack workspace, then do all ingestion
      // inside that business context so the data is isolated to it.
      const teamId = String(payload.team_id ?? "");
      const businessId = teamId ? await resolveBusinessIdForSlackTeam(teamId) : null;
      if (businessId) {
        await runWithBusiness(businessId, async () => {
          const meta = await getMetadata("slack"); // scoped to this tenant
          const channel = (meta.channels ?? []).find((c) => c.id === event.channel);
          if (channel?.monitored) {
            const slackId = `${event.channel}:${event.ts}`;
            const exists = await prisma.slackMessage.findUnique({ where: { slackId } });
            if (!exists) {
              await prisma.slackMessage.create({
                data: {
                  slackId,
                  channel: channel.name,
                  user: event.user ?? "unknown",
                  text: String(event.text),
                  timestamp: new Date(parseFloat(event.ts) * 1000),
                },
              });
              // Real-time extraction (best-effort; don't block the ack). Runs in
              // this tenant's context (captured by AsyncLocalStorage).
              processSlack(5).catch((e) => console.error("[webhook/slack] process failed:", e));
            }
          }
        });
      }
    }
  }

  return NextResponse.json({ ok: true });
}
