"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import useSWR from "swr";
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  RefreshCw,
  Search,
  X,
  Loader2,
  ArrowRight,
  Users,
  Building2,
  FolderKanban,
  AlertTriangle,
  Clock,
  ExternalLink,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/StatusBadge";
import { NodeNotebook } from "@/components/graph/NodeNotebook";
import { MindMap } from "@/components/graph/MindMap";
import { cn } from "@/lib/utils";
import { relativeTime, isOverdue, isDueToday } from "@/lib/dates";
import type { Commitment, GraphData, GraphNode } from "@/lib/types";

// react-force-graph uses the DOM/canvas, so it must not render on the server.
// Cast to any: its prop types are stricter than our loose callback signatures.
const ForceGraph2D = dynamic(() => import("react-force-graph-2d"), { ssr: false }) as any;

// The graph only ever renders these three entity kinds (see the data route).
type GraphNodeType = "person" | "client" | "project";

// "Calm Intelligence" palette.
// Disc color encodes ENTITY TYPE; the ring around it encodes HEALTH.
const TYPE_COLOR: Record<GraphNodeType, string> = {
  person: "#6366F1", // indigo
  client: "#0EA5E9", // sky
  project: "#8B5CF6", // violet
};
type Health = "critical" | "warning" | "healthy" | "idle";
const HEALTH_COLOR: Record<Health, string> = {
  critical: "#EF4444",
  warning: "#F59E0B",
  healthy: "#10B981",
  idle: "#64748B",
};
const HEALTH_LABEL: Record<Health, string> = {
  critical: "Critical",
  warning: "Needs attention",
  healthy: "On track",
  idle: "Idle",
};
const REL_COLOR: Record<string, string> = {
  promised_to: "#F59E0B",
  belongs_to: "#10B981",
  assigned_to: "#6366F1",
};

const BG = "#0A0F1E";

type HealthFilter = "all" | "at-risk" | "overdue";

// ---- small helpers ---------------------------------------------------------

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
function hexToRgba(hex: string, a: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}
function idOf(x: unknown): string {
  return typeof x === "object" && x !== null ? String((x as { id: string }).id) : String(x);
}
function radius(n: GraphNode): number {
  return Math.max(6, Math.min(18, 6 + (n.commitmentCount ?? 0) * 1.5));
}
function dueSoon(c: Commitment): boolean {
  if (c.status === "done" || c.status === "cancelled") return false;
  if (isDueToday(c.deadline)) return true;
  if (!c.deadline) return false;
  const diff = new Date(c.deadline).getTime() - Date.now();
  return diff >= 0 && diff <= 3 * 86_400_000;
}

