"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Brain,
  ChevronRight,
  Clock,
  FolderKanban,
  Lightbulb,
  Maximize2,
  MessageSquare,
  Minus,
  Plus,
  Send,
  Sparkles,
  Users,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Marketing centerpiece — a self-contained, interactive recreation of the app's
 * live Knowledge Graph: an expandable "spider-web" mind map on the left and a
 * grounded insight panel on the right. Runs on curated demo data (no API, no
 * app dependencies) so the public pages can *show* the product, not just tell.
 */

// ---- palette (matches the real graph view) --------------------------------
const C_CLIENT = "#0EA5E9"; // sky
const C_PERSON = "#6366F1"; // indigo
const C_PROJECT = "#8B5CF6"; // violet

type Health = "critical" | "warning" | "healthy" | "idle";
const HEALTH_COLOR: Record<Health, string> = {
  critical: "#EF4444",
  warning: "#F59E0B",
  healthy: "#10B981",
  idle: "#64748B",
};
const HEALTH_LABEL: Record<Health, string> = {
  critical: "Needs attention now",
  warning: "Watch closely",
  healthy: "On track",
  idle: "Idle",
};

type EntityType = "client" | "person" | "project";

interface Help {
  title: string;
  desc: string;
  action: string;
  href: string;
}
interface Leaf {
  label: string;
  overdue?: boolean;
}
interface Entity {
  id: string;
  name: string;
  type: EntityType;
  role: string;
  health: Health;
  overview: string;
  stats: { commitments: number; open: number; overdue: number; risk: number };
  helps: Help[];
  suggestions: string[];
  commitments: Leaf[];
}

// ---- curated demo data ----------------------------------------------------
const CLIENTS: Entity[] = [
  {
    id: "acme",
    name: "Acme Corp",
    type: "client",
    role: "Client",
    health: "critical",
    overview:
      "Acme Corp has 6 open commitments, 5 overdue, risk 100/100 — needs attention now.",
    stats: { commitments: 6, open: 6, overdue: 5, risk: 100 },
    helps: [
      { title: "5 overdue items", desc: "Draft follow-ups to close the loop on Acme Corp.", action: "Open Playbooks", href: "/playbooks" },
      { title: "Relationship needs attention", desc: "Check Acme Corp's warmth, last touch, and cooling signals.", action: "Open Relationships", href: "/relationships" },
      { title: "Read the tone", desc: "See whether Acme Corp's recent messages are turning negative.", action: "Open Tone Radar", href: "/sentiment" },
      { title: "Churn risk", desc: "Acme Corp may be at risk — see the prediction and why.", action: "Open Predictions", href: "/predictions" },
      { title: "Search the full memory", desc: "Recall anything ever said about Acme Corp.", action: "Open Recall", href: "/recall" },
    ],
    suggestions: ["What's overdue for Acme Corp?", "What have we promised Acme Corp?", "Why is the risk so high?"],
    commitments: [
      { label: "Send revised quote by Friday", overdue: true },
      { label: "Share migration timeline", overdue: true },
      { label: "Resolve invoice #2213 dispute", overdue: true },
      { label: "Schedule QBR for Q3", overdue: true },
      { label: "Confirm SLA terms", overdue: true },
      { label: "Deliver onboarding docs" },
    ],
  },
  {
    id: "globex",
    name: "Globex",
    type: "client",
    role: "Client",
    health: "warning",
    overview: "Globex is steady with 3 open commitments, 1 due this week. Warmth is holding.",
    stats: { commitments: 4, open: 3, overdue: 1, risk: 42 },
    helps: [
      { title: "1 due this week", desc: "Keep the Globex deliverable on schedule.", action: "Open Playbooks", href: "/playbooks" },
      { title: "Relationship is warm", desc: "Last touch was 4 days ago — a nudge keeps it warm.", action: "Open Relationships", href: "/relationships" },
      { title: "Renewal on the horizon", desc: "Contract renews in 6 weeks — see the forecast.", action: "Open Predictions", href: "/predictions" },
    ],
    suggestions: ["What's due for Globex this week?", "When does Globex renew?"],
    commitments: [
      { label: "Ship dashboard v2", overdue: true },
      { label: "Weekly status report" },
      { label: "Q3 renewal proposal" },
      { label: "API access review" },
    ],
  },
  {
    id: "initech",
    name: "Initech",
    type: "client",
    role: "Client",
    health: "healthy",
    overview: "Initech is on track — every commitment is current and the last invoice was paid early.",
    stats: { commitments: 3, open: 2, overdue: 0, risk: 12 },
    helps: [
      { title: "All on track", desc: "Nothing overdue — a great time to expand the account.", action: "Open Playbooks", href: "/playbooks" },
      { title: "Upsell moment", desc: "Usage is trending up — see the expansion signal.", action: "Open Predictions", href: "/predictions" },
    ],
    suggestions: ["What's the status of Initech?", "Any upsell opportunities?"],
    commitments: [
      { label: "Monthly analytics readout" },
      { label: "Add two seats to plan" },
      { label: "Case study sign-off" },
    ],
  },
];

