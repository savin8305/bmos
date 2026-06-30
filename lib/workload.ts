import { differenceInCalendarDays } from "date-fns";
import { prisma } from "./prisma";
import { isOverdue } from "./dates";

/**
 * Phase 17 — Capacity & Workload Intelligence (single-tenant, computed live).
 *
 * Phase 7 (Continuity) measures who is *irreplaceable*; this measures who is
 * *underwater right now*. It groups open commitments by owner, models each
 * person's load against a capacity baseline, flags burnout/deadline crunches,
 * scores how evenly work is distributed across the team, and proposes concrete
 * rebalancing moves. Fully deterministic — no LLM, no new tables.
 */

const DEFAULT_CAPACITY = 8; // weighted concurrent open items ≈ "100% loaded"

export type LoadStatus = "overloaded" | "busy" | "balanced" | "light";
export type BurnoutRisk = "high" | "medium" | "none";

export interface OwnerItem {
  id: string;
  task: string;
  client: string | null;
  deadline: string | null;
  priority: string;
  status: string;
}

export interface WorkloadOwner {
  name: string;
  role: string | null;
  open: number;
  overdue: number;
  dueThisWeek: number; // due within the next 7 days (incl. today)
  highPriority: number;
  undated: number;
  clients: number;
  weightedLoad: number;
  loadPct: number; // vs capacity; can exceed 100
  status: LoadStatus;
  burnout: BurnoutRisk;
  crunch: string | null;
  topItems: OwnerItem[];
}

export interface RebalanceSuggestion {
  from: string;
  to: string;
  task: string;
  reason: string;
}

export interface WorkloadData {
  generatedAt: string;
  capacity: number;
  totalOpen: number;
  totalOverdue: number;
  teamLoadPct: number; // average load across active owners
  owners: WorkloadOwner[];
  overloadedCount: number;
  lightCount: number;
  balanceIndex: number; // 0-100, higher = more evenly distributed
  suggestions: RebalanceSuggestion[];
}

interface RichItem extends OwnerItem {
  daysToDeadline: number | null;
  urgency: number; // higher = more urgent
  moveability: number; // higher = easier to hand off
}

function statusOf(loadPct: number): LoadStatus {
  if (loadPct >= 110) return "overloaded";
  if (loadPct >= 75) return "busy";
  if (loadPct >= 40) return "balanced";
  return "light";
}

export async function getWorkloadData(
  opts: { capacity?: number } = {},
): Promise<WorkloadData> {
  const capacity = opts.capacity && opts.capacity > 0 ? opts.capacity : DEFAULT_CAPACITY;
  const now = new Date();

  const [commitments, people] = await Promise.all([
    prisma.commitment.findMany({
      where: { status: { in: ["open", "overdue"] } },
      select: {
        id: true,
        task: true,
        owner: true,
        client: true,
        deadline: true,
        priority: true,
        status: true,
      },
    }),
    prisma.person.findMany({ select: { name: true, role: true } }),
  ]);

  const roleByName = new Map(people.map((p) => [p.name.toLowerCase(), p.role]));

  // Group rich items by owner.
  const byOwner = new Map<string, RichItem[]>();
  for (const c of commitments) {
    const owner = c.owner?.trim() || "Unassigned";
    const daysToDeadline =
      c.deadline != null ? differenceInCalendarDays(c.deadline, now) : null;
    const overdue = isOverdue(c.deadline, c.status);
    const highPrio = c.priority === "high";

    // Urgency: overdue first, then soonest deadline, then high priority.
    let urgency = 0;
    if (overdue) urgency += 100;
    if (daysToDeadline != null) urgency += Math.max(0, 30 - Math.min(30, daysToDeadline));
    if (highPrio) urgency += 15;

    // Moveability: low priority, undated, or far-off items are easiest to hand off.
    let moveability = 50;
    if (highPrio) moveability -= 25;
    if (overdue) moveability -= 20; // reassigning a late item mid-flight is risky
    if (daysToDeadline == null) moveability += 20;
    else if (daysToDeadline > 14) moveability += 15;
    else if (daysToDeadline <= 3) moveability -= 15;

    const item: RichItem = {
      id: c.id,
      task: c.task,
      client: c.client,
      deadline: c.deadline ? c.deadline.toISOString() : null,
      priority: c.priority,
      status: overdue ? "overdue" : c.status,
      daysToDeadline,
      urgency,
      moveability,
    };
    const arr = byOwner.get(owner) ?? [];
    arr.push(item);
    byOwner.set(owner, arr);
  }

  // Build owner cards.
  const owners: WorkloadOwner[] = [];
  for (const [name, items] of byOwner) {
    const open = items.length;
    const overdue = items.filter((i) => i.status === "overdue").length;
    const dueThisWeek = items.filter(
      (i) => i.daysToDeadline != null && i.daysToDeadline >= 0 && i.daysToDeadline <= 7,
    ).length;
    const highPriority = items.filter((i) => i.priority === "high").length;
    const undated = items.filter((i) => i.deadline == null).length;
    const clients = new Set(items.map((i) => i.client).filter(Boolean)).size;

    const weightedLoad =
      open + overdue * 1.5 + highPriority * 0.5 + dueThisWeek * 0.5;
    const loadPct = Math.round((weightedLoad / capacity) * 100);

    let burnout: BurnoutRisk = "none";
    if (overdue >= 3 || loadPct >= 140 || (overdue >= 1 && dueThisWeek >= 3)) burnout = "high";
    else if (overdue >= 1 || loadPct >= 100 || dueThisWeek >= 4) burnout = "medium";

    let crunch: string | null = null;
    if (dueThisWeek >= 2) {
      crunch = `${dueThisWeek} deadline${dueThisWeek === 1 ? "" : "s"} in the next 7 days`;
    } else if (overdue > 0) {
      crunch = `${overdue} item${overdue === 1 ? "" : "s"} already overdue`;
    }

    const topItems = [...items]
      .sort((a, b) => b.urgency - a.urgency)
      .slice(0, 8)
      .map(({ id, task, client, deadline, priority, status }) => ({
        id,
        task,
        client,
        deadline,
        priority,
        status,
      }));

    owners.push({
      name,
      role: roleByName.get(name.toLowerCase()) ?? null,
      open,
      overdue,
      dueThisWeek,
      highPriority,
      undated,
      clients,
      weightedLoad: Math.round(weightedLoad * 10) / 10,
      loadPct,
      status: statusOf(loadPct),
      burnout,
      crunch,
      topItems,
    });
  }

  owners.sort((a, b) => b.loadPct - a.loadPct);

  const totalOpen = commitments.length;
  const totalOverdue = commitments.filter((c) => isOverdue(c.deadline, c.status)).length;
  const teamLoadPct = owners.length
    ? Math.round(owners.reduce((s, o) => s + o.loadPct, 0) / owners.length)
    : 0;
  const overloadedCount = owners.filter((o) => o.status === "overloaded").length;
  const lightCount = owners.filter((o) => o.status === "light").length;

  // Balance index: lower spread of load across owners = better balance.
  let balanceIndex = 100;
  if (owners.length > 1) {
    const mean = owners.reduce((s, o) => s + o.loadPct, 0) / owners.length;
    const variance =
      owners.reduce((s, o) => s + (o.loadPct - mean) ** 2, 0) / owners.length;
    const stdev = Math.sqrt(variance);
    balanceIndex = Math.max(0, Math.min(100, Math.round(100 - stdev)));
  }

  const suggestions = buildRebalanceSuggestions(byOwner, owners);

  return {
    generatedAt: now.toISOString(),
    capacity,
    totalOpen,
    totalOverdue,
    teamLoadPct,
    owners,
    overloadedCount,
    lightCount,
    balanceIndex,
    suggestions,
  };
}

