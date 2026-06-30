import { NextRequest, NextResponse } from "next/server";
import { syncOutlook, processOutlook, outlookGranted } from "@/lib/outlook";
import { hasApiKey } from "@/lib/anthropic";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Microsoft Graph change-notification endpoint for Outlook mail.
 *
 * Two request shapes:
 *  1. Subscription validation — Graph calls with ?validationToken=... and expects
 *     a 200 text/plain echo of the (decoded) token within 10 seconds.
 *  2. Notifications — POST { value: [{ clientState, resourceData, ... }] }. We
 *     verify clientState (if MICROSOFT_WEBHOOK_SECRET is set) then sync + process.
 */

function validationResponse(token: string) {
  return new NextResponse(token, {
    status: 200,
    headers: { "Content-Type": "text/plain" },
  });
}

export async function GET(req: NextRequest) {
  const token = new URL(req.url).searchParams.get("validationToken");
  if (token) return validationResponse(token);
  return NextResponse.json({ ok: true });
}

interface GraphNotification {
  subscriptionId?: string;
  clientState?: string;
  changeType?: string;
  resource?: string;
  resourceData?: { id?: string };
}

export async function POST(req: NextRequest) {
  // Validation handshake also arrives as POST with the query param.
  const token = new URL(req.url).searchParams.get("validationToken");
  if (token) return validationResponse(token);

  let payload: { value?: GraphNotification[] } = {};
  try {
    payload = (await req.json()) as { value?: GraphNotification[] };
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const notifications = payload.value ?? [];
  const expected = process.env.MICROSOFT_WEBHOOK_SECRET;
  if (!expected) {
    // Fail closed: never process unverifiable notifications in production.
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { error: "Webhook secret not configured." },
        { status: 401 },
      );
    }
    console.warn(
      "[webhooks/outlook] MICROSOFT_WEBHOOK_SECRET unset; accepting unverified notifications (non-production only).",
    );
  }
  // Drop spoofed notifications when a clientState secret is configured.
  const valid = notifications.filter((n) => !expected || n.clientState === expected);
  if (expected && valid.length === 0) {
    return NextResponse.json({ error: "Invalid clientState." }, { status: 202 });
  }

  // Acknowledge fast, then best-effort pull the new mail in the background.
  if (valid.length && (await outlookGranted())) {
    void (async () => {
      try {
        await syncOutlook();
        if (hasApiKey()) await processOutlook(10);
      } catch (err) {
        console.error("[webhooks/outlook] sync failed:", err);
      }
    })();
  }

  return new NextResponse(null, { status: 202 });
}
