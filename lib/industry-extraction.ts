/**
 * Phase 5 — Industry Modules: industry-aware extraction.
 *
 * `getIndustryPromptAddition` returns the snippet appended to commitment-
 * extraction prompts (for reference). `extractAndSaveIndustryRecords` runs a
 * focused second pass (only when a module is selected) to pull MaterialOrders /
 * DeliveryTrips / SiteUpdates out of the same source text, saving each and
 * recording an AIOutput trust row (Prompt 1). Best-effort: never throws into the
 * commitment pipeline.
 */

import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { getAnthropic, MODEL, hasApiKey } from "./anthropic";
import { parseDeadline } from "./dates";
import { getIndustryModule, resolveProjectByName } from "./industry";
import type { ConfidenceFactor, IndustryModule } from "./types";

export function getIndustryPromptAddition(module: IndustryModule | null): string {
  switch (module) {
    case "manufacturing":
      return `\n\nAdditionally, identify any MATERIAL ORDERS mentioned: material/component, quantity, vendor, expected delivery date. Return them separately as "materialOrders": [{ "itemName", "quantity", "unit", "vendor", "expectedDate" }].`;
    case "logistics":
      return `\n\nAdditionally, identify any DELIVERY/TRIP commitments: origin, destination, client, scheduled date, vehicle/driver if mentioned. Return them separately as "deliveryTrips": [{ "origin", "destination", "clientName", "scheduledDate", "driver" }].`;
    case "construction":
      return `\n\nAdditionally, identify any SITE PROGRESS updates: work completed, percentage of the project, issues/delays, weather impact. Return them separately as "siteUpdates": [{ "projectName", "workDone", "progressPct", "issues", "weatherImpact" }].`;
    default:
      return "";
  }
}

const SYSTEMS: Record<IndustryModule, { key: string; system: string }> = {
  manufacturing: {
    key: "materialOrders",
    system: `You extract MATERIAL ORDERS from business text for a manufacturing company. Return ONLY a JSON object: { "materialOrders": [{ "itemName": "...", "quantity": number, "unit": "kg|units|tons|meters|null", "vendor": "...", "expectedDate": "as written or null", "cost": number|null, "project": "project name or null" }] }. If none, return { "materialOrders": [] }.`,
  },
  logistics: {
    key: "deliveryTrips",
    system: `You extract DELIVERY/TRIP details from business text for a logistics company. Return ONLY a JSON object: { "deliveryTrips": [{ "origin": "...", "destination": "...", "clientName": "or null", "scheduledDate": "as written or null", "driver": "or null", "vehicle": "or null" }] }. If none, return { "deliveryTrips": [] }.`,
  },
  construction: {
    key: "siteUpdates",
    system: `You extract SITE PROGRESS updates from business text for a construction company. Return ONLY a JSON object: { "siteUpdates": [{ "projectName": "...", "workDone": "...", "progressPct": number|null, "issues": "or null", "weatherImpact": "or null" }] }. If none, return { "siteUpdates": [] }.`,
  },
};

function parseJsonObject(text: string): Record<string, unknown> | null {
  const candidates = [text.trim()];
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) candidates.push(fenced[1].trim());
  const s = text.indexOf("{");
  const e = text.lastIndexOf("}");
  if (s !== -1 && e !== -1 && e > s) candidates.push(text.slice(s, e + 1));
  for (const c of candidates) {
    try {
      const v = JSON.parse(c);
      if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
    } catch {
      /* next */
    }
  }
  return null;
}

const num = (v: unknown): number | null => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const clean = (v: unknown): string | null => {
  if (v == null) return null;
  const s = String(v).trim();
  return !s || ["null", "none", "n/a", "-"].includes(s.toLowerCase()) ? null : s;
};

/** Completeness-based confidence (industry records have no deadline/owner factors). */
function completeness(present: number, total: number, label: string): { score: number; factors: ConfidenceFactor[] } {
  const points = Math.round((present / total) * 20);
  const score = Math.round((present / total) * 100);
  return {
    score,
    factors: [
      {
        key: "contextCompleteness",
        label: "Record completeness",
        points,
        max: 20,
        detail: `${present}/${total} key fields present (${label}).`,
      },
    ],
  };
}

async function recordTrust(
  outputType: string,
  rawOutput: Record<string, unknown>,
  linkedEntityId: string,
  linkedEntityType: string,
  sourceType: string,
  score: number,
  factors: ConfidenceFactor[],
) {
  await prisma.aIOutput.create({
    data: {
      outputType,
      sourceType,
      rawOutput: rawOutput as unknown as Prisma.InputJsonValue,
      confidenceScore: score,
      confidenceFactors: factors as unknown as Prisma.InputJsonValue,
      verificationStatus: score >= 80 ? "auto_verified" : "unverified",
      linkedEntityId,
      linkedEntityType,
    },
  });
}

