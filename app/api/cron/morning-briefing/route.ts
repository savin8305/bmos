import { NextRequest, NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron";
import { composeBriefing, dispatch, hasResend, hasWhatsApp } from "@/lib/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Daily morning briefing notification. Configured in vercel.json (07:00). */
async function run(req: NextRequest) {
  const hasSecret = !!process.env.CRON_SECRET;
  if (!hasSecret) {
    if (process.env.NODE_ENV === "production") {
      // Fail closed: never allow unauthenticated cron triggers in production.
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    console.warn(
      "[cron/morning-briefing] CRON_SECRET is not set; allowing request (development only)."
    );
  } else if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!hasResend() && !hasWhatsApp()) {
    return NextResponse.json({ skipped: "No notification channel configured." });
  }
  try {
    const { subject, text } = await composeBriefing();
    const sent = await dispatch(subject, text);
    return NextResponse.json({ subject, sent, ranAt: new Date().toISOString() });
  } catch (err) {
    console.error("[cron/morning-briefing] failed:", err);
    return NextResponse.json({ error: "Briefing cron failed." }, { status: 502 });
  }
}

export async function GET(req: NextRequest) {
  return run(req);
}
export async function POST(req: NextRequest) {
  return run(req);
}
