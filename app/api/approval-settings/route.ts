import { NextRequest, NextResponse } from "next/server";
import { getApprovalSettings, updateApprovalSettings, ACTION_TYPES } from "@/lib/approval-engine";
import type { ApprovalSettingsData } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/approval-settings — current settings + the action catalog for the UI. */
export async function GET() {
  try {
    const settings = await getApprovalSettings();
    return NextResponse.json({ settings, actionTypes: ACTION_TYPES });
  } catch (err) {
    console.error("[approval-settings] read failed:", err);
    return NextResponse.json({ error: "Could not load settings." }, { status: 500 });
  }
}

/** PUT /api/approval-settings — update settings. */
export async function PUT(req: NextRequest) {
  let body: Partial<ApprovalSettingsData>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  try {
    const settings = await updateApprovalSettings(body);
    return NextResponse.json({ settings });
  } catch (err) {
    console.error("[approval-settings] update failed:", err);
    return NextResponse.json({ error: "Could not save settings." }, { status: 500 });
  }
}
