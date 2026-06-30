import { NextResponse } from "next/server";
import { getMetadata } from "@/lib/integrations";
import { outlookGranted } from "@/lib/outlook";
import {
  createOutlookSubscription,
  deleteOutlookSubscription,
  hasNotificationUrl,
} from "@/lib/microsoft/subscriptions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET — current subscription state. */
export async function GET() {
  const meta = (await getMetadata("microsoft")) as Record<string, unknown>;
  return NextResponse.json({
    notificationUrlConfigured: hasNotificationUrl(),
    subscriptionId: (meta.outlookSubscriptionId as string) ?? null,
    expiresAt: (meta.outlookSubscriptionExpiry as string) ?? null,
  });
}

/** POST — create/refresh the real-time inbox subscription. */
export async function POST() {
  if (!hasNotificationUrl()) {
    return NextResponse.json(
      { error: "Set MICROSOFT_NOTIFICATION_URL (public HTTPS) to enable real-time Outlook sync." },
      { status: 503 },
    );
  }
  if (!(await outlookGranted())) {
    return NextResponse.json({ error: "Outlook isn't connected." }, { status: 409 });
  }
  try {
    const sub = await createOutlookSubscription();
    return NextResponse.json({ ok: true, subscriptionId: sub.id, expiresAt: sub.expirationDateTime });
  } catch (err) {
    console.error("[outlook/subscription] create failed:", err);
    const msg = err instanceof Error ? err.message : "Subscription failed.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}

/** DELETE — stop real-time notifications. */
export async function DELETE() {
  await deleteOutlookSubscription();
  return NextResponse.json({ ok: true });
}
