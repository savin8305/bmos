/**
 * Phase 5 — Governance: the approval workflow engine.
 *
 * Agents (Prompt 3) never act directly — they propose an action via
 * `createApprovalRequest()`. Depending on the business's ApprovalSettings the
 * request is either auto-approved (high confidence + explicitly allowed) or held
 * `pending` for a human in the Approval Inbox. `approveRequest()` /
 * `rejectRequest()` record the human decision. Every transition is written to
 * the audit trail.
 *
 * Default posture is maximum caution: nothing auto-approves unless a founder
 * turns it on. Single-tenant: settings are a singleton; the actor is a
 * placeholder until auth exists.
 *
 * Execution of an approved action is handled in Prompt 3 (Action Agents). Here we
 * only manage the request lifecycle and leave `executedAt` null for the executor
 * to pick up.
 */

import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { logAction, runWithActor } from "./audit";
import { dispatch } from "./notify";
import type {
  ActionType,
  ActionTypeMeta,
  ApprovalRequestView,
  ApprovalSettingsData,
  ApprovalStatus,
  AutoApproveConfig,
} from "./types";

/** Placeholder reviewer identity until a real auth/User layer exists. */
export const APPROVAL_ACTOR = "founder";

const APPROVAL_TTL_HOURS = 48;
const SETTINGS_SCOPE = "default";

export class ApprovalError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/** The catalog of actions agents can request. Drives the governance UI. */
export const ACTION_TYPES: ActionTypeMeta[] = [
  { type: "send_email", label: "Send email", description: "Send an email on the business's behalf.", reversible: false },
  { type: "send_whatsapp_message", label: "Send WhatsApp message", description: "Send a WhatsApp message to a client/contact.", reversible: false },
  { type: "update_crm_field", label: "Update CRM field", description: "Change a field on a Zoho/Salesforce record.", reversible: true },
  { type: "create_invoice", label: "Create invoice", description: "Create a new invoice.", reversible: true },
  { type: "mark_commitment_done", label: "Mark commitment done", description: "Mark a tracked commitment as completed.", reversible: true },
  { type: "create_calendar_event", label: "Create calendar event", description: "Create a Google Calendar event + invites.", reversible: false },
  { type: "create_task", label: "Create / assign task", description: "Assign a commitment to a person and notify them.", reversible: true },
  { type: "update_invoice_status", label: "Update invoice status", description: "Change an invoice's payment status.", reversible: true },
];

export const ACTION_TYPE_KEYS = ACTION_TYPES.map((a) => a.type);
export const isActionType = (v: string): v is ActionType => (ACTION_TYPE_KEYS as string[]).includes(v);
export const actionMeta = (type: string): ActionTypeMeta | undefined =>
  ACTION_TYPES.find((a) => a.type === type);

// --- Settings ---------------------------------------------------------------

const DEFAULT_SETTINGS: ApprovalSettingsData = {
  // Maximum caution: every action requires explicit approval until a founder
  // chooses otherwise.
  autoApproveActions: {},
  approverUserIds: ["founder"],
  notifyOnPending: true,
  notifyChannel: "whatsapp",
};

/** Read the per-tenant settings row, creating sensible defaults on first use. */
export async function getApprovalSettings(): Promise<ApprovalSettingsData> {
  // findFirst (not findUnique) so the tenant interceptor scopes by businessId.
  const row = await prisma.approvalSettings.findFirst({ where: { scope: SETTINGS_SCOPE } });
  if (!row) {
    const created = await prisma.approvalSettings.create({
      data: {
        scope: SETTINGS_SCOPE,
        autoApproveActions: DEFAULT_SETTINGS.autoApproveActions as Prisma.InputJsonValue,
        approverUserIds: DEFAULT_SETTINGS.approverUserIds,
        notifyOnPending: DEFAULT_SETTINGS.notifyOnPending,
        notifyChannel: DEFAULT_SETTINGS.notifyChannel,
      },
    });
    return rowToSettings(created);
  }
  return rowToSettings(row);
}

function rowToSettings(row: {
  autoApproveActions: Prisma.JsonValue;
  approverUserIds: string[];
  notifyOnPending: boolean;
  notifyChannel: string;
}): ApprovalSettingsData {
  return {
    autoApproveActions: (row.autoApproveActions as ApprovalSettingsData["autoApproveActions"]) ?? {},
    approverUserIds: row.approverUserIds ?? [],
    notifyOnPending: row.notifyOnPending,
    notifyChannel: (row.notifyChannel as ApprovalSettingsData["notifyChannel"]) ?? "whatsapp",
  };
}

