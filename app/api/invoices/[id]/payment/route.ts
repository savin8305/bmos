import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ownsRecord } from "@/lib/tenant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/invoices/:id/payment — record a (partial or full) payment.
 * Updates paidAmount and recomputes status (paid / partial).
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  let body: { amount?: number; paidAt?: string; method?: string; reference?: string; notes?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const amount = Number(body.amount);
  if (!amount || amount <= 0) {
    return NextResponse.json({ error: "A positive payment amount is required." }, { status: 400 });
  }

  const invoice = await prisma.invoice.findUnique({ where: { id: params.id } });
  if (!invoice || !ownsRecord(invoice)) return NextResponse.json({ error: "Invoice not found." }, { status: 404 });

  const paidAt = body.paidAt ? new Date(body.paidAt) : new Date();
  const newPaid = invoice.paidAmount + amount;
  const fullyPaid = newPaid >= invoice.amount - 0.01;

  try {
    await prisma.paymentHistory.create({
      data: {
        invoiceId: invoice.id,
        amount,
        paidAt,
        method: body.method ?? null,
        reference: body.reference ?? null,
        notes: body.notes ?? null,
      },
    });
    const updated = await prisma.invoice.update({
      where: { id: invoice.id },
      data: {
        paidAmount: newPaid,
        status: fullyPaid ? "paid" : "partial",
        paidDate: fullyPaid ? paidAt : invoice.paidDate,
      },
    });
    return NextResponse.json({ invoice: updated });
  } catch (err) {
    console.error("[invoices/:id/payment] failed:", err);
    return NextResponse.json({ error: "Could not record payment." }, { status: 500 });
  }
}
