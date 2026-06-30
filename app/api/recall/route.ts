import { NextResponse } from "next/server";
import { recall } from "@/lib/recall";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/recall — { query } → cross-entity hits + optional AI answer. */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { query?: string };
    const query = (body.query ?? "").trim();
    if (!query) {
      return NextResponse.json({ error: "query is required." }, { status: 400 });
    }
    const result = await recall(query);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[recall] failed:", err);
    return NextResponse.json({ error: "Recall failed." }, { status: 500 });
  }
}
