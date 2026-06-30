"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { useTheme } from "next-themes";
import {
  LayoutDashboard,
  LayoutGrid,
  ClipboardPaste,
  Mail,
  MessageSquare,
  Slack as SlackIcon,
  Network,
  Users,
  Wallet,
  BarChart3,
  MessageCircleQuestion,
  Settings,
  Moon,
  Sun,
  Brain,
  Boxes,
  ShieldCheck,
  Activity,
  Gavel,
  ScrollText,
  ShieldHalf,
  FileBarChart,
  Bot,
  Factory,
  Sparkles,
  LifeBuoy,
  TrendingUp,
  Video,
  Gauge,
  HeartPulse,
  Target,
  Banknote,
  Search,
  Workflow,
  Scale,
  Radar,
  Waves,
  CreditCard,
  Lock,
  LogOut,
  PhoneCall,
  PanelLeftClose,
  PanelLeftOpen,
  Eye,
  EyeOff,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth/useAuth";
import { useActivation } from "@/components/activation/useActivation";
import { featureForPath, planInfo } from "@/lib/plans";

type Dot = "green" | "grey" | "orange";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  integration?: "gmail" | "slack";
  /**
   * Progressive-disclosure tier: 0 = always shown (essentials), 1 = revealed once
   * data is flowing, 2 = revealed once the business is established. The user can
   * override with "Show all features". See lib/activation.ts.
   */
  tier: 0 | 1 | 2;
}

const SECTIONS: { heading?: string; items: NavItem[] }[] = [
  {
    items: [
      { href: "/mission-control", label: "Mission Control", icon: Gauge, tier: 1 },
      { href: "/command-center", label: "Command Center", icon: LayoutGrid, tier: 0 },
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, tier: 0 },
    ],
  },
  {
    heading: "Capture",
    items: [
      { href: "/ingest", label: "Ingest", icon: ClipboardPaste, tier: 0 },
      { href: "/meetings", label: "Meetings", icon: Video, tier: 1 },
      { href: "/settings?tab=integrations", label: "Gmail", icon: Mail, integration: "gmail", tier: 0 },
      { href: "/ingest/whatsapp", label: "WhatsApp", icon: MessageSquare, tier: 0 },
      { href: "/settings?tab=integrations", label: "Slack", icon: SlackIcon, integration: "slack", tier: 0 },
    ],
  },
  {
    heading: "Intelligence",
    items: [
      { href: "/ask", label: "Ask AI", icon: MessageCircleQuestion, tier: 0 },
      { href: "/clients", label: "Clients", icon: Users, tier: 1 },
      { href: "/graph", label: "Knowledge Graph", icon: Network, tier: 1 },
      { href: "/revenue", label: "Revenue", icon: Wallet, tier: 1 },
      { href: "/analytics", label: "Analytics", icon: BarChart3, tier: 1 },
      { href: "/pulse", label: "Pulse", icon: Waves, tier: 2 },
      { href: "/chief-of-staff", label: "Chief of Staff", icon: Sparkles, tier: 2 },
      { href: "/predictions", label: "Predictions", icon: TrendingUp, tier: 2 },
      { href: "/relationships", label: "Relationships", icon: HeartPulse, tier: 2 },
      { href: "/sentiment", label: "Tone Radar", icon: Radar, tier: 2 },
      { href: "/alignment", label: "Alignment", icon: Target, tier: 2 },
      { href: "/cashflow", label: "Cashflow", icon: Banknote, tier: 2 },
      { href: "/continuity", label: "Continuity", icon: LifeBuoy, tier: 2 },
      { href: "/workload", label: "Team Load", icon: Scale, tier: 2 },
      { href: "/recall", label: "Recall", icon: Search, tier: 2 },
    ],
  },
  {
    heading: "Sales",
    items: [{ href: "/sales", label: "Sales Intelligence", icon: PhoneCall, tier: 2 }],
  },
  {
    heading: "Trust",
    items: [
      { href: "/review", label: "Review Queue", icon: ShieldCheck, tier: 1 },
      { href: "/admin/ai-quality", label: "AI Quality", icon: Activity, tier: 2 },
    ],
  },
  {
    heading: "Agents",
    items: [
      { href: "/playbooks", label: "Playbooks", icon: Workflow, tier: 2 },
      { href: "/agents", label: "Agent Activity", icon: Bot, tier: 2 },
      { href: "/settings/agents", label: "Agent Settings", icon: Settings, tier: 2 },
    ],
  },
  {
    heading: "Governance",
    items: [
      { href: "/approvals", label: "Approvals", icon: Gavel, tier: 2 },
      { href: "/settings/audit-log", label: "Audit Trail", icon: ScrollText, tier: 2 },
      { href: "/settings/governance", label: "Governance", icon: ShieldHalf, tier: 2 },
      { href: "/settings/compliance", label: "Compliance", icon: FileBarChart, tier: 2 },
    ],
  },
  {
    heading: "Simulate",
    items: [{ href: "/simulator", label: "Idea Simulator", icon: Boxes, tier: 2 }],
  },
  {
    heading: "Settings",
    items: [
      { href: "/settings/industry", label: "Industry", icon: Factory, tier: 2 },
      { href: "/settings/billing", label: "Billing", icon: CreditCard, tier: 0 },
      { href: "/settings", label: "Settings", icon: Settings, tier: 0 },
    ],
  },
];

