import { AsyncLocalStorage } from "node:async_hooks";
import { Prisma } from "@prisma/client";
import { getSession } from "./auth";

/**
 * Phase 19 (Stage 2) — Per-tenant data isolation.
 *
 * A Prisma `$extends` query interceptor that scopes every read/write on the
 * tenant-owned data models (TENANT_MODELS) to the active business — so one
 * tenant can never see or touch another's data, with NO per-query wiring.
 *
 * How the active tenant is resolved (resolveScope), in order:
 *   1. An explicit AsyncLocalStorage context — `runWithBusiness(bid, fn)` for a
 *      known tenant (e.g. seeding the demo), or `runAsSystem(fn)` for cross-tenant
 *      system jobs (crons that must process every business).
 *   2. Otherwise the signed session cookie (getSession().bid) — covers every
 *      authenticated request automatically. Middleware guarantees a valid session
 *      before any protected route runs, so authenticated requests always resolve
 *      a tenant here.
 *   3. Otherwise "none" — crons/scripts with no session run UNSCOPED (current
 *      single-tenant behaviour preserved). Authenticated users never hit this
 *      path, so it is not a user-facing leak.
 *
 * Composition order matters: this extension is applied OUTERMOST (after audit in
 * lib/prisma.ts) so it scopes the query args before the audit interceptor reads
 * them.
 *
 * Residual (documented, hardened in Stage 2b): single-record ops by id
 * (findUnique / update / delete) are keyed by unguessable cuid and left
 * unscoped here; the [id] route handlers assert ownership for mutations. The
 * cron-derived dedup tables (Notification/Prediction/PredictionAccuracy/
 * AnalyticsSnapshot, Stage 2c) and the config/settings singletons
 * (ApprovalSettings/BusinessProfile/AgentConfig/CallPlatformConfig, Stage 2d)
 * are now per-tenant too — their former global unique keys (key/date/
 * predictionType/scope/agentId/platform) are unique PER businessId, and their
 * call sites use findFirst + create/update-by-id so the interceptor scopes and
 * stamps them. Still shared by design: AuditLog (append-only attributed trail).
 */

interface TenantContext {
  businessId?: string;
  system?: boolean;
}

const als = new AsyncLocalStorage<TenantContext>();

/** Run `fn` scoped to a specific tenant (seeding, webhooks that know the owner). */
export function runWithBusiness<T>(businessId: string, fn: () => Promise<T>): Promise<T> {
  return als.run({ businessId }, fn);
}

/** Run `fn` as a cross-tenant system job (crons that must see every business). */
export function runAsSystem<T>(fn: () => Promise<T>): Promise<T> {
  return als.run({ system: true }, fn);
}

/** The active tenant id (ALS context first, then the session). Null if none/system. */
export function currentBusinessId(): string | null {
  const ctx = als.getStore();
  if (ctx?.system) return null;
  if (ctx?.businessId) return ctx.businessId;
  try {
    return getSession()?.bid ?? null;
  } catch {
    return null;
  }
}

/**
 * Defense-in-depth ownership check for single-record-by-id routes (the [id]
 * endpoints), which the auto-scoping extension intentionally leaves unscoped
 * (findUnique/update/delete are keyed by cuid). Returns false when a row belongs
 * to a different tenant than the active one, so the route can 404. In a
 * system/no-tenant context (cron/script) it returns true (no scoping).
 */
export function ownsRecord(row: { businessId?: string | null } | null | undefined): boolean {
  if (!row) return false;
  const bid = currentBusinessId();
  if (!bid) return true; // system / unscoped context
  return row.businessId === bid;
}

type Scope = { mode: "system" } | { mode: "scope"; businessId: string } | { mode: "none" };

function resolveScope(): Scope {
  const ctx = als.getStore();
  if (ctx?.system) return { mode: "system" };
  if (ctx?.businessId) return { mode: "scope", businessId: ctx.businessId };
  let bid: string | null = null;
  try {
    bid = getSession()?.bid ?? null;
  } catch {
    bid = null;
  }
  return bid ? { mode: "scope", businessId: bid } : { mode: "none" };
}

/** Models that carry a businessId and are auto-scoped to the active tenant. */
export const TENANT_MODELS = [
  "Commitment",
  "Person",
  "Client",
  "Project",
  "KnowledgeNode",
  "KnowledgeEdge",
  "EmailThread",
  "SlackMessage",
  "IngestLog",
  "Invoice",
  "PaymentHistory",
  "AIOutput",
  "ApprovalRequest",
  "Meeting",
  "CalendarEvent",
  "SalesCall",
  "SalesRepProfile",
  "DealTimeline",
  "MaterialOrder",
  "SiteUpdate",
  "Vehicle",
  "DeliveryTrip",
  // Stage 2b: per-tenant integrations + audit trail.
  "Integration",
  "AuditLog",
  // Stage 2c: per-tenant cron/dedup tables (were shared system-wide before).
  "Notification",
  "Prediction",
  "PredictionAccuracy",
  "AnalyticsSnapshot",
  // Stage 2d: per-tenant config/settings singletons (were shared system-wide).
  "ApprovalSettings",
  "BusinessProfile",
  "AgentConfig",
  "CallPlatformConfig",
] as const;

const SCOPED = new Set<string>(TENANT_MODELS);

// Operations whose `where` we AND with { businessId }.
const WHERE_OPS = new Set([
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
  "updateMany",
  "deleteMany",
]);

export function tenantExtension() {
  return Prisma.defineExtension({
    name: "tenant",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!model || !SCOPED.has(model)) return query(args);

          const scope = resolveScope();
          // system / none → run unscoped (crons & scripts keep single-tenant behaviour).
          if (scope.mode !== "scope") return query(args);

          const businessId = scope.businessId;
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const a = (args ?? {}) as any;

          if (WHERE_OPS.has(operation)) {
            a.where = a.where ? { AND: [a.where, { businessId }] } : { businessId };
            return query(a);
          }

          if (operation === "create") {
            a.data = a.data ? { ...a.data, businessId: a.data.businessId ?? businessId } : { businessId };
            return query(a);
          }

          if (operation === "createMany") {
            if (Array.isArray(a.data)) {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              a.data = a.data.map((d: any) => ({ ...d, businessId: d?.businessId ?? businessId }));
            } else if (a.data) {
              a.data = { ...a.data, businessId: a.data.businessId ?? businessId };
            }
            return query(a);
          }

          if (operation === "upsert") {
            a.create = a.create ? { ...a.create, businessId: a.create.businessId ?? businessId } : { businessId };
            return query(a);
          }

          // findUnique / findUniqueOrThrow / update / delete (single, by cuid):
          // left unscoped; ownership is enforced at the route layer for [id] mutations.
          return query(a);
        },
      },
    },
  });
}
