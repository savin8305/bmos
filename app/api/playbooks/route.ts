import { NextResponse } from "next/server";
import { evaluatePlaybooks } from "@/lib/playbooks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/playbooks — every playbook with its current live matches. */
export async function GET() {
  try {
    const report = await evaluatePlaybooks();
    return NextResponse.json(report);
  } catch (err) {
    console.error("[playbooks] failed:", err);
    return NextResponse.json({ error: "Failed to evaluate playbooks." }, { status: 500 });
  }
}