const MIN_W = 200;
const MAX_W = 360;
const DEFAULT_W = 240;
const COLLAPSED_W = 68;

export function Sidebar() {
  const pathname = usePathname();
  const asideRef = useRef<HTMLElement>(null);
  const [mounted, setMounted] = useState(false);
  const [width, setWidth] = useState(DEFAULT_W);
  const [collapsed, setCollapsed] = useState(false);
  const [dragging, setDragging] = useState(false);

  const { data: status } = useSWR<{
    gmail: { connected: boolean };
    slack: { connected: boolean };
  }>("/api/integrations/status", { revalidateOnFocus: false });

  const { can, plan, me } = useAuth();
  const { activation } = useActivation();

  // Progressive disclosure: reveal nav in tiers as the account matures, unless
  // the user opts into the full menu. Persisted so it's stable across reloads.
  const [showAll, setShowAll] = useState(false);
  const [storedTier, setStoredTier] = useState<number | null>(null);
  useEffect(() => {
    setShowAll(localStorage.getItem("bizmemory:viewall") === "1");
    const t = localStorage.getItem("bizmemory:tier");
    if (t != null) setStoredTier(Number(t));
  }, []);
  useEffect(() => {
    if (activation) localStorage.setItem("bizmemory:tier", String(activation.unlockedTier));
  }, [activation]);

  const unlockedTier = activation?.unlockedTier ?? storedTier ?? 2;
  const toggleShowAll = useCallback(() => {
    setShowAll((v) => {
      const next = !v;
      localStorage.setItem("bizmemory:viewall", next ? "1" : "0");
      return next;
    });
  }, []);
  const hiddenCount = SECTIONS.reduce(
    (n, s) => n + s.items.filter((i) => i.tier > unlockedTier).length,
    0,
  );

  // Restore persisted layout (and auto-collapse on narrow screens).
  useEffect(() => {
    const w = Number(localStorage.getItem("sidebar:width"));
    if (w >= MIN_W && w <= MAX_W) setWidth(w);
    const stored = localStorage.getItem("sidebar:collapsed");
    if (stored != null) setCollapsed(stored === "1");
    else if (window.innerWidth < 1024) setCollapsed(true);
    setMounted(true);
  }, []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((c) => {
      const next = !c;
      localStorage.setItem("sidebar:collapsed", next ? "1" : "0");
      return next;
    });
  }, []);

  // Keyboard: Ctrl/Cmd + \ toggles the sidebar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
        e.preventDefault();
        toggleCollapsed();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleCollapsed]);

  // Drag-to-resize.
  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: MouseEvent) => {
      const left = asideRef.current?.getBoundingClientRect().left ?? 0;
      const next = Math.min(MAX_W, Math.max(MIN_W, e.clientX - left));
      setWidth(next);
    };
    const onUp = () => {
      setDragging(false);
      setWidth((w) => {
        localStorage.setItem("sidebar:width", String(w));
        return w;
      });
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [dragging]);

  const effWidth = collapsed ? COLLAPSED_W : width;

  const dotFor = (integration?: "gmail" | "slack"): Dot | null => {
    if (!integration) return null;
    return status?.[integration]?.connected ? "green" : "grey";
  };

  return (
    <aside
      ref={asideRef}
      style={{ width: effWidth }}
      className={cn(
        "sticky top-0 z-30 flex h-screen shrink-0 flex-col border-r border-border bg-card text-foreground",
        mounted && !dragging && "transition-[width] duration-200 ease-out",
      )}
    >
      {/* Header */}
      <div
        className={cn(
          "flex h-16 items-center gap-2",
          collapsed ? "justify-center px-2" : "px-4",
        )}
      >
        {!collapsed && (
          <>
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-brand/70 text-white shadow-sm">
              <Brain className="size-5" />
            </div>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-sm font-semibold tracking-tight">BizMemory</p>
              <p className="truncate text-[10px] text-muted-foreground">Business OS</p>
            </div>
          </>
        )}
        <button
          type="button"
          onClick={toggleCollapsed}
          title={collapsed ? "Expand sidebar (Ctrl+\\)" : "Collapse sidebar (Ctrl+\\)"}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
        </button>
      </div>

      {/* Nav */}
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden px-2.5 pb-2">
        {SECTIONS.map((section) => {
          const items = section.items.filter((item) => {
            const base = item.href.split("?")[0];
            const active =
              pathname === base || (base !== "/dashboard" && pathname.startsWith(`${base}/`));
            // Always keep the page you're on; otherwise gate by tier / "show all".
            return showAll || item.tier <= unlockedTier || active;
          });
          return { section, items };
        })
          .filter((s) => s.items.length > 0)
          .map(({ section, items }, si) => (
          <div key={section.heading ?? "top"} className="mt-3 first:mt-1">
            {section.heading &&
              (collapsed ? (
                si > 0 && <div className="mx-auto my-2 h-px w-6 bg-border" />
              ) : (
                <p className="px-3 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/70">
                  {section.heading}
                </p>
              ))}
            {items.map((item) => {
              const base = item.href.split("?")[0];
              const active =
                pathname === base || (base !== "/dashboard" && pathname.startsWith(`${base}/`));
              const dot = dotFor(item.integration);
              const Icon = item.icon;
              const feat = featureForPath(base);
              const locked = !!feat && !!plan && !can(feat);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  title={collapsed ? item.label : locked ? `${item.label} — upgrade to unlock` : undefined}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    collapsed && "justify-center",
                    active
                      ? "bg-brand/10 text-brand"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    locked && !active && "opacity-60",
                  )}
                >
                  <Icon className="size-[18px] shrink-0" />
                  {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                  {!collapsed && locked && <Lock className="size-3 shrink-0 text-muted-foreground/70" />}
                  {dot && (
                    <span
                      className={cn(
                        "size-2 rounded-full",
                        collapsed && "absolute right-1.5 top-1.5",
                        dot === "green"
                          ? "bg-success"
                          : dot === "orange"
                            ? "bg-warning"
                            : "bg-muted-foreground/40",
                      )}
                    />
                  )}
                </Link>
              );
            })}
          </div>
        ))}

        {/* Progressive disclosure toggle — reveal or hide the deeper modules. */}
        {(showAll || hiddenCount > 0) && (
          <button
            type="button"
            onClick={toggleShowAll}
            title={showAll ? "Show fewer features" : `Show all features (${hiddenCount} more)`}
            className={cn(
              "mt-3 flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              collapsed && "justify-center",
            )}
          >
            {showAll ? (
              <EyeOff className="size-[18px] shrink-0" />
            ) : (
              <Eye className="size-[18px] shrink-0" />
            )}
            {!collapsed && (
              <span className="flex-1 truncate text-left">
                {showAll ? "Show less" : "Show all features"}
              </span>
            )}
            {!collapsed && !showAll && hiddenCount > 0 && (
              <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                +{hiddenCount}
              </span>
            )}
          </button>
        )}
      </nav>

      {/* Footer */}
      <div className="space-y-1 border-t border-border p-2">
        <AccountBlock collapsed={collapsed} email={me?.user?.email} plan={plan} />
        <ThemeToggle collapsed={collapsed} />
      </div>

      {/* Drag handle */}
      {!collapsed && (
        <div
          onMouseDown={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDoubleClick={() => {
            setWidth(DEFAULT_W);
            localStorage.setItem("sidebar:width", String(DEFAULT_W));
          }}
          title="Drag to resize · double-click to reset"
          className={cn(
            "absolute right-0 top-0 z-20 h-full w-1.5 cursor-col-resize transition-colors hover:bg-brand/50",
            dragging && "bg-brand/60",
          )}
        />
      )}
    </aside>
  );
}

