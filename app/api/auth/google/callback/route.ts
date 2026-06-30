import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";
import { googleOAuthClient, saveIntegration } from "@/lib/integrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/auth/google/callback — exchange the code, store tokens, return to settings. */
export async function GET(req: NextRequest) {
  const base = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
  const code = req.nextUrl.searchParams.get("code");
  if (!code) {
    return NextResponse.redirect(`${base}/settings?tab=integrations&error=google`);
  }

  try {
    const oauth = googleOAuthClient();
    const { tokens } = await oauth.getToken(code);
    oauth.setCredentials(tokens);

    let email: string | undefined;
    try {
      const oauth2 = google.oauth2({ version: "v2", auth: oauth });
      const me = await oauth2.userinfo.get();
      email = me.data.email ?? undefined;
    } catch {
      /* email is best-effort */
    }

    await saveIntegration({
      type: "gmail",
      accessToken: tokens.access_token ?? "",
      refreshToken: tokens.refresh_token ?? null,
      expiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
      metadata: { email },
    });

    return NextResponse.redirect(`${base}/settings?tab=integrations&connected=gmail`);
  } catch (err) {
    console.error("[auth/google/callback] failed:", err);
    return NextResponse.redirect(`${base}/settings?tab=integrations&error=google`);
  }
}
