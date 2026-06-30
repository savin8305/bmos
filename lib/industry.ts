/**
 * Phase 5 — Industry Modules: shared (non-LLM) helpers.
 * Additive: everything keys off the selected module; null = generic, no effect.
 */

import { prisma } from "./prisma";
import { currentBusinessId } from "./tenant";
import { startOfDayLike } from "./dates";
import type { IndustryModule } from "./types";

export const INDUSTRY_MODULES: IndustryModule[] = ["manufacturing", "logistics", "construction"];
const SCOPE = "default";

// Short in-process cache so ingestion loops don't re-query the profile per item.
// Keyed PER tenant so one business's module never bleeds into another's.
const cache = new Map<string, { value: string | null; at: number }>();
const CACHE_MS = 30_000;
const cacheKey = () => currentBusinessId() ?? "__none__";

export async function getIndustryModule(): Promise<IndustryModule | null> {
  const key = cacheKey();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value as IndustryModule | null;
  // findFirst (not findUnique) so the tenant interceptor scopes by businessId.
  const row = await prisma.businessProfile.findFirst({ where: { scope: SCOPE } });
  const value = (row?.industryModule as IndustryModule | null) ?? null;
  cache.set(key, { value, at: Date.now() });
  return value;
}

export function clearIndustryCache() {
  cache.clear();
}

export async function setIndustryModule(module: IndustryModule | null): Promise<IndustryModule | null> {
  const value = module && INDUSTRY_MODULES.includes(module) ? module : null;
  // findFirst + create/update-by-id so the profile is per-tenant (interceptor
  // scopes the read and stamps businessId on create).
  const existing = await prisma.businessProfile.findFirst({ where: { scope: SCOPE } });
  if (existing) {
    await prisma.businessProfile.update({ where: { id: existing.id }, data: { industryModule: value } });
  } else {
    await prisma.businessProfile.create({ data: { scope: SCOPE, industryModule: value } });
  }
  clearIndustryCache();
  return value;
}

/** Find a Project by (case-insensitive) name, creating it if missing. */
export async function resolveProjectByName(name: string | null | undefined): Promise<{ id: string; name: string } | null> {
  const trimmed = (name ?? "").trim();
  if (!trimmed) return null;
  const existing = await prisma.project.findFirst({
    where: { name: { equals: trimmed, mode: "insensitive" } },
    select: { id: true, name: true },
  });
  if (existing) return existing;
  const created = await prisma.project.create({ data: { name: trimmed }, select: { id: true, name: true } });
  return created;
}

/** "delayed" when a material order's expected date has passed and it isn't delivered. */
export function effectiveMaterialStatus(order: { status: string; expectedDate: Date | null }): string {
  if (order.status === "delivered" || order.status === "cancelled") return order.status;
  if (order.expectedDate && order.expectedDate.getTime() < Date.now()) return "delayed";
  return order.status;
}

/** "delayed" when a trip is still scheduled but its date is in the past. */
export function effectiveTripStatus(trip: { status: string; scheduledDate: Date }): string {
  if (trip.status === "delivered" || trip.status === "failed") return trip.status;
  if (trip.status === "scheduled" && trip.scheduledDate.getTime() < startOfDayLike()) return "delayed";
  return trip.status;
}