export default function GraphPage() {
  const [live, setLive] = useState(true);
  const [view, setView] = useState<"map" | "network">("map");

  const { data, error, isLoading, mutate } = useSWR<GraphData>("/api/knowledge-graph/data", {
    refreshInterval: live ? 12_000 : 0,
    revalidateOnFocus: true,
    keepPreviousData: true,
  });
  const { data: commitmentsResp, mutate: mutateCommitments } = useSWR<{ commitments: Commitment[] }>(
    "/api/commitments",
    { refreshInterval: live ? 12_000 : 0, keepPreviousData: true },
  );
  const commitments = useMemo(() => commitmentsResp?.commitments ?? [], [commitmentsResp]);

  const fgRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const didFit = useRef(false);
  const nodeCache = useRef(new Map<string, any>());
  const graphRef = useRef<{ nodes: any[]; links: any[] }>({ nodes: [], links: [] });
  const sigRef = useRef("");

  const [dims, setDims] = useState({ w: 800, h: 600 });
  const [isMobile, setIsMobile] = useState(false);
  const [healthFilter, setHealthFilter] = useState<HealthFilter>("all");
  const [visibleTypes, setVisibleTypes] = useState<Record<GraphNodeType, boolean>>({
    person: true,
    client: true,
    project: true,
  });
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<GraphNode | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [rebuilding, setRebuilding] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [, setTick] = useState(0); // re-render the "updated Xs ago" label

  // Stamp the last-updated time whenever fresh data lands.
  useEffect(() => {
    if (data) setUpdatedAt(new Date().toISOString());
  }, [data]);

  // Keep the "updated Xs ago" label ticking.
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 5_000);
    return () => clearInterval(id);
  }, []);

  // Measure container + detect mobile.
  useEffect(() => {
    const measure = () => {
      setIsMobile(window.innerWidth < 768);
      if (containerRef.current) {
        setDims({ w: containerRef.current.clientWidth, h: containerRef.current.clientHeight });
      }
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [isLoading]);

  // Gentle auto-rebuild while Live (keeps risk scores + new entities fresh).
  useEffect(() => {
    if (!live) return;
    const id = setInterval(async () => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      try {
        await fetch("/api/knowledge-graph/build", { method: "POST" });
      } catch {
        /* ignore — next tick retries */
      }
      mutate();
      mutateCommitments();
    }, 60_000);
    return () => clearInterval(id);
  }, [live, mutate, mutateCommitments]);

  // commitments grouped by linked entity id.
  const byEntity = useMemo(() => {
    const m = new Map<string, Commitment[]>();
    const push = (id: string | null | undefined, c: Commitment) => {
      if (!id) return;
      const arr = m.get(id) ?? [];
      arr.push(c);
      m.set(id, arr);
    };
    for (const c of commitments) {
      push(c.personId, c);
      push(c.clientId, c);
      push(c.projectId, c);
    }
    return m;
  }, [commitments]);

  const healthOf = useMemo(() => {
    return (n: GraphNode): Health => {
      const eid = String(n.data?.entityId ?? "");
      const list = byEntity.get(eid) ?? [];
      const open = list.filter((c) => c.status === "open" || c.status === "overdue");
      let h: Health = open.length ? "healthy" : "idle";
      if (open.some((c) => dueSoon(c))) h = "warning";
      if (list.some((c) => isOverdue(c.deadline, c.status))) h = "critical";
      if (n.type === "client") {
        const risk = n.riskScore ?? 0;
        if (risk >= 60) h = "critical";
        else if (risk >= 30 && h !== "critical") h = "warning";
      }
      return h;
    };
  }, [byEntity]);

  const overdueEntityIds = useMemo(() => {
    const set = new Set<string>();
    for (const c of commitments) {
      if (isOverdue(c.deadline, c.status)) {
        if (c.personId) set.add(c.personId);
        if (c.clientId) set.add(c.clientId);
        if (c.projectId) set.add(c.projectId);
      }
    }
    return set;
  }, [commitments]);

  // adjacency for hover-neighbor highlighting.
  const adjacency = useMemo(() => {
    const m = new Map<string, Set<string>>();
    if (!data) return m;
    for (const e of data.edges) {
      if (!m.has(e.source)) m.set(e.source, new Set());
      if (!m.has(e.target)) m.set(e.target, new Set());
      m.get(e.source)!.add(e.target);
      m.get(e.target)!.add(e.source);
    }
    return m;
  }, [data]);

  // Build (and filter) graphData — reuse cached node objects so positions are
  // preserved across live refreshes (the graph never "jumps").
  const graphData = useMemo(() => {
    if (!data) {
      graphRef.current = { nodes: [], links: [] };
      sigRef.current = "";
      return graphRef.current;
    }
    const cache = nodeCache.current;

    // prune entities that truly disappeared
    const allIds = new Set(data.nodes.map((n) => n.id));
    for (const key of Array.from(cache.keys())) if (!allIds.has(key)) cache.delete(key);

    let visible = data.nodes.filter((n) => visibleTypes[n.type as GraphNodeType]);

    if (healthFilter === "at-risk" || healthFilter === "overdue") {
      const idSet = new Set(visible.map((n) => n.id));
      const keep = new Set(
        visible
          .filter((n) =>
            healthFilter === "overdue"
              ? overdueEntityIds.has(String(n.data?.entityId))
              : healthOf(n) === "critical" || healthOf(n) === "warning",
          )
          .map((n) => n.id),
      );
      for (const e of data.edges) {
        if (keep.has(e.source) && idSet.has(e.target)) keep.add(e.target);
        if (keep.has(e.target) && idSet.has(e.source)) keep.add(e.source);
      }
      visible = visible.filter((n) => keep.has(n.id));
    }

    const nodes = visible.map((n) => {
      const health = healthOf(n);
      const prev = cache.get(n.id);
      if (prev) {
        Object.assign(prev, {
          label: n.label,
          type: n.type,
          riskScore: n.riskScore,
          commitmentCount: n.commitmentCount,
          data: n.data,
          health,
        });
        return prev;
      }
      const obj = { ...n, health };
      cache.set(n.id, obj);
      return obj;
    });

    const nodeIds = new Set(nodes.map((n) => n.id));
    const links = data.edges
      .filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target))
      .map((e) => ({ ...e }));

    // Only hand the force graph a NEW object when the structure changes; on a
    // live refresh with the same nodes/links we keep the stable reference (and
    // the health we just mutated above) so the layout doesn't reheat/wiggle.
    const sig =
      nodes
        .map((n) => n.id)
        .sort()
        .join(",") +
      "|" +
      links
        .map((l) => l.id)
        .sort()
        .join(",");
    if (sig === sigRef.current) return graphRef.current;
    sigRef.current = sig;
    graphRef.current = { nodes, links };
    return graphRef.current;
  }, [data, visibleTypes, healthFilter, healthOf, overdueEntityIds]);

  // Apply gentle forces for a calmer layout once the engine exists.
  useEffect(() => {
    const fg = fgRef.current;
    if (!fg || graphData.nodes.length === 0) return;
    try {
      fg.d3Force("charge")?.strength(-230);
      fg.d3Force("link")?.distance(75);
    } catch {
      /* engine not ready yet */
    }
  }, [graphData.nodes.length]);

  const focusId = hoveredId ?? selected?.id ?? null;
  const focusNeighbors = useMemo(() => {
    if (!focusId) return null;
    const s = new Set<string>([focusId]);
    for (const id of adjacency.get(focusId) ?? []) s.add(id);
    return s;
  }, [focusId, adjacency]);

  async function rebuild() {
    setRebuilding(true);
    try {
      await fetch("/api/knowledge-graph/build", { method: "POST" });
      await Promise.all([mutate(), mutateCommitments()]);
    } finally {
      setRebuilding(false);
    }
  }

  const selectedCommitments = useMemo(() => {
    if (!selected) return [];
    const eid = String(selected.data?.entityId);
    return commitments.filter((c) =>
      selected.type === "person"
        ? c.personId === eid
        : selected.type === "client"
          ? c.clientId === eid
          : c.projectId === eid,
    );
  }, [selected, commitments]);

  const healthSummary = useMemo(() => {
    let critical = 0;
    let warning = 0;
    for (const n of graphData.nodes) {
      if (n.health === "critical") critical++;
      else if (n.health === "warning") warning++;
    }
    return { critical, warning };
  }, [graphData, healthOf]);

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4 md:px-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Knowledge Graph</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            How people, clients, projects, and commitments connect — live.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* View toggle: NotebookLM-style mind map vs force network */}
          <div className="flex items-center gap-0.5 rounded-lg border border-border p-0.5">
            <button
              onClick={() => setView("map")}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                view === "map" ? "bg-brand text-white" : "text-muted-foreground hover:text-foreground",
              )}
            >
              Mind map
            </button>
            <button
              onClick={() => setView("network")}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                view === "network" ? "bg-brand text-white" : "text-muted-foreground hover:text-foreground",
              )}
            >
              Network
            </button>
          </div>

          {data && (
            <div className="hidden items-center gap-1 sm:flex">
              <Badge variant="blue">{data.stats.totalPeople} people</Badge>
              <Badge variant="green">{data.stats.totalClients} clients</Badge>
              <Badge variant="secondary">{data.stats.totalProjects} projects</Badge>
              {healthSummary.critical > 0 && (
                <Badge variant="red">{healthSummary.critical} critical</Badge>
              )}
            </div>
          )}

          {/* Live indicator + toggle */}
          <button
            onClick={() => setLive((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              live
                ? "border-success/40 bg-success/10 text-success"
                : "border-border bg-background text-muted-foreground hover:bg-accent",
            )}
            title={live ? "Live updates on — click to pause" : "Paused — click to resume live updates"}
          >
            <span className="relative flex size-2">
              {live && (
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-75" />
              )}
              <span
                className={cn(
                  "relative inline-flex size-2 rounded-full",
                  live ? "bg-success" : "bg-muted-foreground",
                )}
              />
            </span>
            {live ? "Live" : "Paused"}
          </button>

          {updatedAt && (
            <span className="hidden items-center gap-1 text-xs text-muted-foreground md:inline-flex">
              <Clock className="size-3" />
              {relativeTime(updatedAt) === "Today" ? "just now" : `updated ${relativeTime(updatedAt)}`}
            </span>
          )}

          <Button variant="outline" size="sm" onClick={rebuild} disabled={rebuilding}>
            <RefreshCw className={cn("size-4", rebuilding && "animate-spin")} />
            Rebuild
          </Button>
        </div>
      </header>

      {/* Graph + side panel */}
      <div className="relative flex flex-1 overflow-hidden">
        <div ref={containerRef} className="relative flex-1" style={{ backgroundColor: BG }}>
          {isLoading && !data ? (
            <div className="flex h-full items-center justify-center text-slate-400">
              <Loader2 className="size-5 animate-spin" />
            </div>
          ) : error ? (
            <div className="flex h-full items-center justify-center text-slate-400">
              Failed to load graph.
            </div>
          ) : (view === "map" ? !data || data.nodes.length === 0 : graphData.nodes.length === 0) ? (
            <EmptyGraph rebuilding={rebuilding} onBuild={rebuild} hasData={!!data && data.nodes.length > 0} />
          ) : isMobile ? (
            <MobileList data={data!} healthOf={healthOf} onSelect={setSelected} />
          ) : view === "map" ? (
            <MindMap
              data={data!}
              commitments={commitments}
              selectedEntityId={selected ? String(selected.data?.entityId ?? "") : null}
              onOpenNode={(ref) => {
                const match = data?.nodes.find(
                  (n) => n.type === ref.type && String(n.data?.entityId ?? "") === ref.entityId,
                );
                if (match) setSelected(match);
              }}
            />
          ) : (
            <>
              {/* Subtle vignette for depth */}
              <div
                className="pointer-events-none absolute inset-0 z-0"
                style={{
                  background:
                    "radial-gradient(ellipse at 50% 35%, rgba(99,102,241,0.10), transparent 60%)",
                }}
              />

              <ForceGraph2D
                ref={fgRef}
                width={dims.w}
                height={dims.h}
                graphData={graphData}
                backgroundColor={BG}
                nodeRelSize={1}
                nodeVal={(n: any) => radius(n)}
                autoPauseRedraw={false}
                cooldownTime={5000}
                d3VelocityDecay={0.28}
                onEngineStop={() => {
                  if (!didFit.current) {
                    fgRef.current?.zoomToFit(500, 70);
                    didFit.current = true;
                  }
                }}
                nodeLabel={() => ""}
                onNodeHover={(n: any) => {
                  setHoveredId(n ? n.id : null);
                  if (containerRef.current) {
                    containerRef.current.style.cursor = n ? "pointer" : "default";
                  }
                }}
                onNodeClick={(n: any) => setSelected(n)}
                onBackgroundClick={() => setSelected(null)}
                linkColor={(l: any) => {
                  const base = REL_COLOR[l.relationship] ?? "#475569";
                  if (!focusNeighbors) return hexToRgba(base, 0.4);
                  const on = focusNeighbors.has(idOf(l.source)) && focusNeighbors.has(idOf(l.target));
                  return hexToRgba(base, on ? 0.95 : 0.06);
                }}
                linkWidth={(l: any) => {
                  if (!focusNeighbors) return 1;
                  const on = focusNeighbors.has(idOf(l.source)) && focusNeighbors.has(idOf(l.target));
                  return on ? 2.4 : 0.5;
                }}
                linkLineDash={(l: any) => (l.relationship === "assigned_to" ? [4, 3] : null)}
                linkDirectionalParticles={(l: any) => {
                  if (!focusNeighbors) return 0;
                  const on = focusNeighbors.has(idOf(l.source)) && focusNeighbors.has(idOf(l.target));
                  return on ? 3 : 0;
                }}
                linkDirectionalParticleWidth={2}
                linkDirectionalParticleColor={(l: any) => REL_COLOR[l.relationship] ?? "#94a3b8"}
                nodePointerAreaPaint={(node: any, color: string, ctx: CanvasRenderingContext2D) => {
                  ctx.fillStyle = color;
                  ctx.beginPath();
                  ctx.arc(node.x, node.y, radius(node) + 4, 0, 2 * Math.PI);
                  ctx.fill();
                }}
                nodeCanvasObjectMode={() => "replace"}
                nodeCanvasObject={(node: any, ctx: CanvasRenderingContext2D, scale: number) => {
                  const r = radius(node);
                  const type = node.type as GraphNodeType;
                  const health = (node.health as Health) ?? "idle";
                  const matches =
                    query.length > 1 && node.label.toLowerCase().includes(query.toLowerCase());
                  const inFocus = !focusNeighbors || focusNeighbors.has(node.id);
                  const dimmed = (query.length > 1 && !matches) || !inFocus;
                  const isSelected = selected?.id === node.id;

                  ctx.globalAlpha = dimmed ? 0.16 : 1;

                  // Pulsing glow for critical nodes.
                  if (health === "critical" && !dimmed) {
                    const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 360);
                    ctx.beginPath();
                    ctx.arc(node.x, node.y, r + 5 + pulse * 4, 0, 2 * Math.PI);
                    ctx.fillStyle = hexToRgba(HEALTH_COLOR.critical, 0.1 + pulse * 0.12);
                    ctx.fill();
                  }

                  // Type-colored disc.
                  ctx.beginPath();
                  ctx.arc(node.x, node.y, r, 0, 2 * Math.PI);
                  ctx.fillStyle = TYPE_COLOR[type] ?? "#64748b";
                  ctx.fill();

                  // Health ring.
                  ctx.beginPath();
                  ctx.arc(node.x, node.y, r + 2.5, 0, 2 * Math.PI);
                  ctx.lineWidth = 2.5;
                  ctx.strokeStyle = HEALTH_COLOR[health];
                  ctx.stroke();

                  // Selection / search emphasis (outer white ring).
                  if (isSelected || matches) {
                    ctx.beginPath();
                    ctx.arc(node.x, node.y, r + 5.5, 0, 2 * Math.PI);
                    ctx.lineWidth = 1.5;
                    ctx.strokeStyle = "#ffffff";
                    ctx.stroke();
                  }

                  // Initials.
                  if (r >= 6) {
                    ctx.fillStyle = "#ffffff";
                    ctx.font = `600 ${Math.max(r * 0.9, 4)}px ui-sans-serif, system-ui, sans-serif`;
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.fillText(initials(node.label), node.x, node.y);
                  }

                  // Label below (only when readable or focused).
                  if (scale >= 1 || isSelected || matches || node.id === hoveredId) {
                    const fontSize = Math.max(11 / scale, 3);
                    ctx.font = `${fontSize}px ui-sans-serif, system-ui, sans-serif`;
                    ctx.fillStyle = "#cbd5e1";
                    ctx.textAlign = "center";
                    ctx.textBaseline = "top";
                    ctx.fillText(node.label, node.x, node.y + r + 4);
                  }

                  ctx.globalAlpha = 1;
                }}
              />

              {/* Floating control bar */}
              <div className="absolute left-1/2 top-3 z-10 flex max-w-[calc(100%-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-full border border-white/10 bg-slate-900/70 px-2 py-1.5 backdrop-blur-md">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Find a person or client…"
                    className="h-8 w-44 rounded-full border-0 bg-white/5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                  />
                </div>

                <span className="h-5 w-px bg-white/10" />

                <TypePill
                  active={visibleTypes.person}
                  color={TYPE_COLOR.person}
                  icon={<Users className="size-3.5" />}
                  label="People"
                  onClick={() => setVisibleTypes((v) => ({ ...v, person: !v.person }))}
                />
                <TypePill
                  active={visibleTypes.client}
                  color={TYPE_COLOR.client}
                  icon={<Building2 className="size-3.5" />}
                  label="Clients"
                  onClick={() => setVisibleTypes((v) => ({ ...v, client: !v.client }))}
                />
                <TypePill
                  active={visibleTypes.project}
                  color={TYPE_COLOR.project}
                  icon={<FolderKanban className="size-3.5" />}
                  label="Projects"
                  onClick={() => setVisibleTypes((v) => ({ ...v, project: !v.project }))}
                />

                <span className="h-5 w-px bg-white/10" />

                <HealthPill
                  active={healthFilter === "at-risk"}
                  label="At-risk"
                  color={HEALTH_COLOR.warning}
                  onClick={() => setHealthFilter((f) => (f === "at-risk" ? "all" : "at-risk"))}
                />
                <HealthPill
                  active={healthFilter === "overdue"}
                  label="Overdue"
                  color={HEALTH_COLOR.critical}
                  onClick={() => setHealthFilter((f) => (f === "overdue" ? "all" : "overdue"))}
                />
              </div>

              {/* Zoom controls */}
              <div className="absolute bottom-4 right-4 z-10 flex flex-col gap-1">
                <Button
                  variant="secondary"
                  size="icon"
                  className="size-8"
                  onClick={() => fgRef.current?.zoom(fgRef.current.zoom() * 1.4, 300)}
                  aria-label="Zoom in"
                >
                  <ZoomIn className="size-4" />
                </Button>
                <Button
                  variant="secondary"
                  size="icon"
                  className="size-8"
                  onClick={() => fgRef.current?.zoom(fgRef.current.zoom() / 1.4, 300)}
                  aria-label="Zoom out"
                >
                  <ZoomOut className="size-4" />
                </Button>
                <Button
                  variant="secondary"
                  size="icon"
                  className="size-8"
                  onClick={() => fgRef.current?.zoomToFit(400, 70)}
                  aria-label="Reset view"
                >
                  <Maximize2 className="size-4" />
                </Button>
              </div>

              {/* Legend */}
              <Legend />
            </>
          )}
        </div>

        {/* NotebookLM-style node panel: grounded chat + insights + recommendations */}
        <NodeNotebook
          nodeRef={
            selected
              ? {
                  type: selected.type as "person" | "client" | "project",
                  entityId: String(selected.data?.entityId ?? ""),
                  label: selected.label,
                }
              : null
          }
          onClose={() => setSelected(null)}
          onExplore={(ref) => {
            const match = data?.nodes.find(
              (n) => n.type === ref.type && String(n.data?.entityId ?? "") === ref.entityId,
            );
            if (match) setSelected(match);
          }}
        />
      </div>
    </div>
  );
}

