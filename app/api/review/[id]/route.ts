import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ownsRecord } from "@/lib/tenant";
import { applyReviewAction, ReviewError, type ReviewAction } from "@/lib/review";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ACTIONS: ReviewAction[] = ["confirm", "correct", "reject"];

/**
 * POST /api/review/:id — apply a review decision to one AIOutput.
 * Body: { action: "confirm" | "correct" | "reject", correctedOutput?: {...} }
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  let body: { action?: string; correctedOutput?: Record<string, unknown> | null };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const action = String(body.action ?? "").toLowerCase() as ReviewAction;
  if (!ACTIONS.includes(action)) {
    return NextResponse.json(
      { error: `Invalid action. Expected one of: ${ACTIONS.join(", ")}.` },
      { status: 400 },
    );
  }
  if (action === "correct" && (!body.correctedOutput || typeof body.correctedOutput !== "object")) {
    return NextResponse.json(
      { error: "A correctedOutput object is required to correct an item." },
      { status: 400 },
    );
  }

  // Tenant ownership guard: the by-id read/update inside applyReviewAction is not
  // auto-scoped, so verify the AIOutput belongs to the active tenant before acting.
  const output = await prisma.aIOutput.findUnique({ where: { id: params.id } });
  if (!output || !ownsRecord(output)) {
    return NextResponse.json({ error: "Review item not found." }, { status: 404 });
  }

  try {
    const result = await applyReviewAction({
      id: params.id,
      action,
      correctedOutput: body.correctedOutput ?? null,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof ReviewError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[review] action failed:", err);
    return NextResponse.json({ error: "Could not apply the review action." }, { status: 500 });
  }
}
