import { NextResponse } from "next/server";
import { processOutlook } from "@/lib/outlook";
import { hasApiKey } from "@/lib/anthropic";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** POST /api/integrations/outlook/process — turn unprocessed Outlook emails into commitments. */
export async function POST() {
  if (!hasApiKey()) {
    return NextResponse.json({ error: "ANTHROPIC_API_KEY is not configured." }, { status: 503 });
  }
  try {
    const result = await processOutlook(10);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[outlook/process] failed:", err);
    return NextResponse.json({ error: "Outlook processing failed." }, { status: 502 });
  }
}
