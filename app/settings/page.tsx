"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import {
  Mail,
  MessageSquare,
  Slack as SlackIcon,
  Loader2,
  RefreshCw,
  Bell,
  Users,
  Settings as SettingsIcon,
  Download,
  Trash2,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/PageHeader";
import { cn } from "@/lib/utils";
import { relativeTime } from "@/lib/dates";

const TABS = [
  { id: "integrations", label: "Integrations", icon: SlackIcon },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "team", label: "Team", icon: Users },
  { id: "account", label: "Account", icon: SettingsIcon },
] as const;

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted-foreground">Loading…</div>}>
      <SettingsInner />
    </Suspense>
  );
}

function SettingsInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const tab = (sp.get("tab") as (typeof TABS)[number]["id"]) || "integrations";

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle="Integrations, notifications, team, and account."
        actions={
          <>
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => router.replace(`/settings?tab=${t.id}`)}
                className={cn(
                  "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  tab === t.id ? "bg-primary text-primary-foreground" : "hover:bg-accent",
                )}
              >
                <t.icon className="size-4" />
                {t.label}
              </button>
            ))}
          </>
        }
      />

      <div className="mx-auto max-w-4xl px-6 py-6 md:px-8">
        {tab === "integrations" && <IntegrationsTab />}
        {tab === "notifications" && <NotificationsTab />}
        {tab === "team" && <TeamTab />}
        {tab === "account" && <AccountTab />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Toggle primitive
// ---------------------------------------------------------------------------
function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
        checked ? "bg-primary" : "bg-muted",
      )}
    >
      <span
        className={cn(
          "inline-block size-4 transform rounded-full bg-white transition-transform",
          checked ? "translate-x-6" : "translate-x-1",
        )}
      />
    </button>
  );
}

// ---------------------------------------------------------------------------
// Integrations
// ---------------------------------------------------------------------------
interface StatusResp {
  gmail: { configured: boolean; connected: boolean; email: string | null; lastSyncedAt: string | null; commitmentsFound: number };
  slack: { configured: boolean; connected: boolean; workspace: string | null; lastSyncedAt: string | null; monitoredChannels: number; totalChannels: number; commitmentsFound: number };
  whatsapp: { connected: boolean; commitmentsFound: number; lastUpload: string | null };
}

