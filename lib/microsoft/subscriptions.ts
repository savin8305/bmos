import { getMicrosoftToken } from "./client";
import { getMetadata, mergeMetadata } from "@/lib/integrations";

/**
 * Phase 9 — Microsoft Graph subscriptions for Outlook mail change notifications.
 * Requires a public HTTPS notification URL (MICROSOFT_NOTIFICATION_URL). Message
 * subscriptions live ~3 days max, so they must be renewed before expiry.
 */

const GRAPH = "https://graph.microsoft.com/v1.0";
// Graph caps message subscriptions at ~4230 minutes; renew well before that.
const SUBSCRIPTION_MINUTES = 2 * 24 * 60; // 2 days

export function hasNotificationUrl(): boolean {
  return Boolean(process.env.MICROSOFT_NOTIFICATION_URL);
}

function notificationUrl(): string {
  // e.g. https://your-app.example.com/api/webhooks/outlook
  return (
    process.env.MICROSOFT_NOTIFICATION_URL ||
    "http://localhost:3000/api/webhooks/outlook"
  );
}

async function graphSend(method: string, path: string, body?: unknown): Promise<Response> {
  const token = await getMicrosoftToken();
  return fetch(GRAPH + path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

/** Create (or replace) an inbox-messages subscription; stores id + expiry. */
export async function createOutlookSubscription(): Promise<{ id: string; expirationDateTime: string }> {
  if (!hasNotificationUrl()) throw new Error("MICROSOFT_NOTIFICATION_URL is not set (needs a public HTTPS URL).");

  // Remove any previous subscription first to avoid duplicates.
  await deleteOutlookSubscription().catch(() => undefined);

  const expirationDateTime = new Date(Date.now() + SUBSCRIPTION_MINUTES * 60 * 1000).toISOString();
  const res = await graphSend("POST", "/subscriptions", {
    changeType: "created",
    notificationUrl: notificationUrl(),
    resource: "/me/mailFolders('inbox')/messages",
    expirationDateTime,
    clientState: process.env.MICROSOFT_WEBHOOK_SECRET || "bizmemory",
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Create subscription failed (${res.status}): ${text.slice(0, 200)}`);
  }
  const sub = (await res.json()) as { id: string; expirationDateTime: string };
  await mergeMetadata("microsoft", {
    outlookSubscriptionId: sub.id,
    outlookSubscriptionExpiry: sub.expirationDateTime,
  });
  return sub;
}

/** Extend the current subscription's expiry. No-op if none is stored. */
export async function renewOutlookSubscription(): Promise<string | null> {
  const meta = (await getMetadata("microsoft")) as Record<string, unknown>;
  const id = meta.outlookSubscriptionId as string | undefined;
  if (!id) return null;

  const expirationDateTime = new Date(Date.now() + SUBSCRIPTION_MINUTES * 60 * 1000).toISOString();
  const res = await graphSend("PATCH", `/subscriptions/${id}`, { expirationDateTime });
  if (!res.ok) {
    // Expired/deleted subscription — recreate from scratch.
    const sub = await createOutlookSubscription();
    return sub.expirationDateTime;
  }
  await mergeMetadata("microsoft", { outlookSubscriptionExpiry: expirationDateTime });
  return expirationDateTime;
}

/** Delete the stored subscription (best-effort) and clear metadata. */
export async function deleteOutlookSubscription(): Promise<void> {
  const meta = (await getMetadata("microsoft")) as Record<string, unknown>;
  const id = meta.outlookSubscriptionId as string | undefined;
  if (id) await graphSend("DELETE", `/subscriptions/${id}`).catch(() => undefined);
  await mergeMetadata("microsoft", { outlookSubscriptionId: null, outlookSubscriptionExpiry: null });
}
