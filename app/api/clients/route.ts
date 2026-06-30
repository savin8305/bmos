import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isOverdue } from "@/lib/dates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/clients — clients with computed commitment stats, sorted by risk. */
export async function GET() {
  try {
    const [clients, commitments, projects] = await Promise.all([
      prisma.client.findMany(),
      prisma.commitment.findMany({
        select: { clientId: true, status: true, deadline: true, updatedAt: true },
      }),
      prisma.project.findMany({ select: { clientId: true } }),
    ]);

    const result = clients.map((client) => {
      const theirs = commitments.filter((c) => c.clientId === client.id);
      const open = theirs.filter((c) => c.status === "open" || c.status === "overdue").length;
      const overdue = theirs.filter((c) => isOverdue(c.deadline, c.status)).length;
      const projectCount = projects.filter((p) => p.clientId === client.id).length;
      const lastActivity =
        theirs.length > 0
          ? new Date(Math.max(...theirs.map((c) => new Date(c.updatedAt).getTime()))).toISOString()
          : null;
      return {
        id: client.id,
        name: client.name,
        status: client.status,
        riskScore: client.riskScore,
        openCommitments: open,
        overdueCommitments: overdue,
        projectCount,
        lastActivity,
      };
    });

    result.sort((a, b) => b.riskScore - a.riskScore);
    return NextResponse.json({ clients: result });
  } catch (err) {
    console.error("[clients] list failed:", err);
    return NextResponse.json({ error: "Could not load clients." }, { status: 500 });
  }
}
