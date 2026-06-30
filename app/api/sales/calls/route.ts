import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { processCall } from "@/lib/calls/pipeline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/sales/calls — log a call from a pasted transcript or summary and
 * process it (extract commitments + sentiment). The zero-setup capture path.
 * GET — list recent calls.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      transcript?: string;
      summary?: string;
      clientName?: string;
      salesRepName?: string;
      platform?: string;
      direction?: string;
      duration?: number;
    };
    const text = (body.transcript || body.summary || "").trim();
    if (!text) {
      return NextResponse.json({ error: "Paste a call transcript or summary." }, { status: 400 });
    }

    const call = await prisma.salesCall.create({
      data: {
        platform: body.platform || "manual",
        direction: body.direction === "inbound" ? "inbound" : "outbound",
        clientName: body.clientName?.trim() || null,
        salesRepName: body.salesRepName?.trim() || null,
        duration: typeof body.duration === "number" ? body.duration : null,
        transcriptRaw: text,
        startedAt: new Date(),
        status: "pending",
      },
    });

    await processCall(call.id);

    const updated = await prisma.salesCall.findUnique({ where: { id: call.id } });
    const saved = await prisma.commitment.count({ where: { salesCallId: call.id } });
    return NextResponse.json({
      call: {
        id: call.id,
        status: updated?.status,
        summary: updated?.summary,
        sentiment: updated?.sentiment,
        outcome: updated?.outcome,
      },
      saved,
    });
  } catch (err) {
    console.error("[sales/calls POST] failed:", err);
    return NextResponse.json({ error: "Failed to process call." }, { status: 500 });
  }
}

export async function GET() {
  try {
    const calls = await prisma.salesCall.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
    return NextResponse.json({ calls });
  } catch (err) {
    console.error("[sales/calls GET] failed:", err);
    return NextResponse.json({ error: "Failed to list calls." }, { status: 500 });
  }
}
