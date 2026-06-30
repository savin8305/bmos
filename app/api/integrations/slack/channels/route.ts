import { NextRequest, NextResponse } from "next/server";
import { listSlackChannels, setChannelMonitored } from "@/lib/slack";
import { getIntegration } from "@/lib/integrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/integrations/slack/channels — channels with monitoring status. */
export async function GET() {
  if (!(await getIntegration("slack"))) {
    return NextResponse.json({ connected: false, channels: [] });
  }
  try {
    const channels = await listSlackChannels();
    return NextResponse.json({ connected: true, channels });
  } catch (err) {
    console.error("[slack/channels] failed:", err);
    return NextResponse.json({ error: "Could not list channels." }, { status: 502 });
  }
}

/** POST /api/integrations/slack/channels — toggle monitoring for a channel. */
export async function POST(req: NextRequest) {
  let body: { channelId?: string; channelName?: string; monitored?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (!body.channelId) {
    return NextResponse.json({ error: "channelId is required." }, { status: 400 });
  }
  await setChannelMonitored(body.channelId, body.channelName ?? body.channelId, !!body.monitored);
  return NextResponse.json({ ok: true });
}
