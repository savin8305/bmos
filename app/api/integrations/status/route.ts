import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getIntegration, getMetadata, hasGoogleConfig, hasSlackConfig } from "@/lib/integrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/integrations/status — connection + activity summary for all integrations. */
export async function GET() {
  const [gmailRow, slackRow, waCount, waLast] = await Promise.all([
    getIntegration("gmail"),
    getIntegration("slack"),
    prisma.commitment.count({ where: { sourceType: "whatsapp" } }),
    prisma.commitment.findFirst({
      where: { sourceType: "whatsapp" },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
  ]);

  const gmailMeta = gmailRow ? await getMetadata("gmail") : {};
  const slackMeta = slackRow ? await getMetadata("slack") : {};

  return NextResponse.json({
    gmail: {
      configured: hasGoogleConfig(),
      connected: !!gmailRow,
      email: gmailMeta.email ?? null,
      lastSyncedAt: gmailMeta.lastSyncedAt ?? null,
      itemsProcessed: gmailMeta.itemsProcessed ?? 0,
      commitmentsFound: gmailMeta.commitmentsFound ?? 0,
    },
    slack: {
      configured: hasSlackConfig(),
      connected: !!slackRow,
      workspace: slackMeta.workspace ?? null,
      lastSyncedAt: slackMeta.lastSyncedAt ?? null,
      monitoredChannels: (slackMeta.channels ?? []).filter((c) => c.monitored).length,
      totalChannels: (slackMeta.channels ?? []).length,
      commitmentsFound: slackMeta.commitmentsFound ?? 0,
    },
    whatsapp: {
      configured: true,
      connected: true, // manual upload is always available
      commitmentsFound: waCount,
      lastUpload: waLast?.createdAt ?? null,
    },
  });
}
