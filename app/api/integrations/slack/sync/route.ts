import { NextResponse } from "next/server";
import { syncSlack } from "@/lib/slack";
import { getIntegration, getMetadata, disconnectIntegration } from "@/lib/integrations";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** POST /api/integrations/slack/sync — pull recent messages from monitored channels. */
export async function POST() {
  if (!(await getIntegration("slack"))) {
    return NextResponse.json({ error: "Slack is not connected." }, { status: 409 });
  }
  try {
    const result = await syncSlack();
    return NextResponse.json(result);
  } catch (err) {
    console.error("[slack/sync] failed:", err);
    return NextResponse.json({ error: "Slack sync failed." }, { status: 502 });
  }
}

/** GET /api/integrations/slack/sync — status. */
export async function GET() {
  if (!(await getIntegration("slack"))) {
    return NextResponse.json({ connected: false });
  }
  const meta = await getMetadata("slack");
  const [total, pending] = await Promise.all([
    prisma.slackMessage.count(),
    prisma.slackMessage.count({ where: { processed: false } }),
  ]);
  return NextResponse.json({
    connected: true,
    workspace: meta.workspace ?? null,
    lastSyncedAt: meta.lastSyncedAt ?? null,
    monitoredChannels: (meta.channels ?? []).filter((c) => c.monitored).length,
    totalChannels: (meta.channels ?? []).length,
    totalMessages: total,
    pending,
    commitmentsFound: meta.commitmentsFound ?? 0,
  });
}

/** DELETE /api/integrations/slack/sync — disconnect Slack. */
export async function DELETE() {
  await disconnectIntegration("slack");
  return NextResponse.json({ ok: true });
}