/**
 * Deterministic rebalancing: move the most-moveable items off overloaded owners
 * to lighter owners, preferring a receiver who already serves the same client.
 */
function buildRebalanceSuggestions(
  byOwner: Map<string, RichItem[]>,
  owners: WorkloadOwner[],
): RebalanceSuggestion[] {
  const overloaded = owners.filter((o) => o.status === "overloaded");
  const receivers = owners
    .filter((o) => o.status === "light" || o.status === "balanced")
    .sort((a, b) => a.loadPct - b.loadPct);
  if (!overloaded.length || !receivers.length) return [];

  // Each receiver's client set (for context-preserving handoffs).
  const clientsByOwner = new Map<string, Set<string>>();
  for (const [name, items] of byOwner) {
    clientsByOwner.set(
      name,
      new Set(items.map((i) => i.client).filter((c): c is string => !!c)),
    );
  }

  // Tentative extra load assigned to each receiver this pass (don't overfill).
  const assigned = new Map<string, number>(receivers.map((r) => [r.name, 0]));
  const suggestions: RebalanceSuggestion[] = [];

  for (const over of overloaded) {
    const items = [...(byOwner.get(over.name) ?? [])].sort(
      (a, b) => b.moveability - a.moveability,
    );
    let movedForThisOwner = 0;
    for (const item of items) {
      if (movedForThisOwner >= 2 || suggestions.length >= 6) break;

      // Prefer a receiver who already works with this client.
      const candidates = receivers
        .filter((r) => (assigned.get(r.name) ?? 0) < 3)
        .sort((a, b) => {
          const aShares = item.client && clientsByOwner.get(a.name)?.has(item.client) ? 1 : 0;
          const bShares = item.client && clientsByOwner.get(b.name)?.has(item.client) ? 1 : 0;
          if (aShares !== bShares) return bShares - aShares;
          return (
            a.loadPct + (assigned.get(a.name) ?? 0) * 10 -
            (b.loadPct + (assigned.get(b.name) ?? 0) * 10)
          );
        });
      const receiver = candidates[0];
      if (!receiver) break;
      if (receiver.name === over.name) continue;

      const shares = item.client && clientsByOwner.get(receiver.name)?.has(item.client);
      suggestions.push({
        from: over.name,
        to: receiver.name,
        task: item.task,
        reason: shares
          ? `${receiver.name} already works with ${item.client} (load ${receiver.loadPct}% vs ${over.loadPct}%).`
          : `${receiver.name} has capacity (load ${receiver.loadPct}% vs ${over.loadPct}%).`,
      });
      assigned.set(receiver.name, (assigned.get(receiver.name) ?? 0) + 1);
      movedForThisOwner++;
    }
    if (suggestions.length >= 6) break;
  }

  return suggestions;
}