const PEOPLE: Entity[] = [
  {
    id: "priya",
    name: "Priya",
    type: "person",
    role: "Team · Owner",
    health: "warning",
    overview: "Priya owns 6 commitments across 3 clients — 2 are overdue. She's your busiest owner this week.",
    stats: { commitments: 6, open: 5, overdue: 2, risk: 55 },
    helps: [
      { title: "2 overdue to clear", desc: "See Priya's overdue items and rebalance the load.", action: "Open Team Load", href: "/workload" },
      { title: "Heaviest owner", desc: "Priya is carrying the most this week — watch for burnout.", action: "Open Workload", href: "/workload" },
    ],
    suggestions: ["What does Priya owe this week?", "Is Priya overloaded?"],
    commitments: [
      { label: "Acme revised quote", overdue: true },
      { label: "Globex dashboard v2", overdue: true },
      { label: "Initech analytics readout" },
      { label: "Draft Q3 QBR deck" },
      { label: "Reply to vendor thread" },
      { label: "Onboard new designer" },
    ],
  },
  {
    id: "rahul",
    name: "Rahul",
    type: "person",
    role: "Team",
    health: "healthy",
    overview: "Rahul has 2 open commitments, both on schedule. Balanced load.",
    stats: { commitments: 2, open: 2, overdue: 0, risk: 10 },
    helps: [
      { title: "Room to take more", desc: "Rahul is under-loaded — a good candidate to rebalance to.", action: "Open Team Load", href: "/workload" },
    ],
    suggestions: ["What is Rahul working on?"],
    commitments: [{ label: "Initech seats setup" }, { label: "Weekly Globex report" }],
  },
  {
    id: "deepak",
    name: "Deepak",
    type: "person",
    role: "Team",
    health: "warning",
    overview: "Deepak owns 2 commitments — one slipped past its deadline yesterday.",
    stats: { commitments: 2, open: 2, overdue: 1, risk: 38 },
    helps: [
      { title: "1 just slipped", desc: "Deepak's SLA confirmation is a day overdue.", action: "Open Playbooks", href: "/playbooks" },
    ],
    suggestions: ["What's overdue for Deepak?"],
    commitments: [{ label: "Confirm Acme SLA terms", overdue: true }, { label: "Vendor contract review" }],
  },
  {
    id: "anita",
    name: "Anita",
    type: "person",
    role: "Team",
    health: "healthy",
    overview: "Anita has 1 commitment, on track. Newest addition to the team.",
    stats: { commitments: 1, open: 1, overdue: 0, risk: 8 },
    helps: [{ title: "Ramping up", desc: "Anita has capacity for more this sprint.", action: "Open Team Load", href: "/workload" }],
    suggestions: ["What is Anita handling?"],
    commitments: [{ label: "Case study draft for Initech" }],
  },
];

