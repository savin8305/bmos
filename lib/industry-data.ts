/** Phase 5 — Industry Modules: data access, view mapping, dependency analysis. */

import { prisma } from "./prisma";
import { getAnthropic, MODEL, hasApiKey } from "./anthropic";
import { parseDeadline } from "./dates";
import { effectiveMaterialStatus, effectiveTripStatus, resolveProjectByName } from "./industry";
import type {
  DeliveryTripView,
  DependencyImpact,
  MaterialOrderView,
  SiteUpdateView,
  VehicleView,
} from "./types";

async function projectNameMap(ids: (string | null)[]): Promise<Map<string, string>> {
  const real = ids.filter((x): x is string => !!x);
  if (real.length === 0) return new Map();
  const rows = await prisma.project.findMany({ where: { id: { in: real } }, select: { id: true, name: true } });
  return new Map(rows.map((r) => [r.id, r.name]));
}

// --- Manufacturing ----------------------------------------------------------

export async function listMaterialOrders(): Promise<MaterialOrderView[]> {
  const orders = await prisma.materialOrder.findMany({ orderBy: { expectedDate: "asc" }, take: 200 });
  const names = await projectNameMap(orders.map((o) => o.projectId));
  return orders.map((o) => ({
    id: o.id,
    itemName: o.itemName,
    quantity: o.quantity,
    unit: o.unit,
    vendor: o.vendor,
    orderDate: o.orderDate.toISOString(),
    expectedDate: o.expectedDate ? o.expectedDate.toISOString() : null,
    receivedDate: o.receivedDate ? o.receivedDate.toISOString() : null,
    status: o.status,
    effectiveStatus: effectiveMaterialStatus(o),
    projectId: o.projectId,
    projectName: o.projectId ? names.get(o.projectId) ?? null : null,
    cost: o.cost,
    createdAt: o.createdAt.toISOString(),
  }));
}

export async function createMaterialOrder(input: Record<string, unknown>): Promise<MaterialOrderView> {
  const project = await resolveProjectByName(input.project ? String(input.project) : null);
  const order = await prisma.materialOrder.create({
    data: {
      itemName: String(input.itemName ?? "").trim() || "Untitled item",
      quantity: Number(input.quantity) || 0,
      unit: input.unit ? String(input.unit) : null,
      vendor: String(input.vendor ?? "").trim() || "Unknown vendor",
      expectedDate: input.expectedDate ? parseDeadline(String(input.expectedDate)) : null,
      cost: input.cost != null && Number.isFinite(Number(input.cost)) ? Number(input.cost) : null,
      status: input.status ? String(input.status) : "ordered",
      projectId: project?.id ?? null,
    },
  });
  return (await listMaterialOrders()).find((o) => o.id === order.id)!;
}

