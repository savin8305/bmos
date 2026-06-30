/** Phase 5 — Action Agents: registry, config, run orchestration, stats. */

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { runWithActor } from "@/lib/audit";
import { businessName } from "./shared";
import { executeApproval } from "./execute";
import { collectionsAgent } from "./collections-agent";
import { schedulingAgent } from "./scheduling-agent";
import { crmSyncAgent } from "./crm-sync-agent";
import { clientUpdateAgent } from "./client-update-agent";
import { taskDelegationAgent } from "./task-delegation-agent";
import type { AgentDefinition } from "./types";
import type { AgentActivityItem, AgentRunResult, AgentStats, AgentView, ApprovalStatus } from "@/lib/types";

export const AGENTS: AgentDefinition[] = [
  collectionsAgent,
  schedulingAgent,
  crmSyncAgent,
  clientUpdateAgent,
  taskDelegationAgent,
];

export function getAgent(id: string): AgentDefinition | undefined {
  return AGENTS.find((a) => a.id === id);
}

// --- Config -----------------------------------------------------------------

export async function getAgentConfig(id: string): Promise<{ enabled: boolean; config: Record<string, unknown> }> {
  // findFirst (not findUnique) so the tenant interceptor scopes by businessId.
  const row = await prisma.agentConfig.findFirst({ where: { agentId: id } });
  const def = getAgent(id);
  if (!row) return { enabled: def?.defaultEnabled ?? false, config: {} };
  return { enabled: row.enabled, config: (row.config as Record<string, unknown>) ?? {} };
}

export async function setAgentConfig(
  id: string,
  patch: { enabled?: boolean; config?: Record<string, unknown> },
): Promise<{ enabled: boolean; config: Record<string, unknown> }> {
  const current = await getAgentConfig(id);
  const enabled = patch.enabled ?? current.enabled;
  const config = patch.config ? { ...current.config, ...patch.config } : current.config;
  // findFirst + create/update-by-id so the config is per-tenant (interceptor
  // scopes the read and stamps businessId on create).
  const existing = await prisma.agentConfig.findFirst({ where: { agentId: id } });
  const data = { enabled, config: config as Prisma.InputJsonValue };
  const row = existing
    ? await prisma.agentConfig.update({ where: { id: existing.id }, data })
    : await prisma.agentConfig.create({ data: { agentId: id, ...data } });
  return { enabled: row.enabled, config: (row.config as Record<string, unknown>) ?? {} };
}

// --- Stats (derived from ApprovalRequest, last 30 days) ---------------------

export async function agentStats(id: string): Promise<AgentStats> {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const rows = await prisma.approvalRequest.findMany({
    where: { requestedBy: `ai_agent:${id}`, createdAt: { gte: since } },
    select: { status: true, executedAt: true },
  });
  return {
    proposed: rows.length,
    approved: rows.filter((r) => r.status === "approved" || r.status === "auto_approved").length,
    rejected: rows.filter((r) => r.status === "rejected").length,
    executed: rows.filter((r) => r.executedAt !== null).length,
  };
}

export async function listAgentViews(): Promise<AgentView[]> {
  return Promise.all(
    AGENTS.map(async (def): Promise<AgentView> => {
      const [cfg, stats] = await Promise.all([getAgentConfig(def.id), agentStats(def.id)]);
      return {
        id: def.id,
        name: def.name,
        description: def.description,
        icon: def.icon,
        enabled: cfg.enabled,
        example: def.example,
        triggers: def.triggers.map((t) => ({ type: t.type, description: t.description })),
        actions: def.actions.map((a) => a.type),
        config: cfg.config,
        stats,
      };
    }),
  );
}

// --- Run --------------------------------------------------------------------

/**
 * Run one agent: it proposes actions (creating ApprovalRequests). Any that the
 * governance settings auto-approve are executed immediately. The whole run is
 * attributed to the agent in the audit trail.
 */
export async function runAgent(id: string, opts: { force?: boolean } = {}): Promise<AgentRunResult> {
  const def = getAgent(id);
  if (!def) throw new Error(`Unknown agent: ${id}`);
  const cfg = await getAgentConfig(id);
  if (!cfg.enabled && !opts.force) {
    return { agentId: id, proposed: 0, skipped: 0, executed: 0, details: ["Agent is disabled."] };
  }

  const ctx = { agentId: id, config: cfg.config, businessName: businessName(), autoApprovedIds: [] as string[] };
  const outcome = await runWithActor({ actorType: "ai_agent", actorId: id, reason: `${def.name} run` }, () =>
    def.run(ctx),
  );

  // Execute anything the settings auto-approved during this run.
  let executed = 0;
  for (const approvalId of ctx.autoApprovedIds) {
    try {
      await executeApproval(approvalId);
      executed++;
    } catch (err) {
      console.error(`[agents] auto-execute failed for ${approvalId}:`, err);
    }
  }

  return { agentId: id, proposed: outcome.proposed, skipped: outcome.skipped, executed, details: outcome.details };
}

// --- Activity feed ----------------------------------------------------------

function summarize(actionType: string, p: Record<string, unknown>, reason: string): string {
  const client = p.clientName || p.client;
  switch (actionType) {
    case "send_whatsapp_message":
      return `WhatsApp reminder${client ? ` to ${client}` : ""}${p.amount ? ` (${p.amount})` : ""}`;
    case "send_email":
      return `${p.subject ? String(p.subject) : "Email"}${client ? ` → ${client}` : ""}`;
    case "update_crm_field":
      return `Set ${p.entity ?? "record"} ${p.field ?? "field"} → ${p.value ?? ""}${client ? ` (${client})` : ""}`;
    case "create_calendar_event":
      return `Meeting: ${p.title ?? "event"}`;
    case "create_task":
      return `Assign “${String(p.task ?? "task").slice(0, 40)}” → ${p.suggestedOwner ?? "owner"}`;
    case "update_invoice_status":
      return `Invoice → ${p.status ?? "updated"}`;
    case "mark_commitment_done":
      return `Mark commitment done`;
    default:
      return reason.slice(0, 80);
  }
}

export async function listAgentActivity(limit = 30): Promise<AgentActivityItem[]> {
  const rows = await prisma.approvalRequest.findMany({
    where: { requestedBy: { startsWith: "ai_agent:" } },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return rows.map((r): AgentActivityItem => {
    const agentId = r.requestedBy.slice("ai_agent:".length);
    const executed = r.executedAt != null;
    const kind: AgentActivityItem["kind"] =
      r.status === "rejected"
        ? "rejected"
        : executed
          ? "executed"
          : r.status === "approved" || r.status === "auto_approved"
            ? "approved"
            : "proposed";
    return {
      id: r.id,
      agentId,
      agentName: getAgent(agentId)?.name ?? agentId,
      kind,
      actionType: r.actionType,
      summary: summarize(r.actionType, (r.actionPayload as Record<string, unknown>) ?? {}, r.reason),
      status: r.status as ApprovalStatus,
      approvalId: r.id,
      createdAt: (executed && r.executedAt ? r.executedAt : r.createdAt).toISOString(),
    };
  });
}

/** Run every enabled agent (used by the Prompt 7 cron jobs). */
export async function runEnabledAgents(): Promise<AgentRunResult[]> {
  const results: AgentRunResult[] = [];
  for (const def of AGENTS) {
    const cfg = await getAgentConfig(def.id);
    if (cfg.enabled) results.push(await runAgent(def.id));
  }
  return results;
}