export async function updateApprovalSettings(
  patch: Partial<ApprovalSettingsData>,
): Promise<ApprovalSettingsData> {
  await getApprovalSettings(); // ensure the row exists (creates a default if missing)
  const data: Prisma.ApprovalSettingsUpdateInput = {};
  if (patch.autoApproveActions) data.autoApproveActions = patch.autoApproveActions as Prisma.InputJsonValue;
  if (patch.approverUserIds) data.approverUserIds = patch.approverUserIds;
  if (typeof patch.notifyOnPending === "boolean") data.notifyOnPending = patch.notifyOnPending;
  if (patch.notifyChannel) data.notifyChannel = patch.notifyChannel;
  // Re-read the (now-guaranteed) tenant-scoped row and update it by id.
  const existing = await prisma.approvalSettings.findFirst({ where: { scope: SETTINGS_SCOPE } });
  if (!existing) throw new Error("Approval settings unavailable.");
  const row = await prisma.approvalSettings.update({ where: { id: existing.id }, data });
  return rowToSettings(row);
}

// --- Request lifecycle ------------------------------------------------------

function shouldAutoApprove(
  cfg: AutoApproveConfig | undefined,
  confidenceScore: number | null | undefined,
): boolean {
  if (!cfg) return false;
  if (cfg.always) return true;
  if (!cfg.enabled) return false;
  if (confidenceScore == null) return false;
  // Honor both the per-action floor and the global ≥90 rule.
  const floor = Math.max(90, cfg.minConfidence ?? 90);
  return confidenceScore >= floor;
}

function notifyChannels(channel: ApprovalSettingsData["notifyChannel"]) {
  return { email: channel === "email" || channel === "both", whatsapp: channel === "whatsapp" || channel === "both" };
}

export interface CreateApprovalInput {
  requestedBy: string; // "ai_agent:collections_agent" or a userId
  actionType: ActionType | string;
  actionPayload: Record<string, unknown>;
  reason: string;
  confidenceScore?: number | null;
}

/**
 * Create an approval request. Auto-approves when settings allow + confidence is
 * high enough; otherwise holds it pending and notifies approvers.
 */
export async function createApprovalRequest(input: CreateApprovalInput) {
  const settings = await getApprovalSettings();
  const cfg = settings.autoApproveActions[input.actionType as ActionType];
  const auto = shouldAutoApprove(cfg, input.confidenceScore);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + APPROVAL_TTL_HOURS * 60 * 60 * 1000);

  const request = await prisma.approvalRequest.create({
    data: {
      requestedBy: input.requestedBy,
      actionType: input.actionType,
      actionPayload: input.actionPayload as Prisma.InputJsonValue,
      reason: input.reason,
      confidenceScore: input.confidenceScore ?? null,
      status: auto ? "auto_approved" : "pending",
      expiresAt,
    },
  });

  if (auto) {
    await logAction({
      actorType: "system",
      actorId: "approval_engine",
      action: "approve",
      entityType: "ApprovalRequest",
      entityId: request.id,
      afterState: { status: "auto_approved", actionType: input.actionType },
      reason: `Auto-approved per settings (confidence ${input.confidenceScore ?? "n/a"}).`,
      approvalId: request.id,
    });
  } else if (settings.notifyOnPending) {
    const meta = actionMeta(input.actionType);
    await dispatch(
      "Action awaiting your approval",
      `${describeRequester(input.requestedBy)} wants to ${meta?.label.toLowerCase() ?? input.actionType}.\n\n${input.reason}\n\nReview: /approvals`,
      notifyChannels(settings.notifyChannel),
    ).catch(() => undefined);
  }

  return request;
}

function describeRequester(requestedBy: string): string {
  if (requestedBy.startsWith("ai_agent:")) {
    const name = requestedBy.slice("ai_agent:".length).replace(/_/g, " ");
    return `🤖 ${name}`;
  }
  return requestedBy;
}

