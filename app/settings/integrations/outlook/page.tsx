"use client";

import { useState } from "react";
import useSWR from "swr";
import {
  Mail,
  RefreshCw,
  Loader2,
  CheckCircle2,
  Plug,
  Sparkles,
  Inbox,
  Send,
  Radio,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { cn } from "@/lib/utils";
import { relativeTime } from "@/lib/dates";

interface OutlookStatus {
  configured: boolean;
  connected: boolean;
  email?: string | null;
  lastSyncedAt?: string | null;
  totalEmails?: number;
  pending?: number;
  commitmentsFound?: number;
  includeSent?: boolean;
}

interface SubStatus {
  notificationUrlConfigured: boolean;
  subscriptionId: string | null;
  expiresAt: string | null;
}

export default function OutlookSettingsPage() {
  const { data, isLoading, mutate } = useSWR<OutlookStatus>("/api/integrations/outlook/sync");
  const { data: sub, mutate: mutateSub } = useSWR<SubStatus>("/api/integrations/outlook/subscription");
  const [busy, setBusy] = useState<"sync" | "process" | "toggle" | "sub" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function syncNow() {
    setBusy("sync");
    setMsg(null);
    try {
      const res = await fetch("/api/integrations/outlook/sync", { method: "POST" });
      const b = await res.json();
      if (!res.ok) throw new Error(b.error || "Sync failed.");
      setMsg(`Pulled ${b.newEmails} new email(s). Click "Extract commitments" to analyze them.`);
      mutate();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Sync failed.");
    } finally {
      setBusy(null);
    }
  }

  async function processNow() {
    setBusy("process");
    setMsg(null);
    try {
      const res = await fetch("/api/integrations/outlook/process", { method: "POST" });
      const b = await res.json();
      if (!res.ok) throw new Error(b.error || "Processing failed.");
      setMsg(`Analyzed ${b.processed} email(s) · ${b.saved} commitment(s) extracted.`);
      mutate();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Processing failed.");
    } finally {
      setBusy(null);
    }
  }

  async function toggleSent() {
    if (!data) return;
    setBusy("toggle");
    try {
      await fetch("/api/integrations/outlook/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ includeSent: !data.includeSent }),
      });
      mutate();
    } finally {
      setBusy(null);
    }
  }

  async function toggleSubscription() {
    setBusy("sub");
    setMsg(null);
    try {
      if (sub?.subscriptionId) {
        await fetch("/api/integrations/outlook/subscription", { method: "DELETE" });
      } else {
        const res = await fetch("/api/integrations/outlook/subscription", { method: "POST" });
        const b = await res.json();
        if (!res.ok) throw new Error(b.error || "Could not enable real-time sync.");
      }
      mutateSub();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Subscription failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="Outlook Email"
        subtitle="Auto-extract commitments from your Outlook inbox via Microsoft 365."
        breadcrumbs={[
          { label: "Settings", href: "/settings" },
          { label: "Integrations", href: "/settings?tab=integrations" },
          { label: "Microsoft 365", href: "/settings/integrations/microsoft" },
          { label: "Outlook" },
        ]}
      />

      <div className="max-w-3xl space-y-6 px-6 py-6 md:px-8">
        {isLoading ? (
          <Skeleton className="h-32 w-full rounded-2xl" />
        ) : !data?.configured ? (
          <SectionCard title="Not configured">
            <p className="text-sm text-muted-foreground">
              Register an app in Azure AD and set the{" "}
              <code className="rounded bg-muted px-1">MICROSOFT_*</code> environment variables, then
              connect from the{" "}
              <a href="/settings/integrations/microsoft" className="text-brand underline">
                Microsoft 365
              </a>{" "}
              hub.
            </p>
          </SectionCard>
        ) : !data.connected ? (
          <SectionCard title="Connect Outlook">
            <p className="mb-4 text-sm text-muted-foreground">
              Sign in with Microsoft 365 and grant the <strong>Mail.Read</strong> permission. We only
              read message text to extract commitments.
            </p>
            <Button onClick={() => (window.location.href = "/api/auth/microsoft")}>
              <Plug className="size-4" /> Connect Microsoft 365
            </Button>
          </SectionCard>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl bg-brand/15 text-brand">
                  <Mail className="size-5" />
                </span>
                <div>
                  <p className="flex items-center gap-2 font-medium">
                    Connected <CheckCircle2 className="size-4 text-success" />
                  </p>
                  <p className="text-sm text-muted-foreground">{data.email ?? "Microsoft account"}</p>
                </div>
              </div>
              <a href="/settings/integrations/microsoft" className="text-sm text-muted-foreground underline">
                Manage connection
              </a>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <MetricCard label="Emails synced" value={data.totalEmails ?? 0} tone="brand" icon={<Inbox className="size-5" />} />
              <MetricCard label="Awaiting analysis" value={data.pending ?? 0} tone="warning" icon={<RefreshCw className="size-5" />} />
              <MetricCard label="Commitments found" value={data.commitmentsFound ?? 0} tone="success" icon={<CheckCircle2 className="size-5" />} />
            </div>

            <SectionCard
              title="Sync & extract"
              subtitle={`Last synced ${data.lastSyncedAt ? relativeTime(data.lastSyncedAt) : "never"}.`}
            >
              <div className="flex flex-wrap items-center gap-3">
                <Button onClick={syncNow} disabled={busy === "sync"}>
                  {busy === "sync" ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
                  Sync now
                </Button>
                <Button variant="outline" onClick={processNow} disabled={busy === "process" || (data.pending ?? 0) === 0}>
                  {busy === "process" ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                  Extract commitments {data.pending ? `(${data.pending})` : ""}
                </Button>
                {msg && (
                  <span className={cn("text-sm", msg.toLowerCase().includes("fail") ? "text-danger" : "text-muted-foreground")}>
                    {msg}
                  </span>
                )}
              </div>
            </SectionCard>

            <SectionCard title="What we sync" subtitle="Choose which folders BizMemory reads from.">
              <button
                type="button"
                onClick={toggleSent}
                disabled={busy === "toggle"}
                className="flex w-full items-center justify-between gap-4 rounded-xl border border-border bg-background/50 p-4 text-left transition-colors hover:bg-muted/50"
              >
                <span className="flex items-center gap-3">
                  <Send className="size-4 text-muted-foreground" />
                  <span>
                    <span className="block text-sm font-medium">Include Sent Items</span>
                    <span className="block text-xs text-muted-foreground">
                      Also capture commitments <em>you</em> made in emails you sent.
                    </span>
                  </span>
                </span>
                <span
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
                    data.includeSent ? "bg-brand" : "bg-muted-foreground/30",
                  )}
                >
                  <span
                    className={cn(
                      "inline-block size-5 transform rounded-full bg-white shadow transition-transform",
                      data.includeSent ? "translate-x-5" : "translate-x-0.5",
                    )}
                  />
                </span>
              </button>
            </SectionCard>

            <SectionCard
              title="Real-time sync"
              subtitle="Push new mail to BizMemory the moment it arrives (requires a public HTTPS endpoint)."
            >
              {!sub?.notificationUrlConfigured ? (
                <p className="text-sm text-muted-foreground">
                  Set <code className="rounded bg-muted px-1">MICROSOFT_NOTIFICATION_URL</code> (and
                  optionally <code className="rounded bg-muted px-1">MICROSOFT_WEBHOOK_SECRET</code>) to a
                  public HTTPS URL to enable webhooks. Until then, use <strong>Sync now</strong> above.
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    variant={sub?.subscriptionId ? "ghost" : "default"}
                    className={sub?.subscriptionId ? "text-danger hover:text-danger" : ""}
                    onClick={toggleSubscription}
                    disabled={busy === "sub"}
                  >
                    {busy === "sub" ? <Loader2 className="size-4 animate-spin" /> : <Radio className="size-4" />}
                    {sub?.subscriptionId ? "Disable real-time sync" : "Enable real-time sync"}
                  </Button>
                  {sub?.expiresAt && (
                    <span className="text-xs text-muted-foreground">
                      Renews before {relativeTime(sub.expiresAt)}
                    </span>
                  )}
                </div>
              )}
            </SectionCard>
          </>
        )}
      </div>
    </div>
  );
}