function AccountBlock({
  collapsed,
  email,
  plan,
}: {
  collapsed: boolean;
  email?: string | null;
  plan?: import("@/lib/plans").PlanId;
}) {
  async function logout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/login");
    }
  }

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={logout}
        title="Sign out"
        aria-label="Sign out"
        className="flex w-full items-center justify-center rounded-lg px-3 py-2.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <LogOut className="size-5 shrink-0" />
      </button>
    );
  }

  return (
    <div className="rounded-lg px-2 py-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium">{email ?? "Account"}</p>
          {plan && (
            <Link
              href="/settings/billing"
              className="text-[10px] font-semibold uppercase tracking-wide text-brand hover:underline"
            >
              {planInfo(plan).name} plan
            </Link>
          )}
        </div>
        <button
          type="button"
          onClick={logout}
          title="Sign out"
          aria-label="Sign out"
          className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </div>
  );
}

function ThemeToggle({ collapsed }: { collapsed: boolean }) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={cn(
        "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        collapsed && "justify-center",
      )}
    >
      {mounted && isDark ? <Sun className="size-5 shrink-0" /> : <Moon className="size-5 shrink-0" />}
      {!collapsed && <span>{mounted && isDark ? "Light mode" : "Dark mode"}</span>}
    </button>
  );
}
