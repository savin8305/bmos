import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseDeadline } from "@/lib/dates";
import type { Priority } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIORITIES: Priority[] = ["high", "medium", "low"];

/** GET /api/commitments — all commitments, newest deadlines first.
 *  Each is enriched with its linked AIOutput confidence (Phase 5 Trust Layer). */
export async function GET() {
  try {
    const commitments = await prisma.commitment.findMany({
      orderBy: [{ status: "asc" }, { deadline: "asc" }, { createdAt: "desc" }],
    });

    const ids = commitments.map((c) => c.id);
    const outputs = ids.length
      ? await prisma.aIOutput.findMany({
          where: { linkedEntityType: "Commitment", linkedEntityId: { in: ids } },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            linkedEntityId: true,
            confidenceScore: true,
            confidenceFactors: true,
            verificationStatus: true,
          },
        })
      : [];

    // First (newest) AIOutput per commitment.
    const byCommitment = new Map<string, (typeof outputs)[number]>();
    for (const o of outputs) {
      if (o.linkedEntityId && !byCommitment.has(o.linkedEntityId)) {
        byCommitment.set(o.linkedEntityId, o);
      }
    }

    const enriched = commitments.map((c) => {
      const o = byCommitment.get(c.id);
      return {
        ...c,
        aiConfidence: o
          ? {
              aiOutputId: o.id,
              score: o.confidenceScore,
              factors: o.confidenceFactors,
              verificationStatus: o.verificationStatus,
            }
          : null,
      };
    });

    return NextResponse.json({ commitments: enriched });
  } catch (err) {
    console.error("[commitments] list failed:", err);
    return NextResponse.json({ error: "Could not load commitments." }, { status: 500 });
  }
}

/** POST /api/commitments — manually create a commitment (Quick Add). */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const owner = String(body.owner ?? "").trim();
  const task = String(body.task ?? "").trim();
  if (!owner || !task) {
    return NextResponse.json({ error: "Owner and task are required." }, { status: 400 });
  }

  const priorityInput = String(body.priority ?? "medium").toLowerCase() as Priority;
  const priority = PRIORITIES.includes(priorityInput) ? priorityInput : "medium";

  // Accept either a concrete ISO deadline or free text ("next Friday").
  const deadlineRaw = body.deadlineRaw ? String(body.deadlineRaw).trim() : null;
  let deadline: Date | null = null;
  if (body.deadline) {
    const d = new Date(String(body.deadline));
    if (!isNaN(d.getTime())) deadline = d;
  }
  if (!deadline && deadlineRaw) deadline = parseDeadline(deadlineRaw);

  try {
    const commitment = await prisma.commitment.create({
      data: {
        owner,
        task,
        client: body.client ? String(body.client).trim() || null : null,
        project: body.project ? String(body.project).trim() || null : null,
        deadlineRaw,
        deadline,
        priority,
        status: "open",
        sourceType: "manual",
      },
    });
    return NextResponse.json({ commitment }, { status: 201 });
  } catch (err) {
    console.error("[commitments] create failed:", err);
    return NextResponse.json({ error: "Could not create commitment." }, { status: 500 });
  }
}
