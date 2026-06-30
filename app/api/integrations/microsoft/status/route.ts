import { NextResponse } from "next/server";
import { getIntegration, getMetadata, hasMicrosoftConfig } from "@/lib/integrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/integrations/microsoft/status — connection + which features are granted. */
export async function GET() {
  const configured = hasMicrosoftConfig();
  const integration = await getIntegration("microsoft");
  if (!integration) return NextResponse.json({ configured, connected: false });

  const meta = (await getMetadata("microsoft")) as Record<string, unknown>;
  const scopes = String(meta.scopes ?? "");
  const has = (s: string) => scopes.toLowerCase().includes(s.toLowerCase());

  return NextResponse.json({
    configured,
    connected: true,
    name: meta.name ?? null,
    email: meta.email ?? null,
    tenantId: meta.tenantId ?? null,
    outlookEnabled: has("Mail.Read"),
    calendarEnabled: has("Calendars.Read"),
    teamsEnabled: has("ChannelMessage.Read"),
  });
}
