import { NextResponse } from "next/server";
import {
  hasMicrosoftConfig,
  microsoftAuthBase,
  microsoftRedirectUri,
  MICROSOFT_SCOPES,
} from "@/lib/integrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/auth/microsoft — start the Microsoft 365 OAuth flow. */
export async function GET() {
  if (!hasMicrosoftConfig()) {
    return NextResponse.json(
      { error: "Microsoft OAuth is not configured. Set MICROSOFT_CLIENT_ID / MICROSOFT_CLIENT_SECRET." },
      { status: 503 },
    );
  }
  const url = new URL(`${microsoftAuthBase()}/authorize`);
  url.searchParams.set("client_id", process.env.MICROSOFT_CLIENT_ID as string);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", microsoftRedirectUri());
  url.searchParams.set("response_mode", "query");
  url.searchParams.set("scope", MICROSOFT_SCOPES.join(" "));
  return NextResponse.redirect(url.toString());
}