const PROJECTS: Entity[] = [
  {
    id: "erp",
    name: "ERP Rollout",
    type: "project",
    role: "Project",
    health: "critical",
    overview: "ERP Rollout has 4 open commitments and 3 overdue — the critical path is slipping.",
    stats: { commitments: 5, open: 4, overdue: 3, risk: 80 },
    helps: [
      { title: "Critical path slipping", desc: "3 milestones are overdue — see what unblocks the rest.", action: "Open Playbooks", href: "/playbooks" },
      { title: "Deadline-miss risk", desc: "The projected finish is 2 weeks late — see the forecast.", action: "Open Predictions", href: "/predictions" },
    ],
    suggestions: ["What's blocking ERP Rollout?", "When will ERP Rollout finish?"],
    commitments: [
      { label: "Data migration sign-off", overdue: true },
      { label: "UAT with Acme", overdue: true },
      { label: "Finalize go-live date", overdue: true },
      { label: "Train client admins" },
      { label: "Cutover runbook" },
    ],
  },
  {
    id: "phoenix",
    name: "Project Phoenix",
    type: "project",
    role: "Project",
    health: "warning",
    overview: "Project Phoenix is mid-flight with 3 open commitments and one deadline this week.",
    stats: { commitments: 3, open: 3, overdue: 0, risk: 34 },
    helps: [
      { title: "Milestone this week", desc: "The design review is due Thursday — keep it moving.", action: "Open Playbooks", href: "/playbooks" },
    ],
    suggestions: ["What's next for Project Phoenix?"],
    commitments: [{ label: "Design review" }, { label: "Vendor selection" }, { label: "Budget approval" }],
  },
  {
    id: "q3",
    name: "Q3 Deliverables",
    type: "project",
    role: "Project",
    health: "healthy",
    overview: "Q3 Deliverables are on track — every milestone is current.",
    stats: { commitments: 2, open: 2, overdue: 0, risk: 15 },
    helps: [{ title: "On track", desc: "No blockers — a clean quarter so far.", action: "Open Playbooks", href: "/playbooks" }],
    suggestions: ["Show Q3 Deliverables status"],
    commitments: [{ label: "Publish quarterly report" }, { label: "Team retro" }],
  },
];

// ---- tree model + tidy layout ---------------------------------------------
type MapKind = "root" | "category" | EntityType | "commitment";
interface MapNode {
  id: string;
  label: string;
  kind: MapKind;
  color: string;
  count?: number;
  overdue?: boolean;
  entity?: Entity;
  children: MapNode[];
}

const NODE_W = 190;
const NODE_H = 34;
const X_GAP = 250;
const Y_GAP = 44;
const PAD = 44;

function buildTree(): MapNode {
  const cat = (label: string, color: string, list: Entity[]): MapNode => ({
    id: `cat-${label}`,
    label,
    kind: "category",
    color,
    count: list.length,
    children: list.map((e) => ({
      id: e.id,
      label: e.name,
      kind: e.type,
      color,
      count: e.commitments.length,
      overdue: e.commitments.some((c) => c.overdue),
      entity: e,
      children: e.commitments.map((c, i) => ({
        id: `${e.id}-c${i}`,
        label: c.label,
        kind: "commitment" as const,
        color: "#94A3B8",
        overdue: c.overdue,
        children: [],
      })),
    })),
  });

  return {
    id: "root",
    label: "Your Business",
    kind: "root",
    color: C_PERSON,
    children: [cat("Clients", C_CLIENT, CLIENTS), cat("People", C_PERSON, PEOPLE), cat("Projects", C_PROJECT, PROJECTS)],
  };
}

function initials(name: string): string {
  const p = name.trim().split(/\s+/).filter(Boolean);
  if (!p.length) return "?";
  return (p.length === 1 ? p[0].slice(0, 2) : p[0][0] + p[p.length - 1][0]).toUpperCase();
}

const KIND_ICON: Record<string, typeof Users> = {
  root: Brain,
  client: Building2,
  person: Users,
  project: FolderKanban,
};

