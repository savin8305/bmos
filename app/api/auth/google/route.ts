import { NextResponse } from "next/server";
import { googleOAuthClient, hasGoogleConfig, GMAIL_SCOPES } from "@/lib/integrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/auth/google — start the Gmail OAuth consent flow. */
export async function GET() {
  if (!hasGoogleConfig()) {
    return NextResponse.json(
      { error: "Google OAuth is not configured. Set GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET." },
      { status: 503 },
    );
  }
  const url = googleOAuthClient().generateAuthUrl({
    access_type: "offline",
    prompt: "consent", // force a refresh_token
    scope: GMAIL_SCOPES,
  });
  return NextResponse.redirect(url);
}
