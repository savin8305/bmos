import { NextRequest, NextResponse } from "next/server";
import { WebClient } from "@slack/web-api";
import { saveIntegration } from "@/lib/integrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/auth/slack/callback — exchange the code for a workspace token. */
export async function GET(req: NextRequest) {
  const base = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
  const code = req.nextUrl.searchParams.get("code");
  if (!code) {
    return NextResponse.redirect(`${base}/settings?tab=integrations&error=slack`);
  }

  try {
    const result = await new WebClient().oauth.v2.access({
      client_id: process.env.SLACK_CLIENT_ID!,
      client_secret: process.env.SLACK_CLIENT_SECRET!,
      code,
      redirect_uri: process.env.SLACK_REDIRECT_URI || `${base}/api/auth/slack/callback`,
    });

    const token =
      (result.access_token as string | undefined) ||
      ((result.authed_user as { access_token?: string } | undefined)?.access_token ?? "");
    const team = result.team as { id?: string; name?: string } | undefined;

    if (!token) throw new Error("No access token returned by Slack.");

    await saveIntegration({
      type: "slack",
      accessToken: token,
      metadata: { workspace: team?.name, teamId: team?.id, channels: [] },
    });

    return NextResponse.redirect(`${base}/settings?tab=integrations&connected=slack`);
  } catch (err) {
    console.error("[auth/slack/callback] failed:", err);
    return NextResponse.redirect(`${base}/settings?tab=integrations&error=slack`);
  }
}