/** Cross-reference delayed material orders with project commitments (Claude). */
export async function analyzeDependencies(): Promise<DependencyImpact[]> {
  const orders = await prisma.materialOrder.findMany({ take: 200 });
  const delayed = orders.filter((o) => effectiveMaterialStatus(o) === "delayed");
  if (delayed.length === 0) return [];

  const names = await projectNameMap(delayed.map((o) => o.projectId));
  const out: DependencyImpact[] = [];

  for (const o of delayed) {
    const projectName = o.projectId ? names.get(o.projectId) ?? null : null;
    const daysLate = o.expectedDate
      ? Math.max(0, Math.floor((Date.now() - o.expectedDate.getTime()) / 86_400_000))
      : 0;

    // Commitments tied to the same project.
    const commitments = await prisma.commitment.findMany({
      where: {
        OR: [
          ...(o.projectId ? [{ projectId: o.projectId }] : []),
          ...(projectName ? [{ project: projectName }] : []),
        ],
        status: { in: ["open", "overdue"] },
      },
      take: 25,
    });

    let affectedProjects: { project: string; impact: string }[] = [];
    let suggestedClientMessage: string | null = null;

    if (hasApiKey() && (projectName || commitments.length)) {
      try {
        const llm = getAnthropic();
        const msg = await llm.messages.create({
          model: MODEL,
          max_tokens: 700,
          system: `Given a delayed material order and related project commitments, identify if/how the delay affects project timelines. Return ONLY JSON: { "affectedProjects": [{ "project": "...", "impact": "one sentence" }], "suggestedClientMessage": "a short, honest heads-up message or null" }`,
          messages: [
            {
              role: "user",
              content: JSON.stringify({
                material: { item: o.itemName, vendor: o.vendor, daysLate, project: projectName },
                commitments: commitments.map((c) => ({ task: c.task, owner: c.owner, deadline: c.deadlineRaw })),
              }),
            },
          ],
        });
        const raw = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
        const s = raw.indexOf("{");
        const e = raw.lastIndexOf("}");
        const parsed = s !== -1 && e !== -1 ? JSON.parse(raw.slice(s, e + 1)) : null;
        if (parsed) {
          affectedProjects = Array.isArray(parsed.affectedProjects) ? parsed.affectedProjects : [];
          suggestedClientMessage = parsed.suggestedClientMessage ?? null;
        }
      } catch (err) {
        console.error("[industry] dependency analysis failed:", err);
      }
    }

    if (affectedProjects.length === 0 && projectName) {
      affectedProjects = [
        { project: projectName, impact: `Waiting on ${o.itemName} from ${o.vendor} (${daysLate} days late).` },
      ];
    }

    out.push({
      materialOrderId: o.id,
      itemName: o.itemName,
      vendor: o.vendor,
      daysLate,
      affectedProjects,
      suggestedClientMessage,
    });
  }

  return out;
}

// --- Logistics --------------------------------------------------------------

export async function listVehicles(): Promise<VehicleView[]> {
  const rows = await prisma.vehicle.findMany({ orderBy: { name: "asc" } });
  return rows.map((v) => ({
    id: v.id,
    name: v.name,
    type: v.type,
    status: v.status,
    currentDriver: v.currentDriver,
    currentTripId: v.currentTripId,
  }));
}

export async function listDeliveryTrips(): Promise<DeliveryTripView[]> {
  const trips = await prisma.deliveryTrip.findMany({ orderBy: { scheduledDate: "asc" }, take: 200 });
  const vehicleIds = trips.map((t) => t.vehicleId).filter((x): x is string => !!x);
  const vehicles = vehicleIds.length
    ? await prisma.vehicle.findMany({ where: { id: { in: vehicleIds } }, select: { id: true, name: true } })
    : [];
  const vmap = new Map(vehicles.map((v) => [v.id, v.name]));
  return trips.map((t) => ({
    id: t.id,
    vehicleId: t.vehicleId,
    vehicleName: t.vehicleId ? vmap.get(t.vehicleId) ?? null : null,
    driver: t.driver,
    origin: t.origin,
    destination: t.destination,
    clientId: t.clientId,
    scheduledDate: t.scheduledDate.toISOString(),
    departedAt: t.departedAt ? t.departedAt.toISOString() : null,
    arrivedAt: t.arrivedAt ? t.arrivedAt.toISOString() : null,
    status: t.status,
    effectiveStatus: effectiveTripStatus(t),
    delayReason: t.delayReason,
  }));
}

export async function createVehicle(input: Record<string, unknown>): Promise<VehicleView> {
  const v = await prisma.vehicle.create({
    data: {
      name: String(input.name ?? "").trim() || "Vehicle",
      type: input.type ? String(input.type) : null,
      status: input.status ? String(input.status) : "available",
      currentDriver: input.currentDriver ? String(input.currentDriver) : null,
    },
  });
  return { id: v.id, name: v.name, type: v.type, status: v.status, currentDriver: v.currentDriver, currentTripId: v.currentTripId };
}

