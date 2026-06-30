"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import {
  ChevronRight,
  MessageSquare,
  Users,
  Building2,
  FolderKanban,
  Brain,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Plus,
  Minus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { isOverdue } from "@/lib/dates";
import type { Commitment, GraphData } from "@/lib/types";

type NodeRef = { type: "person" | "client" | "project"; entityId: string; label: string };
type MapKind = "root" | "category" | "person" | "client" | "project" | "commitment";

interface MapNode {
  id: string;
  label: string;
  kind: MapKind;
  color: string;
  entityId?: string;
  ref?: NodeRef;
  count?: number;
  overdue?: boolean;
  children: MapNode[];
}

// Branch palette (matches the network view's type colors).
const C_CLIENT = "#0EA5E9";
const C_PERSON = "#6366F1";
const C_PROJECT = "#8B5CF6";

const NODE_W = 196;
const NODE_H = 34;
const X_GAP = 270; // column-to-column
const Y_GAP = 46; // leaf-to-leaf
const PAD = 60;

function lc(s: string | null | undefined) {
  return (s ?? "").toLowerCase();
}

export function MindMap({
  data,
  commitments,
  businessName,
  selectedEntityId,
  onOpenNode,
}: {
  data: GraphData;
  commitments: Commitment[];
  businessName?: string;
  selectedEntityId?: string | null;
  onOpenNode: (ref: NodeRef) => void;
}) {
  // ---- build the tree ------------------------------------------------------
  const tree = useMemo<MapNode>(() => {
    const byPerson = new Map<string, Commitment[]>();
    const byClient = new Map<string, Commitment[]>();
    const byProject = new Map<string, Commitment[]>();
    for (const c of commitments) {
      if (c.personId) (byPerson.get(c.personId) ?? byPerson.set(c.personId, []).get(c.personId)!).push(c);
      if (c.clientId) (byClient.get(c.clientId) ?? byClient.set(c.clientId, []).get(c.clientId)!).push(c);
      if (c.projectId) (byProject.get(c.projectId) ?? byProject.set(c.projectId, []).get(c.projectId)!).push(c);
    }

    const commitmentChildren = (list: Commitment[]): MapNode[] =>
      [...list]
        .sort((a, b) => Number(isOverdue(b.deadline, b.status)) - Number(isOverdue(a.deadline, a.status)))
        .map((c) => ({
          id: `commit-${c.id}`,
          label: c.task,
          kind: "commitment" as const,
          color: "#94A3B8",
          overdue: isOverdue(c.deadline, c.status),
          children: [],
        }));

    const mkEntity = (
      type: "person" | "client" | "project",
      color: string,
      byMap: Map<string, Commitment[]>,
    ): MapNode[] =>
      data.nodes
        .filter((n) => n.type === type)
        .map((n) => {
          const eid = String(n.data?.entityId ?? n.id);
          const list = byMap.get(eid) ?? [];
          return {
            id: `${type}-${eid}`,
            label: n.label,
            kind: type,
            color,
            entityId: eid,
            ref: { type, entityId: eid, label: n.label },
            count: list.length,
            overdue: list.some((c) => isOverdue(c.deadline, c.status)),
            children: commitmentChildren(list),
          };
        })
        .sort((a, b) => (b.count ?? 0) - (a.count ?? 0));

    const clients = mkEntity("client", C_CLIENT, byClient);
    const people = mkEntity("person", C_PERSON, byPerson);
    const projects = mkEntity("project", C_PROJECT, byProject);

    const categories: MapNode[] = [];
    if (clients.length)
      categories.push({ id: "cat-clients", label: "Clients", kind: "category", color: C_CLIENT, count: clients.length, children: clients });
    if (people.length)
      categories.push({ id: "cat-people", label: "People", kind: "category", color: C_PERSON, count: people.length, children: people });
    if (projects.length)
      categories.push({ id: "cat-projects", label: "Projects", kind: "category", color: C_PROJECT, count: projects.length, children: projects });

    return {
      id: "root",
      label: businessName || "Your Business",
      kind: "root",
      color: "#6366F1",
      children: categories,
    };
  }, [data, commitments, businessName]);

  // ---- expand / collapse ---------------------------------------------------
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(["root", "cat-clients", "cat-people", "cat-projects"]),
  );
  const toggle = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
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

  // ---- tidy-tree layout (right-expanding) ----------------------------------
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
          links.push({
            id: `${node.id}->${c.id}`,
            x1: x + NODE_W,
            y1: y,
            x2: cp.x,
            y2: cp.y,
            color: node.color,
          });
        }
      }
      return y;
    };
    layout(tree, 0);

    return {
      placed,
      links,
      width: maxDepth * X_GAP + NODE_W + PAD * 2,
      height: Math.max(slot * Y_GAP + PAD * 2, 400),
    };
  }, [tree, expanded]);

  // ---- pan & zoom ----------------------------------------------------------
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const didFit = useRef(false);
  const dragging = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  const fit = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const s = Math.min(vp.clientWidth / width, vp.clientHeight / height, 1.1);
    setScale(s);
    setPan({ x: 24, y: Math.max(0, (vp.clientHeight - height * s) / 2) });
  }, [width, height]);

  useEffect(() => {
    if (!didFit.current && width > 0) {
      fit();
      didFit.current = true;
    }
  }, [fit, width]);

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
    setScale((s) => Math.min(2, Math.max(0.3, s * factor)));
  };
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
      ref={viewportRef}
      onWheel={onWheel}
      onMouseDown={onMouseDown}
      className="relative h-full w-full cursor-grab overflow-hidden bg-background active:cursor-grabbing"
      style={{
        backgroundImage: "radial-gradient(hsl(var(--border)) 1px, transparent 1px)",
        backgroundSize: "22px 22px",
      }}
    >
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`, width, height }}
      >
        {/* connectors */}
        <svg width={width} height={height} className="pointer-events-none absolute left-0 top-0 overflow-visible">
          {links.map((l) => {
            const mx = (l.x1 + l.x2) / 2;
            return (
              <path
                key={l.id}
                d={`M ${l.x1} ${l.y1} C ${mx} ${l.y1}, ${mx} ${l.y2}, ${l.x2} ${l.y2}`}
                fill="none"
                stroke={l.color}
                strokeOpacity={0.35}
                strokeWidth={1.6}
              />
            );
          })}
        </svg>

        {/* nodes */}
        {placed.map(({ node, x, y }) => (
          <MapPill
            key={node.id}
            node={node}
            x={x}
            y={y}
            open={expanded.has(node.id)}
            selected={!!node.entityId && node.entityId === selectedEntityId}
            onToggle={() => node.children.length && toggle(node.id)}
            onOpen={() => node.ref && onOpenNode(node.ref)}
          />
        ))}
      </div>

      {/* controls */}
      <div className="absolute left-4 top-4 z-10 flex gap-1.5">
        <ControlBtn onClick={expandAll} title="Expand all">
          <Plus className="size-3.5" /> Expand
        </ControlBtn>
        <ControlBtn onClick={collapseAll} title="Collapse all">
          <Minus className="size-3.5" /> Collapse
        </ControlBtn>
      </div>
      <div className="absolute bottom-4 right-4 z-10 flex flex-col gap-1">
        <IconBtn onClick={() => setScale((s) => Math.min(2, s * 1.2))} label="Zoom in"><ZoomIn className="size-4" /></IconBtn>
        <IconBtn onClick={() => setScale((s) => Math.max(0.3, s / 1.2))} label="Zoom out"><ZoomOut className="size-4" /></IconBtn>
        <IconBtn onClick={fit} label="Fit"><Maximize2 className="size-4" /></IconBtn>
      </div>
      <p className="pointer-events-none absolute bottom-4 left-4 z-10 text-[11px] text-muted-foreground">
        Click a topic to expand · open the chat icon to ask about it
      </p>
    </div>
  );
}

const KIND_ICON: Record<string, typeof Users> = {
  root: Brain,
  client: Building2,
  person: Users,
  project: FolderKanban,
};

function MapPill({
  node,
  x,
  y,
  open,
  selected,
  onToggle,
  onOpen,
}: {
  node: MapNode;
  x: number;
  y: number;
  open: boolean;
  selected: boolean;
  onToggle: () => void;
  onOpen: () => void;
}) {
  const hasChildren = node.children.length > 0;
  const isEntity = node.kind === "person" || node.kind === "client" || node.kind === "project";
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
      className="absolute flex items-center"
      style={{ left: x, top: y - NODE_H / 2, width: NODE_W, height: NODE_H }}
    >
      <button
        onClick={onToggle}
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
        {/* leading marker */}
        {node.kind === "commitment" ? (
          <span className={cn("size-2 shrink-0 rounded-full", node.overdue ? "bg-danger" : "bg-muted-foreground/50")} />
        ) : Icon ? (
          <Icon
            className="size-3.5 shrink-0"
            style={node.kind === "root" ? undefined : { color: node.color }}
          />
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
          />
        )}
      </button>

      {/* chat affordance for entity nodes */}
      {isEntity && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onOpen();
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

function ControlBtn({ children, onClick, title }: { children: React.ReactNode; onClick: () => void; title: string }) {
  return (
    <button
      onClick={onClick}
      title={title}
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
