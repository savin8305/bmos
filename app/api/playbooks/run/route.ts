import { NextResponse } from "next/server";
import { runPlaybook } from "@/lib/playbooks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/playbooks/run — { playbookId, matchKeys? }
 * Creates approval requests for the matches; nothing executes without approval.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      playbookId?: string;
      matchKeys?: string[];
    };
    if (!body.playbookId) {
      return NextResponse.json({ error: "playbookId is required." }, { status: 400 });
    }
    const result = await runPlaybook(body.playbookId, body.matchKeys);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[playbooks/run] failed:", err);
    const message = err instanceof Error ? err.message : "Failed to run playbook.";
    const status = message === "Unknown playbook." ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