/** Approve a pending request (optionally editing the payload first). */
export async function approveRequest(
  requestId: string,
  userId: string,
  note?: string | null,
  editedPayload?: Record<string, unknown> | null,
) {
  const req = await prisma.approvalRequest.findUnique({ where: { id: requestId } });
  if (!req) throw new ApprovalError("Approval request not found.", 404);
  if (req.status !== "pending") {
    throw new ApprovalError(`Cannot approve a request that is ${req.status}.`, 409);
  }

  const updated = await prisma.approvalRequest.update({
    where: { id: requestId },
    data: {
      status: "approved",
      reviewedBy: userId,
      reviewedAt: new Date(),
      reviewNote: note ?? null,
      ...(editedPayload ? { actionPayload: editedPayload as Prisma.InputJsonValue } : {}),
    },
  });

  await logAction({
    actorType: "user",
    actorId: userId,
    action: "approve",
    entityType: "ApprovalRequest",
    entityId: requestId,
    beforeState: { status: "pending" },
    afterState: { status: "approved", edited: !!editedPayload },
    reason: note ?? undefined,
    approvalId: requestId,
  });

  return updated;
}

/** Reject a pending request, recording the reason. */
export async function rejectRequest(requestId: string, userId: string, note?: string | null) {
  const req = await prisma.approvalRequest.findUnique({ where: { id: requestId } });
  if (!req) throw new ApprovalError("Approval request not found.", 404);
  if (req.status !== "pending") {
    throw new ApprovalError(`Cannot reject a request that is ${req.status}.`, 409);
  }

  const updated = await prisma.approvalRequest.update({
    where: { id: requestId },
    data: { status: "rejected", reviewedBy: userId, reviewedAt: new Date(), reviewNote: note ?? null },
  });

  await logAction({
    actorType: "user",
    actorId: userId,
    action: "reject",
    entityType: "ApprovalRequest",
    entityId: requestId,
    beforeState: { status: "pending" },
    afterState: { status: "rejected" },
    reason: note ?? undefined,
    approvalId: requestId,
  });

  return updated;
}

/** Mark any pending requests past their expiry as expired. Returns the count. */
export async function expireStaleApprovals(): Promise<number> {
  const res = await prisma.approvalRequest.updateMany({
    where: { status: "pending", expiresAt: { lt: new Date() } },
    data: { status: "expired" },
  });
  return res.count;
}

type ApprovalRow = Awaited<ReturnType<typeof prisma.approvalRequest.findUnique>>;

/** Map a DB row to the API/UI view shape. */
export function toApprovalView(row: NonNullable<ApprovalRow>): ApprovalRequestView {
  const agentName = row.requestedBy.startsWith("ai_agent:")
    ? row.requestedBy.slice("ai_agent:".length)
    : null;
  return {
    id: row.id,
    requestedBy: row.requestedBy,
    agentName,
    actionType: row.actionType,
    actionPayload: (row.actionPayload as Record<string, unknown>) ?? {},
    reason: row.reason,
    confidenceScore: row.confidenceScore,
    status: row.status as ApprovalStatus,
    reviewedBy: row.reviewedBy,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    reviewNote: row.reviewNote,
    expiresAt: row.expiresAt.toISOString(),
    executedAt: row.executedAt ? row.executedAt.toISOString() : null,
    executionResult: (row.executionResult as Record<string, unknown>) ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

/** List approval requests (expiring stale ones first). */
export async function listApprovals(opts: {
  status?: string | null;
  actionType?: string | null;
  requestedBy?: string | null;
} = {}): Promise<ApprovalRequestView[]> {
  await expireStaleApprovals();
  const where: Prisma.ApprovalRequestWhereInput = {};
  if (opts.status && opts.status !== "all") where.status = opts.status;
  if (opts.actionType) where.actionType = opts.actionType;
  if (opts.requestedBy) where.requestedBy = opts.requestedBy;
  const rows = await prisma.approvalRequest.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  return rows.map(toApprovalView);
}

/** Approve every pending request matching a requester or action type. */
export async function bulkApprove(
  filter: { requestedBy?: string; actionType?: string },
  userId: string,
): Promise<{ approved: number }> {
  await expireStaleApprovals();
  const where: Prisma.ApprovalRequestWhereInput = { status: "pending" };
  if (filter.requestedBy) where.requestedBy = filter.requestedBy;
  if (filter.actionType) where.actionType = filter.actionType;
  const pending = await prisma.approvalRequest.findMany({ where, select: { id: true } });
  // Approve one-by-one so each is audited individually.
  await runWithActor({ actorType: "user", actorId: userId, reason: "bulk approve" }, async () => {
    for (const p of pending) {
      try {
        await approveRequest(p.id, userId, "Bulk approved");
      } catch {
        /* skip ones that changed state under us */
      }
    }
  });
  return { approved: pending.length };
}
