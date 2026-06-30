import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hasApiKey, PROVIDER_LABEL, MODEL } from "@/lib/anthropic";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/health — system status for uptime checks / deploy smoke tests. */
export async function GET() {
  let dbOk = false;
  let commitmentCount: number | null = null;
  try {
    commitmentCount = await prisma.commitment.count();
    dbOk = true;
  } catch (err) {
    console.error("[health] db check failed:", err);
  }

  const ok = dbOk;
  return NextResponse.json(
    {
      status: ok ? "ok" : "degraded",
      database: dbOk ? "connected" : "unavailable",
      llm: hasApiKey() ? { configured: true, provider: PROVIDER_LABEL, model: MODEL } : { configured: false },
      // Back-compat alias for existing smoke tests.
      anthropicKey: hasApiKey() ? "configured" : "missing",
      commitmentCount,
      timestamp: new Date().toISOString(),
    },
    { status: ok ? 200 : 503 },
  );
}
