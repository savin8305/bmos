import { NextResponse } from "next/server";
import { hasSlackConfig, SLACK_SCOPES } from "@/lib/integrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/auth/slack — start the Slack OAuth flow. */
export async function GET() {
  if (!hasSlackConfig()) {
    return NextResponse.json(
      { error: "Slack OAuth is not configured. Set SLACK_CLIENT_ID / SLACK_CLIENT_SECRET." },
      { status: 503 },
    );
  }
  const redirectUri =
    process.env.SLACK_REDIRECT_URI || "http://localhost:3000/api/auth/slack/callback";
  const url =
    `https://slack.com/oauth/v2/authorize?client_id=${encodeURIComponent(process.env.SLACK_CLIENT_ID!)}` +
    `&scope=${encodeURIComponent(SLACK_SCOPES.join(","))}` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}`;
  return NextResponse.redirect(url);
}
