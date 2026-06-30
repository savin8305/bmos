"use client";

import { useState } from "react";
import useSWR from "swr";
import { Video, RefreshCw, Loader2, AlertTriangle, CheckCircle2, Plug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { cn } from "@/lib/utils";
import { relativeTime } from "@/lib/dates";

interface ZoomStatus {
  configured: boolean;
  connected: boolean;
  email?: string | null;
  plan?: string | null;
  lastSyncedAt?: string | null;
  meetings?: number;
  commitmentsFound?: number;
}

export default function ZoomSettingsPage() {
  const { data, isLoading, mutate } = useSWR<ZoomStatus>("/api/integrations/zoom/sync");
  const [busy, setBusy] = useState<"sync" | "disconnect" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function syncNow() {
    setBusy("sync");
    setMsg(null);
    try {
      const res = await fetch("/api/integrations/zoom/sync", { method: "POST" });
      const b = await res.json();
      if (!res.ok) throw new Error(b.error || "Sync failed.");
      setMsg(`Synced ${b.meetings} meeting(s) · ${b.processed} new · ${b.commitments} commitments extracted.`);
      mutate();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Sync failed.");
    } finally {
      setBusy(null);
    }
  }

  async function disconnect() {
    if (!confirm("Disconnect Zoom? Synced meetings stay, but new recordings won't be pulled.")) return;
    setBusy("disconnect");
    try {
      await fetch("/api/integrations/zoom/sync", { method: "DELETE" });
      mutate();
    } finally {
      setBusy(null);
    }
  }

  const isBasic = typeof data?.plan === "string" && data.plan.toLowerCase() === "basic";

  return (
    <div>
      <PageHeader
        title="Zoom"
        subtitle="Auto-extract commitments from your Zoom cloud recordings."
        breadcrumbs={[
          { label: "Settings", href: "/settings" },
          { label: "Integrations", href: "/settings?tab=integrations" },
          { label: "Zoom" },
        ]}
      />

      <div className="max-w-3xl space-y-6 px-6 py-6 md:px-8">
        {isLoading ? (
          <Skeleton className="h-32 w-full rounded-2xl" />
        ) : !data?.configured ? (
          <SectionCard title="Not configured">
            <p className="text-sm text-muted-foreground">
              Add <code className="rounded bg-muted px-1">ZOOM_CLIENT_ID</code>,{" "}
              <code className="rounded bg-muted px-1">ZOOM_CLIENT_SECRET</code> and{" "}
              <code className="rounded bg-muted px-1">ZOOM_REDIRECT_URI</code> to{" "}
              <code className="rounded bg-muted px-1">.env.local</code> (create an OAuth app at
              marketplace.zoom.us), then restart the server.
            </p>
          </SectionCard>
        ) : !data.connected ? (
          <SectionCard title="Connect your Zoom account">
            <p className="mb-4 text-sm text-muted-foreground">
              Authorize BizMemory to read your cloud recordings. We only ever read transcripts to extract commitments.
            </p>
            <Button onClick={() => (window.location.href = "/api/auth/zoom")}>
              <Plug className="size-4" /> Connect Zoom
            </Button>
          </SectionCard>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl bg-brand/15 text-brand">
                  <Video className="size-5" />
                </span>
                <div>
                  <p className="flex items-center gap-2 font-medium">
                    Connected <CheckCircle2 className="size-4 text-success" />
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {data.email ?? "Zoom account"}
                    {data.plan ? ` · ${data.plan} plan` : ""}
                  </p>
                </div>
              </div>
              <Button variant="ghost" className="text-danger hover:text-danger" onClick={disconnect} disabled={busy === "disconnect"}>
                Disconnect
              </Button>
            </div>

            {isBasic && (
              <div className="flex items-center gap-3 rounded-lg border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning">
                <AlertTriangle className="size-5 shrink-0" />
                Zoom Basic has limited cloud recording (kept ~30 days). Upgrade to Pro for reliable recording access.
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <MetricCard label="Meetings synced" value={data.meetings ?? 0} tone="brand" icon={<Video className="size-5" />} />
              <MetricCard label="Commitments found" value={data.commitmentsFound ?? 0} tone="success" icon={<CheckCircle2 className="size-5" />} />
            </div>

            <SectionCard title="Sync recordings" subtitle={`Last synced ${data.lastSyncedAt ? relativeTime(data.lastSyncedAt) : "never"}.`}>
              <div className="flex items-center gap-3">
                <Button onClick={syncNow} disabled={busy === "sync"}>
                  {busy === "sync" ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
                  Sync now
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
