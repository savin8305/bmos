/**
 * Phase 5 — Action Agents: the execution engine.
 *
 * CRITICAL SAFETY RULE: no action reaches an external system without an
 * approved (or auto-approved) ApprovalRequest. Every handler calls
 * assertApprovalChecked() first. Execution runs inside the agent's actor context
 * so any resulting data change auto-logs to the audit trail as that agent.
 */

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { runWithActor, logAction } from "@/lib/audit";
import { sendEmail, sendWhatsApp, dispatch } from "@/lib/notify";
import { businessName } from "./shared";

type ApprovalRow = NonNullable<Awaited<ReturnType<typeof prisma.approvalRequest.findUnique>>>;

export class ExecutionError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/**
 * The lint-style gate every handler calls first. Throws unless the request
 * exists, is approved/auto-approved, and has not already executed.
 */
export function assertApprovalChecked(request: ApprovalRow | null): asserts request is ApprovalRow {
  if (!request) throw new ExecutionError("No approval request found for this action.", 404);
  if (request.status !== "approved" && request.status !== "auto_approved") {
    throw new ExecutionError(`Action is not approved (status: ${request.status}).`, 409);
  }
  if (request.executedAt) throw new ExecutionError("Action has already been executed.", 409);
}

const payloadOf = (r: ApprovalRow) => (r.actionPayload as Record<string, unknown>) ?? {};
const str = (v: unknown, fallback = "") => (v == null ? fallback : String(v));

// --- Handlers (each asserts approval first) ---------------------------------

async function sendWhatsAppHandler(req: ApprovalRow): Promise<Record<string, unknown>> {
  assertApprovalChecked(req);
  const p = payloadOf(req);
  const delivered = await sendWhatsApp(str(p.message));
  if (delivered && p.invoiceId) await bumpFollowUp(String(p.invoiceId));
  return { channel: "whatsapp", to: p.clientName ?? null, delivered, note: delivered ? undefined : "WhatsApp not configured — message not sent." };
}

async function sendEmailHandler(req: ApprovalRow): Promise<Record<string, unknown>> {
  assertApprovalChecked(req);
  const p = payloadOf(req);
  const subject = str(p.subject, `Update from ${businessName()}`);
  const body = str(p.body ?? p.message);
  const delivered = await sendEmail(subject, body);
  if (delivered && p.invoiceId) await bumpFollowUp(String(p.invoiceId));
  return { channel: "email", subject, delivered, note: delivered ? undefined : "Email (Resend) not configured — not sent." };
}

async function updateCrmFieldHandler(req: ApprovalRow): Promise<Record<string, unknown>> {
  assertApprovalChecked(req);
  const p = payloadOf(req);
  // No live CRM integration in the schema — record the intended update. When the
  // target is a local invoice we can additionally keep the local mirror correct.
  return {
    simulated: true,
    entity: p.entity ?? null,
    field: p.field ?? null,
    value: p.value ?? null,
    note: "No live CRM integration connected — recorded the intended update for the audit trail.",
  };
}

async function updateInvoiceStatusHandler(req: ApprovalRow): Promise<Record<string, unknown>> {
  assertApprovalChecked(req);
  const p = payloadOf(req);
  const id = str(p.invoiceId);
  const invoice = id ? await prisma.invoice.findUnique({ where: { id } }) : null;
  if (!invoice) return { skipped: true, note: "Invoice no longer exists." };
  const status = str(p.status, "paid");
  await prisma.invoice.update({
    where: { id },
    data: { status, ...(status === "paid" ? { paidDate: new Date() } : {}) },
  });
  return { invoiceId: id, newStatus: status };
}

async function markCommitmentDoneHandler(req: ApprovalRow): Promise<Record<string, unknown>> {
  assertApprovalChecked(req);
  const p = payloadOf(req);
  const id = str(p.commitmentId);
  const c = id ? await prisma.commitment.findUnique({ where: { id } }) : null;
  if (!c) return { skipped: true, note: "Commitment no longer exists." };
  await prisma.commitment.update({ where: { id }, data: { status: "done" } });
  return { commitmentId: id, newStatus: "done" };
}

async function createCalendarEventHandler(req: ApprovalRow): Promise<Record<string, unknown>> {
  assertApprovalChecked(req);
  const p = payloadOf(req);
  // Real event creation needs the Google Calendar scope (calendar.events) added
  // to the Gmail OAuth + a reconnect. Until then we record the proposed event.
  return {
    simulated: true,
    title: p.title ?? null,
    suggestedTimes: p.suggestedTimes ?? [],
    attendees: p.attendees ?? [],
    note: "Connect Google Calendar (calendar.events scope) to create real events.",
  };
}