async function saveManufacturing(rec: Record<string, unknown>, sourceType: string): Promise<boolean> {
  const itemName = clean(rec.itemName);
  const vendor = clean(rec.vendor);
  if (!itemName || !vendor) return false;
  // Dedupe: same item+vendor created in the last day.
  const dup = await prisma.materialOrder.findFirst({
    where: { itemName, vendor, createdAt: { gte: new Date(Date.now() - 86_400_000) } },
    select: { id: true },
  });
  if (dup) return false;

  const project = await resolveProjectByName(clean(rec.project));
  const created = await prisma.materialOrder.create({
    data: {
      itemName,
      quantity: num(rec.quantity) ?? 0,
      unit: clean(rec.unit),
      vendor,
      expectedDate: parseDeadline(clean(rec.expectedDate)),
      cost: num(rec.cost),
      projectId: project?.id ?? null,
    },
  });
  const present = [itemName, rec.quantity, rec.unit, vendor, rec.expectedDate, project].filter(Boolean).length;
  const { score, factors } = completeness(present, 6, "material order");
  await recordTrust("material_order", rec, created.id, "MaterialOrder", sourceType, score, factors);
  return true;
}

async function saveLogistics(rec: Record<string, unknown>, sourceType: string): Promise<boolean> {
  const origin = clean(rec.origin);
  const destination = clean(rec.destination);
  if (!origin || !destination) return false;
  const dup = await prisma.deliveryTrip.findFirst({
    where: { origin, destination, createdAt: { gte: new Date(Date.now() - 86_400_000) } },
    select: { id: true },
  });
  if (dup) return false;

  const created = await prisma.deliveryTrip.create({
    data: {
      origin,
      destination,
      driver: clean(rec.driver),
      scheduledDate: parseDeadline(clean(rec.scheduledDate)) ?? new Date(),
    },
  });
  const present = [origin, destination, rec.clientName, rec.scheduledDate, rec.driver].filter(Boolean).length;
  const { score, factors } = completeness(present, 5, "delivery trip");
  await recordTrust("delivery_trip", rec, created.id, "DeliveryTrip", sourceType, score, factors);
  return true;
}

async function saveConstruction(rec: Record<string, unknown>, sourceType: string): Promise<boolean> {
  const projectName = clean(rec.projectName);
  const workDone = clean(rec.workDone);
  if (!projectName || !workDone) return false;
  const project = await resolveProjectByName(projectName);
  if (!project) return false;
  const dup = await prisma.siteUpdate.findFirst({
    where: { projectId: project.id, workDone, createdAt: { gte: new Date(Date.now() - 86_400_000) } },
    select: { id: true },
  });
  if (dup) return false;

  const created = await prisma.siteUpdate.create({
    data: {
      projectId: project.id,
      workDone,
      progressPct: num(rec.progressPct),
      issues: clean(rec.issues),
      weatherImpact: clean(rec.weatherImpact),
      reportedBy: sourceType === "whatsapp" ? "Site (WhatsApp)" : "AI extraction",
      source: sourceType === "whatsapp" ? "whatsapp" : "manual",
    },
  });
  const present = [projectName, workDone, rec.progressPct, rec.issues, rec.weatherImpact].filter(Boolean).length;
  const { score, factors } = completeness(present, 5, "site update");
  await recordTrust("site_update", rec, created.id, "SiteUpdate", sourceType, score, factors);
  return true;
}

/** Run the industry extraction pass over a block of text. No-op without a module. */
export async function extractAndSaveIndustryRecords(opts: {
  text: string;
  sourceType: string;
  module?: IndustryModule | null;
}): Promise<{ saved: number; module: IndustryModule | null }> {
  const module = opts.module !== undefined ? opts.module : await getIndustryModule();
  if (!module || !hasApiKey() || !opts.text.trim()) return { saved: 0, module: module ?? null };

  try {
    const { key, system } = SYSTEMS[module];
    const llm = getAnthropic();
    const msg = await llm.messages.create({
      model: MODEL,
      max_tokens: 1500,
      system,
      messages: [{ role: "user", content: opts.text.slice(0, 12000) }],
    });
    const raw = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const obj = parseJsonObject(raw);
    const arr = obj && Array.isArray(obj[key]) ? (obj[key] as Record<string, unknown>[]) : [];

    let saved = 0;
    for (const rec of arr) {
      if (!rec || typeof rec !== "object") continue;
      const ok =
        module === "manufacturing"
          ? await saveManufacturing(rec, opts.sourceType)
          : module === "logistics"
            ? await saveLogistics(rec, opts.sourceType)
            : await saveConstruction(rec, opts.sourceType);
      if (ok) saved++;
    }
    return { saved, module };
  } catch (err) {
    console.error("[industry-extraction] failed:", err);
    return { saved: 0, module };
  }
}
