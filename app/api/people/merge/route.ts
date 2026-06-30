import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/people/merge — merge `from` into `to`: reassigns commitments to the
 * canonical name and removes the duplicate Person record.
 */
export async function POST(req: NextRequest) {
  let body: { from?: string; to?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const from = body.from?.trim();
  const to = body.to?.trim();
  if (!from || !to || from === to) {
    return NextResponse.json({ error: "Provide distinct `from` and `to` names." }, { status: 400 });
  }

  try {
    const updated = await prisma.commitment.updateMany({
      where: { owner: { equals: from, mode: "insensitive" } },
      data: { owner: to, personId: null },
    });
    await prisma.person.deleteMany({ where: { name: { equals: from, mode: "insensitive" } } });
    return NextResponse.json({ ok: true, reassigned: updated.count });
  } catch (err) {
    console.error("[people/merge] failed:", err);
    return NextResponse.json({ error: "Merge failed." }, { status: 500 });
  }
}
