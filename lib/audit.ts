/**
 * Phase 5 — Governance: the universal audit trail.
 *
 * Two complementary mechanisms:
 *
 * 1. `logAction()` — the explicit primitive. Call it for non-CRUD actions
 *    (send_email, approve, reject, execute_action, rollback) and from AI agents
 *    (Prompt 3), which set actorType = "ai_agent" + a reason.
 *
 * 2. `auditExtension()` — a Prisma `$extends` query interceptor that AUTO-captures
 *    before/after state for the audited models (Commitment, Invoice, Client,
 *    Project, Integration) on every create/update/delete. This is the safety net:
 *    even a mutation that forgets to log is recorded. Prisma 6 removed `$use`
 *    middleware, so we use the modern `$extends` query API.
 *
 * Actor attribution flows through an AsyncLocalStorage context: wrap a unit of
 * work in `runWithActor({ actorType, actorId, reason }, fn)` and any auto-captured
 * logs inside it are attributed accordingly. Without a context, mutations default
 * to the human founder (single-tenant: no auth yet).
 */

import { AsyncLocalStorage } from "node:async_hooks";
import { Prisma, type PrismaClient } from "@prisma/client";
import { currentBusinessId } from "./tenant";

export type ActorType = "user" | "ai_agent" | "system" | "integration";

export interface AuditContext {
  actorType: ActorType;
  actorId: string;
  reason?: string;
  approvalId?: string;
}

/** Models whose writes are auto-captured by the extension. */
export const AUDITED_MODELS = ["Commitment", "Invoice", "Client", "Project", "Integration"] as const;
const AUDITED = new Set<string>(AUDITED_MODELS);
const WRITE_OPS = new Set([
  "create",
  "createMany",
  "update",
  "updateMany",
  "upsert",
  "delete",
  "deleteMany",
]);

const als = new AsyncLocalStorage<AuditContext>();

/** Run `fn` with an attributed actor; auto-captured audit logs use this context. */
export function runWithActor<T>(ctx: AuditContext, fn: () => Promise<T>): Promise<T> {
  return als.run(ctx, fn);
}

/** The current actor, defaulting to the human founder when none is set. */
export function currentActor(): AuditContext {
  return als.getStore() ?? { actorType: "user", actorId: "founder" };
}

// The client logAction writes through (set once by lib/prisma.ts — avoids an
// import cycle between this module and lib/prisma.ts).
let auditClient: PrismaClient | null = null;
export function setAuditClient(client: PrismaClient) {
  auditClient = client;
}

/** Convert Prisma rows (with Date objects) into JSON-safe values for storage. */
function toJson(value: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull {
  if (value === null || value === undefined) return Prisma.JsonNull;
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export interface LogActionInput {
  actorType?: ActorType;
  actorId?: string;
  action: string;
  entityType: string;
  entityId: string;
  beforeState?: unknown;
  afterState?: unknown;
  reason?: string | null;
  approvalId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

/**
 * Record an action in the audit trail. Best-effort: never throws into the
 * caller (an audit failure must not break a business operation).
 */
export async function logAction(input: LogActionInput): Promise<void> {
  const client = auditClient;
  if (!client) {
    console.error("[audit] client not initialised; dropping log:", input.action, input.entityType);
    return;
  }
  const actor = currentActor();
  try {
    await client.auditLog.create({
      data: {
        actorType: input.actorType ?? actor.actorType,
        actorId: input.actorId ?? actor.actorId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        beforeState: toJson(input.beforeState),
        afterState: toJson(input.afterState),
        reason: input.reason ?? actor.reason ?? null,
        approvalId: input.approvalId ?? actor.approvalId ?? null,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      },
    });
  } catch (err) {
    console.error("[audit] logAction failed:", err);
  }
}

function mapAction(operation: string): "create" | "update" | "delete" {
  if (operation === "delete" || operation === "deleteMany") return "delete";
  if (operation === "create" || operation === "createMany") return "create";
  return "update"; // update | updateMany | upsert
}

/** lowercase only the first character: "Commitment" -> "commitment". */
const delegateName = (model: string) => model.charAt(0).toLowerCase() + model.slice(1);

/**
 * Build the audit extension. `base` is the un-extended client, used for the
 * "before" read and the audit write so we never re-enter the interceptor.
 */
export function auditExtension(base: PrismaClient) {
  return Prisma.defineExtension({
    name: "audit",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!model || !AUDITED.has(model) || !WRITE_OPS.has(operation)) {
            return query(args);
          }

          // Capture before-state for single-row mutations.
          let before: Record<string, unknown> | null = null;
          const a = (args ?? {}) as { where?: Record<string, unknown> };
          if ((operation === "update" || operation === "delete" || operation === "upsert") && a.where) {
            try {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              before = await (base as any)[delegateName(model)].findUnique({ where: a.where });
            } catch {
              /* before is best-effort */
            }
          }

          const result = await query(args);

          try {
            const actor = currentActor();
            const action = mapAction(operation);
            const isBatch = operation.endsWith("Many");
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const r = result as any;
            const entityId = isBatch
              ? "(batch)"
              : String(r?.id ?? before?.id ?? a.where?.id ?? "unknown");
            const after = action === "delete" ? null : isBatch ? { count: r?.count ?? 0 } : result;

            await base.auditLog.create({
              data: {
                // Stage 2b: stamp the tenant. This write uses the un-extended
                // `base` client, so the tenant interceptor can't inject it for us.
                // Prefer the businessId already stamped on the entity row (most
                // reliable); fall back to the active tenant context.
                businessId: (r?.businessId ?? before?.businessId ?? currentBusinessId() ?? null) as
                  | string
                  | null,
                actorType: actor.actorType,
                actorId: actor.actorId,
                action,
                entityType: model,
                entityId,
                beforeState: toJson(before),
                afterState: toJson(after),
                reason: actor.reason ?? null,
                approvalId: actor.approvalId ?? null,
              },
            });
          } catch (err) {
            console.error("[audit] auto-capture failed:", err);
          }

          return result;
        },
      },
    },
  });
}