function IntegrationsTab() {
  const { data, mutate } = useSWR<StatusResp>("/api/integrations/status");
  const [busy, setBusy] = useState<string | null>(null);
  const [showChannels, setShowChannels] = useState(false);

  async function action(key: string, fn: () => Promise<unknown>) {
    setBusy(key);
    try {
      await fn();
      await mutate();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Gmail */}
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-red-100 text-red-600 dark:bg-red-950/60">
              <Mail className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold">Gmail</span>
                <StatusDot connected={data?.gmail.connected} />
              </div>
              <p className="text-sm text-muted-foreground">
                {data?.gmail.connected
                  ? `Connected${data.gmail.email ? ` · ${data.gmail.email}` : ""}`
                  : data?.gmail.configured
                    ? "Not connected"
                    : "Not configured (set GOOGLE_CLIENT_ID/SECRET)"}
              </p>
              {data?.gmail.connected && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Last synced {data.gmail.lastSyncedAt ? relativeTime(data.gmail.lastSyncedAt) : "never"} ·{" "}
                  {data.gmail.commitmentsFound} commitments found
                </p>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            {data?.gmail.connected ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy === "gmail-sync"}
                  onClick={() =>
                    action("gmail-sync", async () => {
                      await fetch("/api/integrations/gmail/sync", { method: "POST" });
                      await fetch("/api/integrations/gmail/process", { method: "POST" });
                    })
                  }
                >
                  {busy === "gmail-sync" ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
                  Sync Now
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => action("gmail-dc", () => fetch("/api/integrations/gmail/sync", { method: "DELETE" }))}
                >
                  Disconnect
                </Button>
              </>
            ) : (
              <Button size="sm" disabled={!data?.gmail.configured} onClick={() => (window.location.href = "/api/auth/google")}>
                Connect Gmail
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* WhatsApp */}
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60">
              <MessageSquare className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold">WhatsApp</span>
                <Badge variant="gray">Manual upload</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {data?.whatsapp.commitmentsFound ?? 0} commitments imported
                {data?.whatsapp.lastUpload ? ` · last upload ${relativeTime(data.whatsapp.lastUpload)}` : ""}
              </p>
            </div>
          </div>
          <Link href="/ingest/whatsapp">
            <Button size="sm" variant="outline">
              <Upload className="size-4" /> Upload Export
            </Button>
          </Link>
        </div>
      </Card>

      {/* Slack */}
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-violet-100 text-violet-600 dark:bg-violet-950/60">
              <SlackIcon className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold">Slack</span>
                <StatusDot connected={data?.slack.connected} />
              </div>
              <p className="text-sm text-muted-foreground">
                {data?.slack.connected
                  ? `${data.slack.workspace ?? "Connected"} · ${data.slack.monitoredChannels}/${data.slack.totalChannels} channels monitored`
                  : data?.slack.configured
                    ? "Not connected"
                    : "Not configured (set SLACK_CLIENT_ID/SECRET)"}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            {data?.slack.connected ? (
              <>
                <Button size="sm" variant="outline" onClick={() => setShowChannels((s) => !s)}>
                  Configure Channels
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy === "slack-sync"}
                  onClick={() =>
                    action("slack-sync", async () => {
                      await fetch("/api/integrations/slack/sync", { method: "POST" });
                      await fetch("/api/integrations/slack/process", { method: "POST" });
                    })
                  }
                >
                  {busy === "slack-sync" ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
                  Sync Now
                </Button>
                <Button size="sm" variant="ghost" onClick={() => action("slack-dc", () => fetch("/api/integrations/slack/sync", { method: "DELETE" }))}>
                  Disconnect
                </Button>
              </>
            ) : (
              <Button size="sm" disabled={!data?.slack.configured} onClick={() => (window.location.href = "/api/auth/slack")}>
                Connect Slack
              </Button>
            )}
          </div>
        </div>
        {showChannels && data?.slack.connected && <SlackChannels />}
      </Card>

      {/* Coming soon */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {["Outlook", "Microsoft Teams", "Zoom", "Google Meet"].map((name) => (
          <Card key={name} className="flex items-center justify-center p-4 opacity-50">
            <span className="text-sm text-muted-foreground">{name}</span>
            <Badge variant="gray" className="ml-2">
              Soon
            </Badge>
          </Card>
        ))}
      </div>
    </div>
  );
}

function StatusDot({ connected }: { connected?: boolean }) {
  return (
    <span
      className={cn("inline-block size-2 rounded-full", connected ? "bg-success" : "bg-muted-foreground/40")}
      title={connected ? "Connected" : "Not connected"}
    />
  );
}

function SlackChannels() {
  const { data, mutate } = useSWR<{ channels: { id: string; name: string; monitored: boolean }[] }>(
    "/api/integrations/slack/channels",
  );
  return (
    <div className="mt-4 border-t border-border pt-4">
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Channels to monitor
      </p>
      <div className="max-h-56 space-y-1 overflow-y-auto">
        {!data && <p className="text-sm text-muted-foreground">Loading channels…</p>}
        {data?.channels.map((c) => (
          <div key={c.id} className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-accent">
            <span className="text-sm">#{c.name}</span>
            <Toggle
              checked={c.monitored}
              onChange={async (v) => {
                await fetch("/api/integrations/slack/channels", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ channelId: c.id, channelName: c.name, monitored: v }),
                });
                mutate();
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Notifications (client-side prefs)
// ---------------------------------------------------------------------------
function useLocalState<T>(key: string, initial: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setValue(JSON.parse(raw));
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = (v: T) => {
    setValue(v);
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch {
      /* ignore */
    }
  };
  return [value, set];
}

function NotificationsTab() {
  const [prefs, setPrefs] = useLocalState("bizmemory.notifications", {
    briefing: true,
    briefingTime: "07:00",
    overdue: true,
    overdueFreq: "daily",
    newCommitment: false,
    atRisk: true,
    channel: "email",
    whatsappNumber: "",
  });
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const set = (patch: Partial<typeof prefs>) => setPrefs({ ...prefs, ...patch });

  return (
    <div className="space-y-4">
      <Card className="divide-y divide-border">
        <Row label="Daily morning briefing" desc="A summary of urgent, due-today, and upcoming items.">
          <div className="flex items-center gap-2">
            {prefs.briefing && (
              <Input
                type="time"
                value={prefs.briefingTime}
                onChange={(e) => set({ briefingTime: e.target.value })}
                className="h-8 w-28"
              />
            )}
            <Toggle checked={prefs.briefing} onChange={(v) => set({ briefing: v })} />
          </div>
        </Row>
        <Row label="Overdue commitment alerts" desc="When commitments pass their deadline.">
          <div className="flex items-center gap-2">
            {prefs.overdue && (
              <Select value={prefs.overdueFreq} onChange={(e) => set({ overdueFreq: e.target.value })} className="h-8 w-36">
                <option value="immediate">Immediate</option>
                <option value="daily">Daily digest</option>
              </Select>
            )}
            <Toggle checked={prefs.overdue} onChange={(v) => set({ overdue: v })} />
          </div>
        </Row>
        <Row label="New commitment extracted" desc="When the AI finds a new commitment.">
          <Toggle checked={prefs.newCommitment} onChange={(v) => set({ newCommitment: v })} />
        </Row>
        <Row label="Client at-risk alert" desc="When a client's risk score crosses the threshold.">
          <Toggle checked={prefs.atRisk} onChange={(v) => set({ atRisk: v })} />
        </Row>
      </Card>

      <Card className="space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Notification channel</Label>
            <Select value={prefs.channel} onChange={(e) => set({ channel: e.target.value })}>
              <option value="email">Email</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="both">Both</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>WhatsApp number</Label>
            <Input
              value={prefs.whatsappNumber}
              onChange={(e) => set({ whatsappNumber: e.target.value })}
              placeholder="+91…"
            />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            disabled={testing}
            onClick={async () => {
              setTesting(true);
              setTestResult(null);
              try {
                const res = await fetch("/api/notifications/send", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ type: "morning_briefing" }),
                });
                const body = await res.json();
                setTestResult(
                  res.ok
                    ? `Sent — email: ${body.sent?.email}, whatsapp: ${body.sent?.whatsapp}`
                    : body.error || "Failed",
                );
              } catch {
                setTestResult("Failed to send.");
              } finally {
                setTesting(false);
              }
            }}
          >
            {testing ? <Loader2 className="size-4 animate-spin" /> : <Bell className="size-4" />}
            Send test notification
          </Button>
          {testResult && <span className="text-sm text-muted-foreground">{testResult}</span>}
        </div>
        <p className="text-xs text-muted-foreground">
          Preferences are stored in your browser for this MVP. Delivery uses the server-side Resend /
          WhatsApp credentials configured in your environment.
        </p>
      </Card>
    </div>
  );
}

function Row({ label, desc, children }: { label: string; desc: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 p-4">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </div>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Team
// ---------------------------------------------------------------------------
interface PersonRow {
  id: string | null;
  name: string;
  email: string | null;
  role: string | null;
  commitmentCount: number;
}

function TeamTab() {
  const { data, mutate } = useSWR<{ people: PersonRow[] }>("/api/people");
  const people = data?.people ?? [];
  const [mergeFrom, setMergeFrom] = useState("");
  const [mergeTo, setMergeTo] = useState("");

  async function savePerson(name: string, patch: { email?: string; role?: string }) {
    await fetch("/api/people", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, ...patch }),
    });
    mutate();
  }

  return (
    <div className="space-y-4">
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left font-medium">Name</th>
              <th className="px-3 py-2 text-left font-medium">Email</th>
              <th className="px-3 py-2 text-left font-medium">Role</th>
              <th className="px-3 py-2 text-left font-medium">Commitments</th>
            </tr>
          </thead>
          <tbody>
            {people.map((p) => (
              <tr key={p.name} className="border-b border-border last:border-0">
                <td className="px-3 py-2 font-medium">{p.name}</td>
                <td className="px-3 py-2">
                  <Input
                    defaultValue={p.email ?? ""}
                    placeholder="email@…"
                    className="h-8"
                    onBlur={(e) => e.target.value !== (p.email ?? "") && savePerson(p.name, { email: e.target.value })}
                  />
                </td>
                <td className="px-3 py-2">
                  <Input
                    defaultValue={p.role ?? ""}
                    placeholder="role"
                    className="h-8"
                    onBlur={(e) => e.target.value !== (p.role ?? "") && savePerson(p.name, { role: e.target.value })}
                  />
                </td>
                <td className="px-3 py-2 text-muted-foreground">{p.commitmentCount}</td>
              </tr>
            ))}
            {people.length === 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">
                  No people yet — extract some commitments first.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      {/* Merge duplicates */}
      <Card className="space-y-3 p-5">
        <p className="text-sm font-medium">Merge duplicate people</p>
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label>Merge this…</Label>
            <Select value={mergeFrom} onChange={(e) => setMergeFrom(e.target.value)} className="w-40">
              <option value="">Select…</option>
              {people.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </Select>
          </div>
          <span className="pb-2 text-muted-foreground">→ into</span>
          <div className="space-y-1">
            <Label>Keep this</Label>
            <Select value={mergeTo} onChange={(e) => setMergeTo(e.target.value)} className="w-40">
              <option value="">Select…</option>
              {people.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </Select>
          </div>
          <Button
            variant="outline"
            disabled={!mergeFrom || !mergeTo || mergeFrom === mergeTo}
            onClick={async () => {
              await fetch("/api/people/merge", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ from: mergeFrom, to: mergeTo }),
              });
              setMergeFrom("");
              setMergeTo("");
              mutate();
            }}
          >
            Merge
          </Button>
        </div>
        <Button variant="ghost" size="sm" disabled className="text-muted-foreground">
          Invite team member (coming soon)
        </Button>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Account
// ---------------------------------------------------------------------------
function AccountTab() {
  const [account, setAccount] = useLocalState("bizmemory.account", {
    businessName: "",
    businessType: "IT Services",
    timezone: typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC",
  });
  const set = (patch: Partial<typeof account>) => setAccount({ ...account, ...patch });
  const [deleting, setDeleting] = useState(false);

  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-5">
        <div className="space-y-1.5">
          <Label>Business name</Label>
          <Input value={account.businessName} onChange={(e) => set({ businessName: e.target.value })} placeholder="Acme Inc." />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Business type</Label>
            <Select value={account.businessType} onChange={(e) => set({ businessType: e.target.value })}>
              <option>IT Services</option>
              <option>Agency</option>
              <option>Consulting</option>
              <option>Other</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Timezone</Label>
            <Input value={account.timezone} onChange={(e) => set({ timezone: e.target.value })} />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Saved in your browser for this MVP.</p>
      </Card>

      <Card className="space-y-3 p-5">
        <p className="text-sm font-medium">Data</p>
        <a href="/api/data" download>
          <Button variant="outline">
            <Download className="size-4" /> Export all data as CSV
          </Button>
        </a>
      </Card>

      <Card className="space-y-3 border-danger/30 p-5">
        <p className="text-sm font-medium text-danger">Danger zone</p>
        <Button
          variant="destructive"
          disabled={deleting}
          onClick={async () => {
            if (!confirm("Delete ALL commitments? This cannot be undone.")) return;
            setDeleting(true);
            try {
              await fetch("/api/data", { method: "DELETE" });
              alert("All commitments deleted.");
            } finally {
              setDeleting(false);
            }
          }}
        >
          {deleting ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
          Delete all commitments
        </Button>
      </Card>
    </div>
  );
}
