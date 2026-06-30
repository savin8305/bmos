"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import useSWR from "swr";
import { Bell, Search, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { NotificationDrawer } from "./NotificationDrawer";
import { PageHelp } from "@/components/help/PageHelp";

/** Friendly labels for path segments; unknowns are title-cased automatically. */
const LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  graph: "Knowledge Graph",
  clients: "Clients",
  revenue: "Revenue",
  analytics: "Analytics",
  reports: "Reports",
  builder: "Builder",
  ask: "Ask AI",
  ingest: "Ingest",
  whatsapp: "WhatsApp",
  review: "Review Queue",
  admin: "Admin",
  "ai-quality": "AI Quality",
  agents: "Agents",
  approvals: "Approvals",
  settings: "Settings",
  governance: "Governance",
  "audit-log": "Audit Trail",
  compliance: "Compliance",
  industry: "Industry",
  simulator: "Idea Simulator",
  onboarding: "Onboarding",
  people: "People",
  "command-center": "Command Center",
  "chief-of-staff": "Chief of Staff",
};

function labelFor(seg: string) {
  return LABELS[seg] ?? seg.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

interface StatusResp {
  gmail: { configured: boolean; connected: boolean };
  slack: { configured: boolean; connected: boolean };
}

export function Header() {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { data: status } = useSWR<StatusResp>("/api/integrations/status", { revalidateOnFocus: false });
  const { data: notif } = useSWR<{ unreadCount: number }>("/api/notifications", {
    refreshInterval: 30000,
  });

  const segs = pathname.split("/").filter(Boolean);
  const crumbs = segs.map((s, i) => ({ label: labelFor(s), href: "/" + segs.slice(0, i + 1).join("/") }));

  const problems = status
    ? (status.gmail.configured && !status.gmail.connected) ||
      (status.slack.configured && !status.slack.connected)
    : false;
  const health = !status ? "grey" : problems ? "amber" : "green";
  const healthLabel = !status
    ? "Checking integrations…"
    : problems
      ? "An integration needs attention"
      : "All integrations healthy";

  const unread = notif?.unreadCount ?? 0;

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur md:px-6">
      <nav className="flex min-w-0 items-center gap-1 text-sm" aria-label="Breadcrumb">
        {crumbs.length === 0 ? (
          <span className="font-medium">Home</span>
        ) : (
          crumbs.map((c, i) => (
            <span key={c.href} className="flex min-w-0 items-center gap-1">
              {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/50" />}
              {i === crumbs.length - 1 ? (
                <span className="truncate font-medium">{c.label}</span>
              ) : (
                <Link href={c.href} className="truncate text-muted-foreground hover:text-foreground">
                  {c.label}
                </Link>
              )}
            </span>
          ))
        )}
      </nav>

      <div className="ml-auto flex items-center gap-1.5">
        <button
          onClick={() => window.dispatchEvent(new Event("open-command-palette"))}
          className="hidden items-center gap-2 rounded-lg border border-border bg-muted/40 px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted sm:flex"
          title="Search (Ctrl/⌘ + K)"
        >
          <Search className="size-3.5" /> Search
          <kbd className="rounded border border-border bg-background px-1 py-0.5 font-mono text-[10px]">
            ⌘K
          </kbd>
        </button>

        <PageHelp />

        <span
          title={healthLabel}
          className="flex size-8 items-center justify-center rounded-lg hover:bg-muted"
          aria-label={healthLabel}
        >
          <span
            className={cn(
              "size-2 rounded-full",
              health === "green" ? "bg-emerald-500" : health === "amber" ? "bg-amber-500" : "bg-slate-400",
            )}
          />
        </span>

        <button
          onClick={() => setDrawerOpen(true)}
          className="relative flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          title="Notifications"
          aria-label="Notifications"
        >
          <Bell className="size-[18px]" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold leading-4 text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </div>

      <NotificationDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </header>
  );
}
