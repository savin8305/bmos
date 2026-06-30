"use client";

import { useState } from "react";
import useSWR from "swr";
import { Video, CalendarDays, RefreshCw, Loader2, Plug, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { cn } from "@/lib/utils";
import { relativeTime } from "@/lib/dates";

interface MeetStatus {
  connected: boolean;
  meetings?: number;
  lastSyncedAt?: string | null;
}
interface CalStatus {
  connected: boolean;
  events?: number;
  upcoming?: number;
  lastSyncedAt?: string | null;
}

export default function GoogleMeetSettingsPage() {
  const { data: meet, isLoading, mutate: mutateMeet } = useSWR<MeetStatus>("/api/integrations/google-meet/sync");
  const { data: cal, mutate: mutateCal } = useSWR<CalStatus>("/api/integrations/google/calendar/sync");
  const [busy, setBusy] = useState<"meet" | "cal" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function sync(which: "meet" | "cal") {
    setBusy(which);
    setMsg(null);
    const url = which === "meet" ? "/api/integrations/google-meet/sync" : "/api/integrations/google/calendar/sync";
    try {
      const res = await fetch(url, { method: "POST" });
      const b = await res.json();
      if (!res.ok) throw new Error(b.error || "Sync failed.");
      setMsg(
        which === "meet"
          ? `Found ${b.recordings} recording(s) · ${b.processed} new · ${b.commitments} commitments.`
          : `Synced ${b.events} event(s) · ${b.upcoming} upcoming.`,
      );
      mutateMeet();
      mutateCal();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Sync failed.");
    } finally {
      setBusy(null);
    }
  }

  const connected = meet?.connected;

  return (
    <div>
      <PageHeader
        title="Google Meet & Calendar"
        subtitle="Sync your calendar and auto-extract commitments from Meet recordings."
        breadcrumbs={[
          { label: "Settings", href: "/settings" },
          { label: "Integrations", href: "/settings?tab=integrations" },
          { label: "Google Meet" },
        ]}
      />

      <div className="max-w-3xl space-y-6 px-6 py-6 md:px-8">
        {isLoading ? (
          <Skeleton className="h-32 w-full rounded-2xl" />
        ) : !connected ? (
          <SectionCard title="Connect Google">
            <p className="mb-4 text-sm text-muted-foreground">
              Google Meet & Calendar use your existing Google connection. If you connected Gmail before Phase 9,
              reconnect once to grant Calendar + Drive access.
            </p>
            <Button onClick={() => (window.location.href = "/api/auth/google")}>
              <Plug className="size-4" /> Connect / Reconnect Google
            </Button>
          </SectionCard>
        ) : (
          <>
            <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-5">
              <span className="flex size-11 items-center justify-center rounded-xl bg-success/15 text-success">
                <CheckCircle2 className="size-5" />
              </span>
              <div>
                <p className="font-medium">Google connected</p>
                <p className="text-sm text-muted-foreground">
                  Reconnect if Calendar/Meet sync returns a permission error (new scopes need re-consent).
                </p>
              </div>
              <Button variant="ghost" className="ml-auto" onClick={() => (window.location.href = "/api/auth/google")}>
                Reconnect
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              <MetricCard label="Calendar events" value={cal?.events ?? 0} tone="brand" icon={<CalendarDays className="size-5" />} />
              <MetricCard label="Upcoming" value={cal?.upcoming ?? 0} tone="warning" icon={<CalendarDays className="size-5" />} />
              <MetricCard label="Meet recordings" value={meet?.meetings ?? 0} tone="success" icon={<Video className="size-5" />} />
            </div>

            <SectionCard
              title="Calendar"
              subtitle={`Last synced ${cal?.lastSyncedAt ? relativeTime(cal.lastSyncedAt) : "never"}.`}
            >
              <Button onClick={() => sync("cal")} disabled={busy === "cal"}>
                {busy === "cal" ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
                Sync calendar
              </Button>
            </SectionCard>

            <SectionCard
              title="Meet recordings"
              subtitle={`Last synced ${meet?.lastSyncedAt ? relativeTime(meet.lastSyncedAt) : "never"}. Reads transcripts from your Drive "Meet Recordings".`}
            >
              <div className="flex items-center gap-3">
                <Button onClick={() => sync("meet")} disabled={busy === "meet"}>
                  {busy === "meet" ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
                  Sync recordings
                </Button>
                {msg && <span className={cn("text-sm", msg.includes("fail") ? "text-danger" : "text-muted-foreground")}>{msg}</span>}
              </div>
            </SectionCard>
          </>
        )}
      </div>
    </div>
  );
}
