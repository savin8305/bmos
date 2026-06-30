import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getMetadata, hasMicrosoftConfig } from "@/lib/integrations";
import { syncOutlook, outlookGranted } from "@/lib/outlook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** GET /api/integrations/outlook/sync — Outlook connection + sync status. */
export async function GET() {
  const configured = hasMicrosoftConfig();
  const granted = await outlookGranted();
  if (!granted) return NextResponse.json({ configured, connected: false });

  const meta = (await getMetadata("microsoft")) as Record<string, unknown>;
  const [total, pending] = await Promise.all([
    prisma.emailThread.count({ where: { source: "outlook" } }),
    prisma.emailThread.count({ where: { source: "outlook", processed: false } }),
  ]);
  return NextResponse.json({
    configured,
    connected: true,
    email: meta.email ?? null,
    lastSyncedAt: meta.outlookLastSyncedAt ?? null,
    totalEmails: total,
    pending,
    commitmentsFound: Number(meta.outlookCommitmentsFound) || 0,
    includeSent: Boolean(meta.outlookIncludeSent),
  });
}

/** POST /api/integrations/outlook/sync — pull recent Outlook emails. */
export async function POST() {
  if (!hasMicrosoftConfig()) {
    return NextResponse.json({ error: "Microsoft OAuth is not configured." }, { status: 503 });
  }
  if (!(await outlookGranted())) {
    return NextResponse.json(
      { error: "Outlook isn't connected. Connect Microsoft 365 and grant Mail.Read." },
      { status: 409 },
    );
  }
  try {
    const newEmails = await syncOutlook();
    return NextResponse.json({ newEmails });
  } catch (err) {
    console.error("[outlook/sync] failed:", err);
    const msg = err instanceof Error ? err.message : "Outlook sync failed.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