async function createTaskHandler(req: ApprovalRow): Promise<Record<string, unknown>> {
  assertApprovalChecked(req);
  const p = payloadOf(req);
  const id = str(p.commitmentId);
  const owner = str(p.suggestedOwner);
  const c = id ? await prisma.commitment.findUnique({ where: { id } }) : null;
  if (!c) return { skipped: true, note: "Commitment no longer exists." };
  if (owner) await prisma.commitment.update({ where: { id }, data: { owner } });
  const notified = await sendWhatsApp(str(p.message, `New task assigned: ${c.task}`));
  return { commitmentId: id, assignedTo: owner || c.owner, notified };
}

async function bumpFollowUp(invoiceId: string) {
  const inv = await prisma.invoice.findUnique({ where: { id: invoiceId } });
  if (!inv) return;
  await prisma.invoice.update({
    where: { id: invoiceId },
    data: { followUpCount: { increment: 1 }, lastFollowUp: new Date() },
  });
}

const HANDLERS: Record<string, (req: ApprovalRow) => Promise<Record<string, unknown>>> = {
  send_whatsapp_message: sendWhatsAppHandler,
  send_email: sendEmailHandler,
  update_crm_field: updateCrmFieldHandler,
  update_invoice_status: updateInvoiceStatusHandler,
  mark_commitment_done: markCommitmentDoneHandler,
  create_calendar_event: createCalendarEventHandler,
  create_task: createTaskHandler,
};

/**
 * Execute one approved action. Retries once on failure, then marks the request
 * with an error and notifies the founder. Returns the execution result.
 */
export async function executeApproval(requestOrId: ApprovalRow | string): Promise<Record<string, unknown>> {
  const id = typeof requestOrId === "string" ? requestOrId : requestOrId.id;
  const fresh = await prisma.approvalRequest.findUnique({ where: { id } });
  assertApprovalChecked(fresh); // narrows `fresh` to ApprovalRow

  const handler = HANDLERS[fresh.actionType];
  if (!handler) throw new ExecutionError(`No executor for action type: ${fresh.actionType}.`, 400);

  const agentId = fresh.requestedBy.startsWith("ai_agent:")
    ? fresh.requestedBy.slice("ai_agent:".length)
    : fresh.requestedBy;

  return runWithActor(
    { actorType: "ai_agent", actorId: agentId, reason: fresh.reason, approvalId: fresh.id },
    async () => {
      let result: Record<string, unknown> | null = null;
      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 2 && !result; attempt++) {
        try {
          result = await handler(fresh);
        } catch (err) {
          lastErr = err;
          console.error(`[agents] execute attempt ${attempt + 1} failed for ${fresh.id}:`, err);
        }
      }

      if (!result) {
        await prisma.approvalRequest.update({
          where: { id: fresh.id },
          data: { executionResult: { error: String(lastErr) } },
        });
        await dispatch(
          "⚠️ Agent action failed",
          `${fresh.requestedBy} → ${fresh.actionType} failed after a retry. See Approvals.`,
        ).catch(() => undefined);
        throw new ExecutionError("Execution failed after one retry.", 502);
      }

      await prisma.approvalRequest.update({
        where: { id: fresh.id },
        data: { executedAt: new Date(), executionResult: result as Prisma.InputJsonValue },
      });
      await logAction({
        actorType: "ai_agent",
        actorId: agentId,
        action: "execute_action",
        entityType: "ApprovalRequest",
        entityId: fresh.id,
        afterState: result,
        reason: fresh.reason,
        approvalId: fresh.id,
      });
      return result;
    },
  );
}

/** Execute every approved/auto-approved request that hasn't run yet (sweep). */
export async function executeApprovedBacklog(): Promise<{ executed: number; failed: number }> {
  const pending = await prisma.approvalRequest.findMany({
    where: { status: { in: ["approved", "auto_approved"] }, executedAt: null },
    select: { id: true },
    take: 50,
  });
  let executed = 0;
  let failed = 0;
  for (const p of pending) {
    try {
      await executeApproval(p.id);
      executed++;
    } catch {
      failed++;
    }
  }
  return { executed, failed };
}
