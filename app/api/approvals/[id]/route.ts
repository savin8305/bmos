import { NextRequest, NextResponse } from "next/server";
import {
  approveRequest,
  rejectRequest,
  toApprovalView,
  ApprovalError,
  APPROVAL_ACTOR,
} from "@/lib/approval-engine";
import { executeApproval } from "@/lib/agents/execute";
import { prisma } from "@/lib/prisma";
import { ownsRecord } from "@/lib/tenant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/approvals/:id — approve or reject a pending request.
 * Body: { action: "approve" | "reject", note?: string, editedPayload?: {...} }
 * "Edit & Approve" passes editedPayload to override the action payload.
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  let body: { action?: string; note?: string | null; editedPayload?: Record<string, unknown> | null };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const action = String(body.action ?? "").toLowerCase();
  if (action !== "approve" && action !== "reject") {
    return NextResponse.json({ error: 'action must be "approve" or "reject".' }, { status: 400 });
  }

  // Tenant ownership guard: the by-id findUnique/update inside the approval
  // engine is not auto-scoped, so verify the request belongs to the active
  // tenant before approving/rejecting (defends against cross-tenant IDOR).
  const existing = await prisma.approvalRequest.findUnique({ where: { id: params.id } });
  if (!existing || !ownsRecord(existing)) {
    return NextResponse.json({ error: "Approval request not found." }, { status: 404 });
  }

  try {
    if (action === "reject") {
      const updated = await rejectRequest(params.id, APPROVAL_ACTOR, body.note ?? null);
      return NextResponse.json({ request: toApprovalView(updated) });
    }

    // Approve, then execute immediately. An execution failure does not undo the
    // approval — it's surfaced in executionResult and the request stays for retry.
    const approved = await approveRequest(params.id, APPROVAL_ACTOR, body.note ?? null, body.editedPayload ?? null);
    let executionError: string | null = null;
    try {
      await executeApproval(approved.id);
    } catch (execErr) {
      executionError = execErr instanceof Error ? execErr.message : "Execution failed.";
      console.error("[approvals] execution after approve failed:", execErr);
    }
    const finalRow = await prisma.approvalRequest.findUnique({ where: { id: params.id } });
    return NextResponse.json({
      request: finalRow ? toApprovalView(finalRow) : toApprovalView(approved),
      executionError,
    });
  } catch (err) {
    if (err instanceof ApprovalError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[approvals] action failed:", err);
    return NextResponse.json({ error: "Could not update the request." }, { status: 500 });
  }
}