export function BusinessGraphDemo({ className }: { className?: string }) {
  const tree = useMemo(buildTree, []);
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(["root", "cat-Clients", "cat-People", "cat-Projects"]),
  );
  const [selectedId, setSelectedId] = useState<string>("acme");

  const selected = useMemo(() => {
    const all = [...CLIENTS, ...PEOPLE, ...PROJECTS];
    return all.find((e) => e.id === selectedId) ?? CLIENTS[0];
  }, [selectedId]);

  const toggle = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  const expandAll = useCallback(() => {
    const ids = new Set<string>();
    const walk = (n: MapNode) => {
      if (n.children.length) ids.add(n.id);
      n.children.forEach(walk);
    };
    walk(tree);
    setExpanded(ids);
  }, [tree]);
  const collapseAll = useCallback(() => setExpanded(new Set(["root"])), []);

  // tidy right-expanding layout
  const { placed, links, width, height } = useMemo(() => {
    const placed: { node: MapNode; x: number; y: number }[] = [];
    const links: { id: string; x1: number; y1: number; x2: number; y2: number; color: string }[] = [];
    let slot = 0;
    let maxDepth = 0;

    const layout = (node: MapNode, depth: number): number => {
      maxDepth = Math.max(maxDepth, depth);
      const x = depth * X_GAP + PAD;
      const isOpen = expanded.has(node.id) && node.children.length > 0;
      let y: number;
      if (!isOpen) {
        y = slot * Y_GAP + PAD;
        slot++;
      } else {
        const ys = node.children.map((c) => layout(c, depth + 1));
        y = (ys[0] + ys[ys.length - 1]) / 2;
      }
      placed.push({ node, x, y });
      if (isOpen) {
        for (const c of node.children) {
          const cp = placed.find((p) => p.node.id === c.id)!;
          links.push({ id: `${node.id}->${c.id}`, x1: x + NODE_W, y1: y, x2: cp.x, y2: cp.y, color: node.color });
        }
      }
      return y;
    };
    layout(tree, 0);
    return {
      placed,
      links,
      width: maxDepth * X_GAP + NODE_W + PAD * 2,
      height: Math.max(slot * Y_GAP + PAD * 2, 360),
    };
  }, [tree, expanded]);

  // pan & zoom
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.9);
  const [pan, setPan] = useState({ x: 24, y: 24 });
  const didFit = useRef(false);
  const dragging = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  const fit = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const s = Math.min(vp.clientWidth / width, vp.clientHeight / height, 1);
    setScale(s);
    setPan({ x: 20, y: Math.max(16, (vp.clientHeight - height * s) / 2) });
  }, [width, height]);

  useEffect(() => {
    if (!didFit.current && width > 0) {
      fit();
      didFit.current = true;
    }
  }, [fit, width]);

  const onMouseDown = (e: React.MouseEvent) => {
    dragging.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
  };
  useEffect(() => {
    const move = (e: MouseEvent) => {
      const d = dragging.current;
      if (!d) return;
      setPan({ x: d.px + (e.clientX - d.x), y: d.py + (e.clientY - d.y) });
    };
    const up = () => (dragging.current = null);
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
  }, []);

  return (
    <div
      className={cn(
        "overflow-hidden rounded-3xl border border-border bg-card shadow-2xl shadow-brand/5",
        className,
      )}
    >
      {/* app chrome */}
      <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/40 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-lg bg-brand/15 text-brand">
            <Brain className="size-4" />
          </span>
          <span className="text-sm font-semibold">Knowledge Graph</span>
          <span className="hidden text-xs text-muted-foreground sm:inline">· live demo</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-success/40 bg-success/10 px-2.5 py-1 text-xs font-medium text-success sm:inline-flex">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-success" />
            </span>
            Live
          </span>
          <span className="hidden items-center gap-1 text-xs text-muted-foreground md:inline-flex">
            <Clock className="size-3" /> just now
          </span>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_360px]">
        {/* ---- mind map ---- */}
        <div
          ref={viewportRef}
          onMouseDown={onMouseDown}
          className="relative h-[440px] cursor-grab overflow-hidden border-b border-border bg-background active:cursor-grabbing lg:border-b-0 lg:border-r"
          style={{
            backgroundImage: "radial-gradient(hsl(var(--border)) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        >
          <div
            className="absolute left-0 top-0 origin-top-left"
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`, width, height }}
          >
            <svg width={width} height={height} className="pointer-events-none absolute left-0 top-0 overflow-visible">
              {links.map((l, i) => {
                const mx = (l.x1 + l.x2) / 2;
                return (
                  <path
                    key={l.id}
                    d={`M ${l.x1} ${l.y1} C ${mx} ${l.y1}, ${mx} ${l.y2}, ${l.x2} ${l.y2}`}
                    fill="none"
                    stroke={l.color}
                    strokeOpacity={0.4}
                    strokeWidth={1.6}
                    className="mm-edge"
                    style={{ animationDelay: `${Math.min(i * 45, 700)}ms` }}
                  />
                );
              })}
            </svg>

            {placed.map(({ node, x, y }, i) => (
              <MapPill
                key={node.id}
                node={node}
                x={x}
                y={y}
                open={expanded.has(node.id)}
                selected={node.entity?.id === selectedId}
                delay={Math.min(i * 40, 700)}
                onToggle={() => node.children.length && toggle(node.id)}
                onSelect={() => {
                  if (node.entity) {
                    setSelectedId(node.entity.id);
                    if (node.children.length && !expanded.has(node.id)) toggle(node.id);
                  } else {
                    toggle(node.id);
                  }
                }}
              />
            ))}
          </div>

          {/* controls */}
          <div className="absolute left-3 top-3 z-10 flex gap-1.5">
            <ControlBtn onClick={expandAll}>
              <Plus className="size-3.5" /> Expand
            </ControlBtn>
            <ControlBtn onClick={collapseAll}>
              <Minus className="size-3.5" /> Collapse
            </ControlBtn>
          </div>
          <div className="absolute bottom-3 right-3 z-10 flex flex-col gap-1">
            <IconBtn onClick={() => setScale((s) => Math.min(1.6, s * 1.15))} label="Zoom in">
              <ZoomIn className="size-4" />
            </IconBtn>
            <IconBtn onClick={() => setScale((s) => Math.max(0.4, s / 1.15))} label="Zoom out">
              <ZoomOut className="size-4" />
            </IconBtn>
            <IconBtn onClick={fit} label="Fit">
              <Maximize2 className="size-4" />
            </IconBtn>
          </div>
          <p className="pointer-events-none absolute bottom-3 left-3 z-10 hidden text-[11px] text-muted-foreground sm:block">
            Click a node to explore · drag to pan
          </p>
        </div>

        {/* ---- insight panel ---- */}
        <InsightPanel entity={selected} />
      </div>
    </div>
  );
}

// ---- map pill --------------------------------------------------------------
function MapPill({
  node,
  x,
  y,
  open,
  selected,
  delay,
  onToggle,
  onSelect,
}: {
  node: MapNode;
  x: number;
  y: number;
  open: boolean;
  selected: boolean;
  delay: number;
  onToggle: () => void;
  onSelect: () => void;
}) {
  const hasChildren = node.children.length > 0;
  const isEntity = node.kind === "client" || node.kind === "person" || node.kind === "project";
  const Icon = KIND_ICON[node.kind];

  const base =
    node.kind === "root"
      ? "bg-brand text-white font-semibold shadow-md"
      : node.kind === "category"
        ? "bg-card font-semibold shadow-sm"
        : node.kind === "commitment"
          ? "bg-muted/60 text-foreground/90"
          : "bg-card shadow-sm";

  return (
    <div
      className="mm-pill absolute flex items-center"
      style={{ left: x, top: y - NODE_H / 2, width: NODE_W, height: NODE_H, animationDelay: `${delay}ms` }}
    >
      <button
        onClick={isEntity ? onSelect : onToggle}
        className={cn(
          "group flex h-full w-full items-center gap-2 rounded-lg border px-2.5 text-sm transition-colors",
          base,
          node.kind === "commitment" && node.overdue && "border-danger/40",
          selected ? "border-brand ring-2 ring-brand/40" : "border-border",
          hasChildren && "hover:border-brand/50",
        )}
        style={node.kind === "category" ? { borderLeftColor: node.color, borderLeftWidth: 3 } : undefined}
        title={node.label}
      >
        {node.kind === "commitment" ? (
          <span className={cn("size-2 shrink-0 rounded-full", node.overdue ? "bg-danger" : "bg-muted-foreground/50")} />
        ) : Icon ? (
          <Icon className="size-3.5 shrink-0" style={node.kind === "root" ? undefined : { color: node.color }} />
        ) : (
          <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: node.color }} />
        )}

        <span className="min-w-0 flex-1 truncate text-left">{node.label}</span>

        {typeof node.count === "number" && node.count > 0 && (
          <span
            className={cn(
              "shrink-0 rounded-full px-1.5 text-[10px] font-semibold",
              node.kind === "root" ? "bg-white/20" : "bg-muted text-muted-foreground",
            )}
          >
            {node.count}
          </span>
        )}

        {hasChildren && (
          <ChevronRight
            className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")}
            onClick={
              isEntity
                ? (e) => {
                    e.stopPropagation();
                    onToggle();
                  }
                : undefined
            }
          />
        )}
      </button>

      {isEntity && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          title={`Ask about ${node.label}`}
          aria-label={`Ask about ${node.label}`}
          className="absolute -right-7 flex size-6 items-center justify-center rounded-md border border-border bg-card text-muted-foreground shadow-sm transition-colors hover:border-brand/50 hover:text-brand"
        >
          <MessageSquare className="size-3" />
        </button>
      )}
    </div>
  );
}

// ---- insight panel ---------------------------------------------------------
function InsightPanel({ entity }: { entity: Entity }) {
  const [tab, setTab] = useState<"chat" | "insights">("insights");
  const typeColor = entity.type === "client" ? C_CLIENT : entity.type === "person" ? C_PERSON : C_PROJECT;
  const ring = HEALTH_COLOR[entity.health];

  return (
    <div className="flex h-[440px] flex-col bg-card">
      {/* header */}
      <div className="flex items-start justify-between gap-2 border-b border-border p-4">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              "flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white",
              entity.health === "critical" && "animate-pulse",
            )}
            style={{ backgroundColor: typeColor, boxShadow: `0 0 0 3px ${ring}` }}
          >
            {initials(entity.name)}
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{entity.role}</p>
            <h3 className="text-lg font-bold leading-tight">{entity.name}</h3>
          </div>
        </div>
      </div>

      {/* tabs */}
      <div className="flex gap-1 border-b border-border p-1.5">
        <TabBtn active={tab === "chat"} onClick={() => setTab("chat")}>
          <MessageSquare className="size-3.5" /> Chat
        </TabBtn>
        <TabBtn active={tab === "insights"} onClick={() => setTab("insights")}>
          <Lightbulb className="size-3.5" /> Insights
          <span
            className={cn(
              "ml-0.5 rounded-full px-1.5 text-[10px] font-semibold",
              tab === "insights" ? "bg-brand/15 text-brand" : "bg-muted text-muted-foreground",
            )}
          >
            {entity.helps.length}
          </span>
        </TabBtn>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {tab === "insights" ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <StatTile label="Commitments" value={entity.stats.commitments} />
              <StatTile label="Open" value={entity.stats.open} />
              <StatTile label="Overdue" value={entity.stats.overdue} danger={entity.stats.overdue > 0} />
              <StatTile label="Risk" value={entity.stats.risk} danger={entity.stats.risk >= 60} />
            </div>

            <p className="mb-2 mt-5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Lightbulb className="size-3.5 text-brand" /> How I can help
            </p>
            <div className="space-y-2">
              {entity.helps.map((h) => (
                <div
                  key={h.title}
                  className="rounded-xl border border-border bg-background p-3 transition-colors hover:border-brand/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-semibold">{h.title}</p>
                    <Link
                      href={h.href}
                      className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-xs font-medium text-brand hover:underline"
                    >
                      {h.action} <ArrowRight className="size-3" />
                    </Link>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{h.desc}</p>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="rounded-xl border border-border bg-muted/40 p-3">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Sparkles className="size-3 text-brand" /> Overview
              </p>
              <p className="mt-1.5 text-sm leading-relaxed">{entity.overview}</p>
              <div className="mt-2.5 flex items-center gap-1.5 text-xs" style={{ color: ring }}>
                <span className="inline-block size-2 rounded-full" style={{ backgroundColor: ring }} />
                {HEALTH_LABEL[entity.health]}
              </div>
            </div>
            <p className="mb-2 mt-4 text-xs text-muted-foreground">
              Ask anything about {entity.name} — pick a suggestion or type your own.
            </p>
            <div className="space-y-2">
              {entity.suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="flex w-full items-center justify-between gap-2 rounded-full border border-border bg-background px-3.5 py-2 text-left text-xs font-medium text-foreground/80 transition-colors hover:border-brand/40 hover:text-brand"
                >
                  {s}
                  <ArrowRight className="size-3 shrink-0 text-muted-foreground" />
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* composer (decorative) */}
      <div className="border-t border-border p-3">
        <div className="flex items-center gap-2 rounded-full border border-border bg-background px-3.5 py-2">
          <input
            readOnly
            placeholder={`Ask about ${entity.name}…`}
            className="min-w-0 flex-1 border-0 bg-transparent text-sm text-muted-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <span className="flex size-6 items-center justify-center rounded-full bg-brand/15 text-brand">
            <Send className="size-3" />
          </span>
        </div>
        <p className="mt-1.5 text-center text-[10px] text-muted-foreground">
          Grounded only in what the OS knows about {entity.name}.
        </p>
      </div>
    </div>
  );
}

function StatTile({ label, value, danger }: { label: string; value: number; danger?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-background p-3">
      <div className={cn("font-mono text-2xl font-bold leading-none", danger ? "text-danger" : "text-foreground")}>
        {value}
      </div>
      <div className="mt-1.5 text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}

function TabBtn({ children, active, onClick }: { children: React.ReactNode; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
        active ? "bg-brand/10 text-brand" : "text-muted-foreground hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}

function ControlBtn({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-muted-foreground shadow-sm transition-colors hover:text-foreground"
    >
      {children}
    </button>
  );
}

function IconBtn({ children, onClick, label }: { children: React.ReactNode; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="flex size-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground shadow-sm transition-colors hover:text-foreground"
    >
      {children}
    </button>
  );
}
