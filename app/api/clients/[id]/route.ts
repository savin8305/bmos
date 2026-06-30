import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ownsRecord } from "@/lib/tenant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/clients/:id — client + its projects + full commitment timeline. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const client = await prisma.client.findUnique({ where: { id: params.id } });
    if (!client || !ownsRecord(client)) return NextResponse.json({ error: "Client not found." }, { status: 404 });

    const [projects, commitments] = await Promise.all([
      prisma.project.findMany({ where: { clientId: client.id } }),
      prisma.commitment.findMany({
        where: { clientId: client.id },
        orderBy: [{ deadline: "asc" }, { createdAt: "desc" }],
      }),
    ]);

    return NextResponse.json({ client, projects, commitments });
  } catch (err) {
    console.error("[clients/:id] failed:", err);
    return NextResponse.json({ error: "Could not load client." }, { status: 500 });
  }
}
