import { NextResponse } from "next/server";
import { hasZoomConfig, zoomRedirectUri } from "@/lib/integrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/auth/zoom — start the Zoom OAuth flow. */
export async function GET() {
  if (!hasZoomConfig()) {
    return NextResponse.json(
      { error: "Zoom OAuth is not configured. Set ZOOM_CLIENT_ID / ZOOM_CLIENT_SECRET." },
      { status: 503 },
    );
  }
  const url = new URL("https://zoom.us/oauth/authorize");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", process.env.ZOOM_CLIENT_ID as string);
  url.searchParams.set("redirect_uri", zoomRedirectUri());
  return NextResponse.redirect(url.toString());
}
