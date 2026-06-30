import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ownsRecord } from "@/lib/tenant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/invoices/:id — invoice + payment history. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: params.id },
    include: { payments: { orderBy: { paidAt: "desc" } } },
  });
  if (!invoice || !ownsRecord(invoice)) return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  return NextResponse.json({ invoice });
}

/** PUT /api/invoices/:id — update fields. */
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const data: Record<string, unknown> = {};
  if (typeof body.invoiceNumber === "string") data.invoiceNumber = body.invoiceNumber.trim();
  if (typeof body.clientName === "string") data.clientName = body.clientName.trim();
  if (body.amount !== undefined) data.amount = Number(body.amount);
  if (typeof body.status === "string") data.status = body.status;
  if ("description" in body) data.description = body.description ? String(body.description) : null;
  if ("notes" in body) data.notes = body.notes ? String(body.notes) : null;
  if (body.issueDate) data.issueDate = new Date(String(body.issueDate));
  if (body.dueDate) data.dueDate = new Date(String(body.dueDate));
  // Tenant ownership guard (the by-id update below is not auto-scoped).
  const existing = await prisma.invoice.findUnique({ where: { id: params.id } });
  if (!existing || !ownsRecord(existing)) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }

  if (body.markFollowUp) {
    data.followUpCount = (existing.followUpCount ?? 0) + 1;
    data.lastFollowUp = new Date();
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "No valid fields to update." }, { status: 400 });
  }

  try {
    const invoice = await prisma.invoice.update({ where: { id: params.id }, data });
    return NextResponse.json({ invoice });
  } catch (err) {
    console.error("[invoices/:id] update failed:", err);
    return NextResponse.json({ error: "Invoice not found or update failed." }, { status: 404 });
  }
}

/** DELETE /api/invoices/:id */
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const existing = await prisma.invoice.findUnique({ where: { id: params.id } });
  if (!existing || !ownsRecord(existing)) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }
  try {
    await prisma.invoice.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }
}
