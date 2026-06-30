import { NextResponse } from "next/server";
import { processGmail } from "@/lib/gmail";
import { hasApiKey } from "@/lib/anthropic";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** POST /api/integrations/gmail/process — turn unprocessed emails into commitments. */
export async function POST() {
  if (!hasApiKey()) {
    return NextResponse.json({ error: "ANTHROPIC_API_KEY is not configured." }, { status: 503 });
  }
  try {
    const result = await processGmail(10);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[gmail/process] failed:", err);
    return NextResponse.json({ error: "Gmail processing failed." }, { status: 502 });
  }
}
