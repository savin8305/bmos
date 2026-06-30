import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { processZoomMeetingObject } from "@/lib/zoom/sync";
import type { ZoomMeetingRecording } from "@/lib/zoom/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/webhooks/zoom — handles URL validation + recording events. */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  let body: { event?: string; payload?: Record<string, unknown> };
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }

  const secret = process.env.ZOOM_WEBHOOK_SECRET_TOKEN;

  // 1) Zoom endpoint URL validation handshake.
  if (body.event === "endpoint.url_validation") {
    const plainToken = String((body.payload as { plainToken?: string })?.plainToken ?? "");
    const encryptedToken = secret
      ? crypto.createHmac("sha256", secret).update(plainToken).digest("hex")
      : "";
    return NextResponse.json({ plainToken, encryptedToken });
  }

  // 2) Verify signature. Fail closed: a missing secret must reject in production.
  if (secret) {
    const ts = req.headers.get("x-zm-request-timestamp") ?? "";
    const sig = req.headers.get("x-zm-signature") ?? "";
    const expected = "v0=" + crypto.createHmac("sha256", secret).update(`v0:${ts}:${raw}`).digest("hex");
    if (expected !== sig) return NextResponse.json({ error: "bad signature" }, { status: 401 });
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "webhook secret not configured" }, { status: 401 });
  } else {
    console.warn(
      "[webhooks/zoom] ZOOM_WEBHOOK_SECRET_TOKEN unset — skipping signature verification (development only)"
    );
  }

  // 3) Process recording events (best-effort; always 200 so Zoom doesn't retry-storm).
  try {
    if (body.event === "recording.completed" || body.event === "recording.transcript_completed") {
      const obj = body.payload?.object as ZoomMeetingRecording | undefined;
      if (obj) await processZoomMeetingObject(obj).catch(() => {});
    }
  } catch {
    /* swallow — already acknowledged */
  }

  return NextResponse.json({ ok: true });
}
