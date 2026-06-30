/**
 * Phase 5 — Governance: reading the audit trail (list, entity history, CSV).
 * Kept separate from lib/audit.ts (which writes) so the write path stays free of
 * any import cycle with lib/prisma.ts.
 */

import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import type { ActorType, AuditLogEntry } from "./types";

type AuditRow = Awaited<ReturnType<typeof prisma.auditLog.findUnique>>;

export function toAuditEntry(row: NonNullable<AuditRow>): AuditLogEntry {
  return {
    id: row.id,
    actorType: row.actorType as ActorType,
    actorId: row.actorId,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    beforeState: (row.beforeState as Record<string, unknown> | null) ?? null,
    afterState: (row.afterState as Record<string, unknown> | null) ?? null,
    reason: row.reason,
    approvalId: row.approvalId,
    createdAt: row.createdAt.toISOString(),
  };
}

export interface AuditFilters {
  actorType?: string | null;
  entityType?: string | null;
  action?: string | null;
  search?: string | null; // matches actorId or entityId
  from?: Date | null;
  to?: Date | null;
  limit?: number;
  offset?: number;
}

function buildWhere(f: AuditFilters): Prisma.AuditLogWhereInput {
  const where: Prisma.AuditLogWhereInput = {};
  if (f.actorType && f.actorType !== "all") where.actorType = f.actorType;
  if (f.entityType && f.entityType !== "all") where.entityType = f.entityType;
  if (f.action && f.action !== "all") where.action = f.action;
  if (f.from || f.to) {
    where.createdAt = {
      ...(f.from ? { gte: f.from } : {}),
      ...(f.to ? { lte: f.to } : {}),
    };
  }
  if (f.search) {
    where.OR = [
      { actorId: { contains: f.search, mode: "insensitive" } },
      { entityId: { contains: f.search, mode: "insensitive" } },
    ];
  }
  return where;
}

export async function listAuditLogs(
  f: AuditFilters = {},
): Promise<{ entries: AuditLogEntry[]; total: number }> {
  const where = buildWhere(f);
  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: Math.min(f.limit ?? 100, 500),
      skip: f.offset ?? 0,
    }),
    prisma.auditLog.count({ where }),
  ]);
  return { entries: rows.map(toAuditEntry), total };
}

/** Full change history for a single entity. */
export async function entityHistory(
  entityType: string,
  entityId: string,
): Promise<AuditLogEntry[]> {
  const rows = await prisma.auditLog.findMany({
    where: { entityType, entityId },
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toAuditEntry);
}

const csvCell = (v: unknown): string => {
  const s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Serialize audit logs (matching a filter) to CSV for compliance exports. */
export async function auditCsv(f: AuditFilters = {}): Promise<string> {
  const rows = await prisma.auditLog.findMany({
    where: buildWhere(f),
    orderBy: { createdAt: "desc" },
    take: 5000,
  });
  const header = [
    "timestamp",
    "actorType",
    "actorId",
    "action",
    "entityType",
    "entityId",
    "reason",
    "approvalId",
    "before",
    "after",
  ];
  const lines = [header.join(",")];
  for (const r of rows) {
    lines.push(
      [
        r.createdAt.toISOString(),
        r.actorType,
        r.actorId,
        r.action,
        r.entityType,
        r.entityId,
        r.reason ?? "",
        r.approvalId ?? "",
        r.beforeState,
        r.afterState,
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return lines.join("\n");
}
