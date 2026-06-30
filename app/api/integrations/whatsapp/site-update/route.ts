import { NextRequest, NextResponse } from "next/server";
import { handleSiteUpdate } from "@/lib/whatsapp/handlers/site-update";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/integrations/whatsapp/site-update
 * Body: { message: string, photos?: string[] }
 * Construction-only capture of a site update from a WhatsApp-style message.
 */
export async function POST(req: NextRequest) {
  let body: { message?: string; photos?: string[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  try {
    const result = await handleSiteUpdate({ message: body.message ?? "", photos: body.photos });
    return NextResponse.json(result, { status: result.saved ? 200 : 422 });
  } catch (err) {
    console.error("[whatsapp/site-update] failed:", err);
    return NextResponse.json({ error: "Could not process the site update." }, { status: 500 });
  }
}
