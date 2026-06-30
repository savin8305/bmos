import { PrismaClient } from "@prisma/client";
import { auditExtension, setAuditClient } from "./audit";
import { tenantExtension } from "./tenant";

// Reuse a single PrismaClient across hot-reloads in development to avoid
// exhausting database connections.
const globalForPrisma = globalThis as unknown as {
  prismaBase: PrismaClient | undefined;
};

const base =
  globalForPrisma.prismaBase ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prismaBase = base;
}

// Phase 5: the exported client is extended with the governance audit interceptor,
// which auto-records before/after state for audited models (see lib/audit.ts).
// Phase 19 (Stage 2): + the tenant interceptor (lib/tenant.ts), applied OUTERMOST
// so it scopes query args to the active business before audit reads them.
// Cast back to PrismaClient so existing call-site types are unchanged — the
// extended client is a structural superset.
export const prisma = base
  .$extends(auditExtension(base))
  .$extends(tenantExtension()) as unknown as PrismaClient;

// Let logAction() write through the same client (no import cycle).
setAuditClient(prisma);
