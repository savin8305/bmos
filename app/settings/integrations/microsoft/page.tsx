"use client";

import { useState } from "react";
import useSWR from "swr";
import { Mail, CalendarDays, MessagesSquare, Plug, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { cn } from "@/lib/utils";

interface MsStatus {
  configured: boolean;
  connected: boolean;
  name?: string | null;
  email?: string | null;
  tenantId?: string | null;
  outlookEnabled?: boolean;
  calendarEnabled?: boolean;
  teamsEnabled?: boolean;
}

const FEATURES = [
  { key: "outlookEnabled", icon: Mail, title: "Outlook Email", desc: "Read emails and extract commitments.", href: "/settings/integrations/outlook" },
  { key: "calendarEnabled", icon: CalendarDays, title: "Outlook Calendar", desc: "Sync events and Teams meetings.", href: null },
  { key: "teamsEnabled", icon: MessagesSquare, title: "Microsoft Teams", desc: "Monitor channels and chats.", href: null },
] as const;

export default function MicrosoftSettingsPage() {
  const { data, isLoading, mutate } = useSWR<MsStatus>("/api/integrations/microsoft/status");
  const [busy, setBusy] = useState(false);

  async function disconnect() {
    if (!confirm("Disconnect Microsoft 365? All three features will stop syncing.")) return;
    setBusy(true);
    try {
      await fetch("/api/auth/microsoft/disconnect", { method: "POST" });
      mutate();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Microsoft 365"
        subtitle="One login powers Outlook email, Outlook calendar, and Microsoft Teams."
        breadcrumbs={[
          { label: "Settings", href: "/settings" },
          { label: "Integrations", href: "/settings?tab=integrations" },
          { label: "Microsoft 365" },
        ]}
      />

      <div className="max-w-3xl space-y-6 px-6 py-6 md:px-8">
        {isLoading ? (
          <Skeleton className="h-32 w-full rounded-2xl" />
        ) : !data?.configured ? (
          <SectionCard title="Not configured">
            <p className="text-sm text-muted-foreground">
              Register an app in Azure AD (portal.azure.com) and set{" "}
              <code className="rounded bg-muted px-1">MICROSOFT_CLIENT_ID</code>,{" "}
              <code className="rounded bg-muted px-1">MICROSOFT_CLIENT_SECRET</code>,{" "}
              <code className="rounded bg-muted px-1">MICROSOFT_TENANT_ID</code> (or{" "}
              <code className="rounded bg-muted px-1">common</code>) and{" "}
              <code className="rounded bg-muted px-1">MICROSOFT_REDIRECT_URI</code> in{" "}
              <code className="rounded bg-muted px-1">.env.local</code>, then restart.
            </p>
          </SectionCard>
        ) : !data.connected ? (
          <SectionCard title="Connect Microsoft 365">
            <p className="mb-4 text-sm text-muted-foreground">
              Sign in once to grant access to Outlook, Calendar and Teams. You can grant a subset of
              permissions — we&apos;ll enable only the features you approve.
            </p>
            <Button onClick={() => (window.location.href = "/api/auth/microsoft")}>
              <Plug className="size-4" /> Connect Microsoft 365
            </Button>
          </SectionCard>
        ) : (
          <>
            <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-5">
              <span className="flex size-11 items-center justify-center rounded-xl bg-brand/15 text-brand">
                <CheckCircle2 className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-medium">{data.name ?? "Microsoft account"}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {data.email}
                  {data.tenantId ? ` · ${data.tenantId}` : ""}
                </p>
              </div>
              <div className="ml-auto flex gap-2">
                <Button variant="outline" onClick={() => (window.location.href = "/api/auth/microsoft")}>
                  Reconnect
                </Button>
                <Button variant="ghost" className="text-danger hover:text-danger" onClick={disconnect} disabled={busy}>
                  Disconnect
                </Button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {FEATURES.map((f) => {
                const enabled = Boolean(data[f.key]);
                const clickable = enabled && Boolean(f.href);
                const Tag = (clickable ? "a" : "div") as "a" | "div";
                return (
                  <Tag
                    key={f.key}
                    {...(clickable ? { href: f.href as string } : {})}
                    className={cn(
                      "block rounded-xl border border-border bg-card p-4",
                      clickable && "transition-colors hover:border-brand/40 hover:bg-muted/40",
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className={cn("flex size-9 items-center justify-center rounded-lg", enabled ? "bg-brand/15 text-brand" : "bg-muted text-muted-foreground")}>
                        <f.icon className="size-4" />
                      </span>
                      <span className={cn("inline-flex items-center gap-1 text-xs font-medium", enabled ? "text-success" : "text-muted-foreground")}>
                        {enabled ? <CheckCircle2 className="size-3.5" /> : <XCircle className="size-3.5" />}
                        {enabled ? "Active" : "Not granted"}
                      </span>
                    </div>
                    <h3 className="mt-3 text-sm font-semibold">{f.title}</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">{f.desc}</p>
                    {clickable && <p className="mt-2 text-xs font-medium text-brand">Open settings →</p>}
                  </Tag>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">
              Outlook email sync is live — open it from its card above. Calendar and Teams sync UIs arrive
              in the next prompts. This hub manages the shared connection and shows which permissions you granted.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
