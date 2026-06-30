import { NextRequest, NextResponse } from "next/server";
import { getIntegration, getMetadata, mergeMetadata } from "@/lib/integrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/integrations/outlook/settings — toggle whether Sent Items are synced. */
export async function POST(req: NextRequest) {
  if (!(await getIntegration("microsoft"))) {
    return NextResponse.json({ error: "Microsoft is not connected." }, { status: 409 });
  }
  const body = (await req.json().catch(() => ({}))) as { includeSent?: boolean };
  if (typeof body.includeSent !== "boolean") {
    return NextResponse.json({ error: "includeSent (boolean) is required." }, { status: 400 });
  }
  await mergeMetadata("microsoft", { outlookIncludeSent: body.includeSent });
  const meta = (await getMetadata("microsoft")) as Record<string, unknown>;
  return NextResponse.json({ includeSent: Boolean(meta.outlookIncludeSent) });
}
