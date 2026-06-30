import { NextResponse } from "next/server";
import { processSlack } from "@/lib/slack";
import { hasApiKey } from "@/lib/anthropic";
import { getIntegration } from "@/lib/integrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** POST /api/integrations/slack/process — turn unprocessed messages into commitments. */
export async function POST() {
  if (!hasApiKey()) {
    return NextResponse.json({ error: "ANTHROPIC_API_KEY is not configured." }, { status: 503 });
  }
  if (!(await getIntegration("slack"))) {
    return NextResponse.json({ error: "Slack is not connected." }, { status: 409 });
  }
  try {
    const result = await processSlack(20);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[slack/process] failed:", err);
    return NextResponse.json({ error: "Slack processing failed." }, { status: 502 });
  }
}
