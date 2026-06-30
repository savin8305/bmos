import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function csvCell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** GET /api/data — export all commitments as CSV. */
export async function GET() {
  const commitments = await prisma.commitment.findMany({ orderBy: { createdAt: "desc" } });
  const columns = [
    "id",
    "owner",
    "task",
    "client",
    "project",
    "deadline",
    "deadlineRaw",
    "status",
    "priority",
    "sourceType",
    "createdAt",
  ] as const;
  const header = columns.join(",");
  const rows = commitments.map((c) => columns.map((col) => csvCell((c as Record<string, unknown>)[col])).join(","));
  const csv = [header, ...rows].join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="commitments.csv"`,
    },
  });
}

/** DELETE /api/data — danger zone: delete all commitments (+ derived graph). */
export async function DELETE() {
  try {
    await prisma.knowledgeEdge.deleteMany();
    await prisma.knowledgeNode.deleteMany();
    const result = await prisma.commitment.deleteMany();
    return NextResponse.json({ deleted: result.count });
  } catch (err) {
    console.error("[data] delete failed:", err);
    return NextResponse.json({ error: "Delete failed." }, { status: 500 });
  }
}
