import { NextResponse } from "next/server";
import { disconnectIntegration } from "@/lib/integrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/auth/microsoft/disconnect — remove the Microsoft integration. */
export async function POST() {
  await disconnectIntegration("microsoft");
  // Note: data fetched from Microsoft (Outlook EmailThreads, Teams messages,
  // Microsoft CalendarEvents) is left in place and can be cleared separately.
  return NextResponse.json({ ok: true });
}