export async function createDeliveryTrip(input: Record<string, unknown>): Promise<DeliveryTripView> {
  const t = await prisma.deliveryTrip.create({
    data: {
      origin: String(input.origin ?? "").trim() || "Origin",
      destination: String(input.destination ?? "").trim() || "Destination",
      driver: input.driver ? String(input.driver) : null,
      vehicleId: input.vehicleId ? String(input.vehicleId) : null,
      scheduledDate: input.scheduledDate ? parseDeadline(String(input.scheduledDate)) ?? new Date() : new Date(),
      status: input.status ? String(input.status) : "scheduled",
    },
  });
  return (await listDeliveryTrips()).find((x) => x.id === t.id)!;
}

// --- Construction -----------------------------------------------------------

export async function listSiteUpdates(limit = 50): Promise<SiteUpdateView[]> {
  const rows = await prisma.siteUpdate.findMany({ orderBy: { date: "desc" }, take: limit });
  const names = await projectNameMap(rows.map((r) => r.projectId));
  return rows.map((u) => ({
    id: u.id,
    projectId: u.projectId,
    projectName: names.get(u.projectId) ?? null,
    date: u.date.toISOString(),
    progressPct: u.progressPct,
    workDone: u.workDone,
    issues: u.issues,
    weatherImpact: u.weatherImpact,
    photos: u.photos,
    reportedBy: u.reportedBy,
    source: u.source,
    createdAt: u.createdAt.toISOString(),
  }));
}

export interface ProjectProgress {
  id: string;
  name: string;
  progressPct: number | null;
  trend: number[]; // recent progressPct values, oldest→newest
  lastUpdate: string | null;
  recentIssue: string | null;
  weatherImpact: string | null;
}

export async function listConstructionDashboard(): Promise<{ projects: ProjectProgress[]; recentUpdates: SiteUpdateView[] }> {
  const projects = await prisma.project.findMany({
    where: { status: { in: ["active", "at-risk", "delayed"] } },
    take: 50,
  });
  const updates = await prisma.siteUpdate.findMany({ orderBy: { date: "asc" }, take: 500 });

  const byProject = new Map<string, typeof updates>();
  for (const u of updates) {
    const arr = byProject.get(u.projectId) ?? [];
    arr.push(u);
    byProject.set(u.projectId, arr);
  }

  const progress: ProjectProgress[] = projects.map((p) => {
    const ups = byProject.get(p.id) ?? [];
    const withPct = ups.filter((u) => u.progressPct != null);
    const last = ups[ups.length - 1];
    const recentIssue = [...ups].reverse().find((u) => u.issues)?.issues ?? null;
    const weather = [...ups].reverse().find((u) => u.weatherImpact)?.weatherImpact ?? null;
    return {
      id: p.id,
      name: p.name,
      progressPct: withPct.length ? withPct[withPct.length - 1].progressPct : null,
      trend: withPct.slice(-8).map((u) => u.progressPct as number),
      lastUpdate: last ? last.date.toISOString() : null,
      recentIssue,
      weatherImpact: weather,
    };
  });

  return { projects: progress, recentUpdates: await listSiteUpdates(15) };
}

export async function createSiteUpdate(input: Record<string, unknown>): Promise<SiteUpdateView> {
  const project = await resolveProjectByName(input.projectName ? String(input.projectName) : null);
  if (!project) throw new Error("A project name is required for a site update.");
  const u = await prisma.siteUpdate.create({
    data: {
      projectId: project.id,
      workDone: String(input.workDone ?? "").trim() || "Update",
      progressPct: input.progressPct != null && Number.isFinite(Number(input.progressPct)) ? Number(input.progressPct) : null,
      issues: input.issues ? String(input.issues) : null,
      weatherImpact: input.weatherImpact ? String(input.weatherImpact) : null,
      reportedBy: input.reportedBy ? String(input.reportedBy) : "Manual",
      source: input.source === "whatsapp" ? "whatsapp" : "manual",
      photos: Array.isArray(input.photos) ? (input.photos as string[]) : [],
    },
  });
  return (await listSiteUpdates(200)).find((x) => x.id === u.id)!;
}
