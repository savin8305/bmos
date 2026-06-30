import { NextResponse } from "next/server";
import { syncGmail } from "@/lib/gmail";
import { getIntegration, getMetadata, hasGoogleConfig, disconnectIntegration } from "@/lib/integrations";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** POST /api/integrations/gmail/sync — pull recent emails into EmailThread. */
export async function POST() {
  if (!hasGoogleConfig()) {
    return NextResponse.json({ error: "Google OAuth is not configured." }, { status: 503 });
  }
  const integration = await getIntegration("gmail");
  if (!integration) {
    return NextResponse.json({ error: "Gmail is not connected." }, { status: 409 });
  }
  try {
    const newEmails = await syncGmail();
    return NextResponse.json({ newEmails });
  } catch (err) {
    console.error("[gmail/sync] failed:", err);
    return NextResponse.json({ error: "Gmail sync failed." }, { status: 502 });
  }
}

/** GET /api/integrations/gmail/sync — sync status. */
export async function GET() {
  const integration = await getIntegration("gmail");
  if (!integration) {
    return NextResponse.json({ connected: false });
  }
  const meta = await getMetadata("gmail");
  const [total, pending] = await Promise.all([
    prisma.emailThread.count({ where: { source: "gmail" } }),
    prisma.emailThread.count({ where: { processed: false, source: "gmail" } }),
  ]);
  return NextResponse.json({
    connected: true,
    email: meta.email ?? null,
    lastSyncedAt: meta.lastSyncedAt ?? null,
    totalEmails: total,
    pending,
    commitmentsFound: meta.commitmentsFound ?? 0,
  });
}

/** DELETE /api/integrations/gmail/sync — disconnect Gmail. */
export async function DELETE() {
  await disconnectIntegration("gmail");
  return NextResponse.json({ ok: true });
}
