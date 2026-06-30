import { NextResponse } from "next/server";
import { google } from "googleapis";
import { prisma } from "@/lib/prisma";
import { getGoogleAuth } from "@/lib/google/client";
import { getIntegration, getMetadata, mergeMetadata } from "@/lib/integrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** GET — Google Calendar sync status. */
export async function GET() {
  const connected = Boolean(await getIntegration("gmail"));
  if (!connected) return NextResponse.json({ connected: false });
  const meta = await getMetadata("gmail");
  const now = new Date();
  const [total, upcoming] = await Promise.all([
    prisma.calendarEvent.count({ where: { platform: "google" } }),
    prisma.calendarEvent.count({ where: { platform: "google", startTime: { gte: now } } }),
  ]);
  return NextResponse.json({
    connected: true,
    events: total,
    upcoming,
    lastSyncedAt: (meta as Record<string, unknown>).calendarLastSyncedAt ?? null,
  });
}

/** POST — pull Google Calendar events (past 30d → next 90d) into CalendarEvent. */
export async function POST() {
  if (!(await getIntegration("gmail"))) {
    return NextResponse.json({ error: "Google is not connected." }, { status: 409 });
  }
  try {
    const auth = await getGoogleAuth();
    const cal = google.calendar({ version: "v3", auth });
    const now = new Date();
    const timeMin = new Date(now.getTime() - 30 * 86_400_000).toISOString();
    const timeMax = new Date(now.getTime() + 90 * 86_400_000).toISOString();

    const res = await cal.events.list({
      calendarId: "primary",
      timeMin,
      timeMax,
      singleEvents: true,
      orderBy: "startTime",
      maxResults: 250,
    });
    const items = res.data.items ?? [];

    let upserts = 0;
    let upcoming = 0;
    for (const ev of items) {
      if (!ev.id) continue;
      const startISO = ev.start?.dateTime ?? ev.start?.date;
      const endISO = ev.end?.dateTime ?? ev.end?.date;
      if (!startISO) continue;
      const startTime = new Date(startISO);
      const endTime = endISO ? new Date(endISO) : startTime;

      const meetUrl =
        ev.conferenceData?.entryPoints?.find((e) => e.entryPointType === "video")?.uri ??
        ev.hangoutLink ??
        null;
      const attendees = (ev.attendees ?? []).map((a) => ({
        name: a.displayName ?? a.email ?? "",
        email: a.email ?? "",
        responseStatus: a.responseStatus ?? "needsAction",
      }));
      const status = ev.status === "cancelled" ? "cancelled" : startTime > now ? "upcoming" : "completed";
      if (status === "upcoming") upcoming++;

      await prisma.calendarEvent.upsert({
        where: { platform_externalId: { platform: "google", externalId: ev.id } },
        create: {
          platform: "google",
          externalId: ev.id,
          title: ev.summary ?? "(no title)",
          description: ev.description ?? null,
          organizer: ev.organizer?.email ?? null,
          attendees,
          startTime,
          endTime,
          isRecurring: Boolean(ev.recurringEventId),
          recurringId: ev.recurringEventId ?? null,
          meetingUrl: meetUrl,
          location: ev.location ?? null,
          status,
        },
        update: {
          title: ev.summary ?? "(no title)",
          description: ev.description ?? null,
          attendees,
          startTime,
          endTime,
          meetingUrl: meetUrl,
          location: ev.location ?? null,
          status,
          syncedAt: new Date(),
        },
      });
      upserts++;
    }

    await mergeMetadata("gmail", { calendarLastSyncedAt: now.toISOString() });
    return NextResponse.json({ events: upserts, upcoming });
  } catch (err) {
    console.error("[google/calendar/sync] failed:", err);
    const msg = err instanceof Error ? err.message : "Calendar sync failed.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
