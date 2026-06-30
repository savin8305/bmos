import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Try to link an invoice to an existing Client by name (case-insensitive). */
async function resolveClientId(clientName: string, given?: string | null): Promise<string | null> {
  if (given) return given;
  if (!clientName) return null;
  const client = await prisma.client.findFirst({
    where: { name: { equals: clientName, mode: "insensitive" } },
  });
  return client?.id ?? null;
}

/** GET /api/invoices — all invoices, soonest due first. */
export async function GET() {
  try {
    const invoices = await prisma.invoice.findMany({ orderBy: [{ dueDate: "asc" }] });
    return NextResponse.json({ invoices });
  } catch (err) {
    console.error("[invoices] list failed:", err);
    return NextResponse.json({ error: "Could not load invoices." }, { status: 500 });
  }
}

/** POST /api/invoices — create an invoice. */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const invoiceNumber = String(body.invoiceNumber ?? "").trim();
  const clientName = String(body.clientName ?? "").trim();
  const amount = Number(body.amount);
  const issueDate = body.issueDate ? new Date(String(body.issueDate)) : null;
  const dueDate = body.dueDate ? new Date(String(body.dueDate)) : null;

  if (!invoiceNumber || !clientName || !amount || !issueDate || !dueDate) {
    return NextResponse.json(
      { error: "invoiceNumber, clientName, amount, issueDate and dueDate are required." },
      { status: 400 },
    );
  }
  if (isNaN(issueDate.getTime()) || isNaN(dueDate.getTime())) {
    return NextResponse.json({ error: "Invalid issue or due date." }, { status: 400 });
  }

  try {
    const clientId = await resolveClientId(clientName, body.clientId ? String(body.clientId) : null);
    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber,
        clientName,
        clientId,
        amount,
        currency: String(body.currency ?? "INR"),
        issueDate,
        dueDate,
        status: String(body.status ?? "unpaid"),
        description: body.description ? String(body.description) : null,
        source: "manual",
      },
    });
    return NextResponse.json({ invoice }, { status: 201 });
  } catch (err) {
    console.error("[invoices] create failed:", err);
    return NextResponse.json({ error: "Could not create invoice." }, { status: 500 });
  }
}
