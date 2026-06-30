import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getIntegration, getMetadata, hasZoomConfig, disconnectIntegration } from "@/lib/integrations";
import { syncZoomRecordings } from "@/lib/zoom/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** GET — Zoom connection + sync status. */
export async function GET() {
  const configured = hasZoomConfig();
  const integration = await getIntegration("zoom");
  if (!integration) return NextResponse.json({ configured, connected: false });

  const meta = await getMetadata("zoom");
  const meetings = await prisma.meeting.count({ where: { platform: "zoom" } });
  return NextResponse.json({
    configured,
    connected: true,
    email: meta.email ?? null,
    plan: (meta as Record<string, unknown>).zoomPlan ?? null,
    lastSyncedAt: meta.lastSyncedAt ?? null,
    meetings,
    commitmentsFound: meta.commitmentsFound ?? 0,
  });
}

/** POST — pull recent Zoom cloud recordings and extract commitments. */
export async function POST() {
  if (!hasZoomConfig()) return NextResponse.json({ error: "Zoom OAuth is not configured." }, { status: 503 });
  if (!(await getIntegration("zoom"))) return NextResponse.json({ error: "Zoom is not connected." }, { status: 409 });
  try {
    const result = await syncZoomRecordings();
    return NextResponse.json(result);
  } catch (err) {
    console.error("[zoom/sync] failed:", err);
    const msg = err instanceof Error ? err.message : "Zoom sync failed.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}

/** DELETE — disconnect Zoom. */
export async function DELETE() {
  await disconnectIntegration("zoom");
  return NextResponse.json({ ok: true });
}