// ---- control-bar pills -----------------------------------------------------

function TypePill({
  active,
  color,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  color: string;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors",
        active ? "text-slate-100" : "text-slate-500 hover:text-slate-300",
      )}
      style={active ? { backgroundColor: hexToRgba(color, 0.18) } : undefined}
      aria-pressed={active}
    >
      <span style={{ color: active ? color : undefined }}>{icon}</span>
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function HealthPill({
  active,
  color,
  label,
  onClick,
}: {
  active: boolean;
  color: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors",
        active ? "text-slate-100" : "text-slate-500 hover:text-slate-300",
      )}
      style={active ? { backgroundColor: hexToRgba(color, 0.18) } : undefined}
      aria-pressed={active}
    >
      <span className="inline-block size-2 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </button>
  );
}

// ---- legend ----------------------------------------------------------------

function Legend() {
  const [open, setOpen] = useState(true);
  return (
    <div className="absolute bottom-4 left-4 z-10 rounded-xl border border-white/10 bg-slate-900/70 text-xs text-slate-300 backdrop-blur-md">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-6 px-3 py-2 font-medium"
      >
        Legend
        <span className="text-slate-500">{open ? "–" : "+"}</span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-white/10 px-3 py-2.5">
          <div>
            <p className="mb-1 text-[10px] uppercase tracking-wide text-slate-500">Type</p>
            <div className="space-y-1">
              <LegendRow color={TYPE_COLOR.person} label="Person" />
              <LegendRow color={TYPE_COLOR.client} label="Client" />
              <LegendRow color={TYPE_COLOR.project} label="Project" />
            </div>
          </div>
          <div>
            <p className="mb-1 text-[10px] uppercase tracking-wide text-slate-500">Health (ring)</p>
            <div className="space-y-1">
              <LegendRow ring color={HEALTH_COLOR.healthy} label="On track" />
              <LegendRow ring color={HEALTH_COLOR.warning} label="Needs attention" />
              <LegendRow ring color={HEALTH_COLOR.critical} label="Critical" />
              <LegendRow ring color={HEALTH_COLOR.idle} label="Idle" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LegendRow({ color, label, ring }: { color: string; label: string; ring?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span
        className="inline-block size-3 rounded-full"
        style={
          ring
            ? { border: `2px solid ${color}`, backgroundColor: "transparent" }
            : { backgroundColor: color }
        }
      />
      {label}
    </div>
  );
}

// ---- side panel ------------------------------------------------------------

function SidePanel({
  node,
  health,
  commitments,
  neighbors,
  onClose,
}: {
  node: GraphNode | null;
  health: Health;
  commitments: Commitment[];
  neighbors: number;
  onClose: () => void;
}) {
  const open = !!node;
  const overdue = commitments.filter((c) => isOverdue(c.deadline, c.status)).length;
  const ringColor = HEALTH_COLOR[health];
  const entityId = node ? String(node.data?.entityId ?? "") : "";

  return (
    <aside
      className={cn(
        "absolute right-0 top-0 z-20 flex h-full w-full max-w-sm flex-col border-l border-border bg-card shadow-2xl transition-transform duration-200 ease-out",
        open ? "translate-x-0" : "pointer-events-none translate-x-full",
      )}
      aria-hidden={!open}
    >
      {node && (
        <>
          <div className="flex items-start justify-between gap-2 border-b border-border p-4">
            <div className="flex items-center gap-3">
              <div
                className={cn("relative flex size-12 items-center justify-center rounded-full text-white", health === "critical" && "animate-pulse")}
                style={{
                  backgroundColor: TYPE_COLOR[node.type as GraphNodeType] ?? "#64748b",
                  boxShadow: `0 0 0 3px ${ringColor}`,
                }}
              >
                <span className="text-sm font-semibold">{initials(node.label)}</span>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      node.type === "client" ? "green" : node.type === "project" ? "secondary" : "blue"
                    }
                  >
                    {node.type}
                  </Badge>
                  <span className="text-xs font-medium" style={{ color: ringColor }}>
                    {HEALTH_LABEL[health]}
                  </span>
                </div>
                <h2 className="mt-1 text-lg font-semibold leading-tight">{node.label}</h2>
              </div>
            </div>
            <Button variant="ghost" size="icon" className="size-8 shrink-0" onClick={onClose} aria-label="Close">
              <X className="size-4" />
            </Button>
          </div>

          <div className="grid grid-cols-3 gap-2 border-b border-border p-4 text-center">
            <Stat label="Commitments" value={commitments.length} />
            <Stat label="Overdue" value={overdue} accent={overdue > 0} />
            {node.type === "client" ? (
              <Stat label="Risk" value={node.riskScore ?? 0} accent={(node.riskScore ?? 0) >= 60} />
            ) : (
              <Stat label="Links" value={neighbors} />
            )}
          </div>

          {/* Health bar */}
          <div className="border-b border-border px-4 py-3">
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Health</span>
              <span style={{ color: ringColor }}>{HEALTH_LABEL[health]}</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width:
                    health === "critical"
                      ? "100%"
                      : health === "warning"
                        ? "60%"
                        : health === "healthy"
                          ? "30%"
                          : "8%",
                  backgroundColor: ringColor,
                }}
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Commitments
            </p>
            <div className="space-y-2">
              {commitments.length === 0 && (
                <p className="text-sm text-muted-foreground">None linked yet.</p>
              )}
              {commitments.map((c) => {
                const od = isOverdue(c.deadline, c.status);
                return (
                  <div key={c.id} className="rounded-lg border border-border p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">{c.owner}</span>
                      <StatusBadge status={c.status} />
                    </div>
                    <p className="mt-1 text-sm text-foreground/80">{c.task}</p>
                    {c.deadline && (
                      <p
                        className={cn(
                          "mt-1 inline-flex items-center gap-1 text-xs",
                          od ? "font-medium text-danger" : "text-muted-foreground",
                        )}
                      >
                        {od && <AlertTriangle className="size-3" />}
                        {relativeTime(c.deadline)}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 border-t border-border p-4">
            {node.type === "client" && entityId && (
              <Link href={`/clients/${entityId}`}>
                <Button className="w-full">
                  Open client <ExternalLink className="size-4" />
                </Button>
              </Link>
            )}
            <Link href="/dashboard">
              <Button variant="outline" className="w-full">
                View all commitments <ArrowRight className="size-4" />
              </Button>
            </Link>
          </div>
        </>
      )}
    </aside>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div>
      <div className={cn("font-mono text-xl font-bold", accent && "text-danger")}>
        {value}
      </div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}

// ---- empty state -----------------------------------------------------------

function EmptyGraph({
  rebuilding,
  onBuild,
  hasData,
}: {
  rebuilding: boolean;
  onBuild: () => void;
  hasData: boolean;
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="flex size-16 items-center justify-center rounded-2xl bg-white/5">
        <FolderKanban className="size-8 text-slate-400" />
      </div>
      <div>
        <p className="text-base font-medium text-slate-200">
          {hasData ? "No entities match these filters" : "Your knowledge graph is empty"}
        </p>
        <p className="mt-1 max-w-sm text-sm text-slate-400">
          {hasData
            ? "Try turning a type back on or clearing the at-risk / overdue filter."
            : "It builds automatically from your commitments — capture a few, then build the graph to see how people, clients, and projects connect."}
        </p>
      </div>
      {!hasData && (
        <Button onClick={onBuild} disabled={rebuilding}>
          {rebuilding ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
          Build graph
        </Button>
      )}
    </div>
  );
}

// ---- mobile fallback -------------------------------------------------------

function MobileList({
  data,
  healthOf,
  onSelect,
}: {
  data: GraphData;
  healthOf: (n: GraphNode) => Health;
  onSelect: (n: GraphNode) => void;
}) {
  const clients = data.nodes
    .filter((n) => n.type === "client")
    .sort((a, b) => (b.riskScore ?? 0) - (a.riskScore ?? 0));
  const people = data.nodes
    .filter((n) => n.type === "person")
    .sort((a, b) => (b.commitmentCount ?? 0) - (a.commitmentCount ?? 0));

  return (
    <div className="h-full overflow-y-auto bg-background p-4">
      <Section title="Clients (by risk)">
        {clients.map((n) => (
          <Row key={n.id} node={n} health={healthOf(n)} onClick={() => onSelect(n)}>
            <Badge variant={(n.riskScore ?? 0) >= 60 ? "red" : "green"}>risk {n.riskScore ?? 0}</Badge>
          </Row>
        ))}
      </Section>
      <Section title="People (by commitments)">
        {people.map((n) => (
          <Row key={n.id} node={n} health={healthOf(n)} onClick={() => onSelect(n)}>
            <Badge variant="blue">{n.commitmentCount ?? 0}</Badge>
          </Row>
        ))}
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-4">
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</p>
      <Card className="divide-y divide-border">{children}</Card>
    </div>
  );
}

function Row({
  node,
  health,
  onClick,
  children,
}: {
  node: GraphNode;
  health: Health;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center justify-between gap-2 p-3 text-left hover:bg-accent"
    >
      <span className="flex items-center gap-2.5">
        <span
          className="flex size-8 items-center justify-center rounded-full text-xs font-semibold text-white"
          style={{
            backgroundColor: TYPE_COLOR[node.type as GraphNodeType],
            boxShadow: `0 0 0 2px ${HEALTH_COLOR[health]}`,
          }}
        >
          {initials(node.label)}
        </span>
        <span className="text-sm font-medium">{node.label}</span>
      </span>
      {children}
    </button>
  );
}
