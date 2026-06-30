import { NextRequest, NextResponse } from "next/server";
import { executeApproval, executeApprovedBacklog, ExecutionError } from "@/lib/agents/execute";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * POST /api/agents/execute — execute approved actions.
 * Body: { approvalId } to execute one, or {} to sweep the approved backlog.
 */
export async function POST(req: NextRequest) {
  let body: { approvalId?: string };
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  try {
    if (body.approvalId) {
      const result = await executeApproval(body.approvalId);
      return NextResponse.json({ executed: 1, result });
    }
    const result = await executeApprovedBacklog();
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof ExecutionError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[agents] execute failed:", err);
    return NextResponse.json({ error: "Execution failed." }, { status: 500 });
  }
}
