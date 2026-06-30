import { NextRequest, NextResponse } from "next/server";
import { format, isSameMonth, subMonths } from "date-fns";
import { prisma } from "@/lib/prisma";
import { ownsRecord } from "@/lib/tenant";
import { isOverdue } from "@/lib/dates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/analytics/client/:id — per-client commitments, invoices & 6-month trend. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const client = await prisma.client.findUnique({ where: { id: params.id } });
    if (!client || !ownsRecord(client)) return NextResponse.json({ error: "Client not found." }, { status: 404 });

    const [commitments, invoices] = await Promise.all([
      prisma.commitment.findMany({
        where: {
          OR: [{ clientId: client.id }, { client: { equals: client.name, mode: "insensitive" } }],
        },
        orderBy: [{ deadline: "asc" }, { createdAt: "desc" }],
      }),
      prisma.invoice.findMany({
        where: {
          OR: [{ clientId: client.id }, { clientName: { equals: client.name, mode: "insensitive" } }],
        },
        orderBy: { issueDate: "desc" },
      }),
    ]);

    const monthlyTrend = Array.from({ length: 6 }, (_, k) => subMonths(new Date(), 5 - k)).map((m) => ({
      month: format(m, "MMM yy"),
      invoiced: invoices
        .filter((i) => isSameMonth(new Date(i.issueDate), m))
        .reduce((s, i) => s + i.amount, 0),
      collected: invoices
        .filter((i) => i.paidDate && isSameMonth(new Date(i.paidDate), m))
        .reduce((s, i) => s + i.paidAmount, 0),
    }));

    const totals = {
      invoiced: invoices.reduce((s, i) => s + i.amount, 0),
      collected: invoices.reduce((s, i) => s + i.paidAmount, 0),
      outstanding: invoices.reduce((s, i) => s + (i.amount - i.paidAmount), 0),
      openCommitments: commitments.filter((c) => c.status === "open" || c.status === "overdue").length,
      overdueCommitments: commitments.filter((c) => isOverdue(c.deadline, c.status)).length,
    };

    return NextResponse.json({ client, commitments, invoices, monthlyTrend, totals });
  } catch (err) {
    console.error("[analytics/client/:id] failed:", err);
    return NextResponse.json({ error: "Could not load client analytics." }, { status: 500 });
  }
}
