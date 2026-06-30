import { NextResponse } from "next/server";
import { getActivationData } from "@/lib/activation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/activation — live onboarding stage, unlocked nav tier, and checklist. */
export async function GET() {
  try {
    const data = await getActivationData();
    return NextResponse.json(data);
  } catch (err) {
    console.error("[activation] failed:", err);
    return NextResponse.json({ error: "Failed to compute activation." }, { status: 500 });
  }
}
