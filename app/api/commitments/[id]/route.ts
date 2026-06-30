import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ownsRecord } from "@/lib/tenant";
import { parseDeadline } from "@/lib/dates";
import type { Priority, Status } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUSES: Status[] = ["open", "done", "overdue", "cancelled"];
const PRIORITIES: Priority[] = ["high", "medium", "low"];

/** PATCH /api/commitments/:id — update fields (status change, inline edits). */
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const data: Record<string, unknown> = {};

  if (typeof body.owner === "string" && body.owner.trim()) data.owner = body.owner.trim();
  if (typeof body.task === "string" && body.task.trim()) data.task = body.task.trim();
  if ("client" in body) data.client = body.client ? String(body.client).trim() || null : null;
  if ("project" in body) data.project = body.project ? String(body.project).trim() || null : null;

  if (typeof body.status === "string") {
    const s = body.status.toLowerCase() as Status;
    if (!STATUSES.includes(s)) {
      return NextResponse.json({ error: `Invalid status: ${body.status}` }, { status: 400 });
    }
    data.status = s;
  }

  if (typeof body.priority === "string") {
    const p = body.priority.toLowerCase() as Priority;
    if (!PRIORITIES.includes(p)) {
      return NextResponse.json({ error: `Invalid priority: ${body.priority}` }, { status: 400 });
    }
    data.priority = p;
  }

  if ("deadlineRaw" in body) {
    const raw = body.deadlineRaw ? String(body.deadlineRaw).trim() : null;
    data.deadlineRaw = raw;
    data.deadline = parseDeadline(raw);
  }
  if ("deadline" in body) {
    if (!body.deadline) {
      data.deadline = null;
    } else {
      const d = new Date(String(body.deadline));
      data.deadline = isNaN(d.getTime()) ? null : d;
    }
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "No valid fields to update." }, { status: 400 });
  }

  const existing = await prisma.commitment.findUnique({ where: { id: params.id } });
  if (!existing || !ownsRecord(existing)) return NextResponse.json({ error: "Commitment not found." }, { status: 404 });

  try {
    const commitment = await prisma.commitment.update({ where: { id: params.id }, data });
    return NextResponse.json({ commitment });
  } catch (err) {
    console.error("[commitments] update failed:", err);
    return NextResponse.json({ error: "Commitment not found or update failed." }, { status: 404 });
  }
}

/** DELETE /api/commitments/:id */
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const existing = await prisma.commitment.findUnique({ where: { id: params.id } });
  if (!existing || !ownsRecord(existing)) return NextResponse.json({ error: "Commitment not found." }, { status: 404 });

  try {
    await prisma.commitment.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[commitments] delete failed:", err);
    return NextResponse.json({ error: "Commitment not found." }, { status: 404 });
  }
}
