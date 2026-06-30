import { NextResponse } from "next/server";
import { analyzeDependencies } from "@/lib/industry-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** GET /api/industry/manufacturing/dependencies — how delayed orders affect projects. */
export async function GET() {
  try {
    const dependencies = await analyzeDependencies();
    return NextResponse.json({ dependencies });
  } catch (err) {
    console.error("[industry/manufacturing/dependencies] failed:", err);
    return NextResponse.json({ error: "Could not analyze dependencies." }, { status: 500 });
  }
}
