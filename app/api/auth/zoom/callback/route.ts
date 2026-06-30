import { NextRequest, NextResponse } from "next/server";
import { hasZoomConfig, zoomBasicAuth, zoomRedirectUri, saveIntegration, mergeMetadata } from "@/lib/integrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const back = (req: NextRequest, q: string) =>
  NextResponse.redirect(new URL(`/settings/integrations/zoom?${q}`, req.url));

/** GET /api/auth/zoom/callback — exchange the code, store the integration. */
export async function GET(req: NextRequest) {
  if (!hasZoomConfig()) return back(req, "error=not_configured");
  const code = new URL(req.url).searchParams.get("code");
  if (!code) return back(req, "error=no_code");

  try {
    const res = await fetch("https://zoom.us/oauth/token", {
      method: "POST",
      headers: { Authorization: zoomBasicAuth(), "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: zoomRedirectUri() }),
    });
    if (!res.ok) throw new Error(`token exchange failed (${res.status})`);
    const tok = (await res.json()) as { access_token: string; refresh_token?: string; expires_in?: number };

    await saveIntegration({
      type: "zoom",
      accessToken: tok.access_token,
      refreshToken: tok.refresh_token ?? null,
      expiresAt: tok.expires_in ? new Date(Date.now() + tok.expires_in * 1000) : null,
    });

    // Best-effort account info for the settings UI.
    try {
      const u = await fetch("https://api.zoom.us/v2/users/me", {
        headers: { Authorization: `Bearer ${tok.access_token}` },
      });
      if (u.ok) {
        const user = (await u.json()) as {
          email?: string;
          account_id?: string;
          first_name?: string;
          last_name?: string;
          type?: number;
        };
        await mergeMetadata("zoom", {
          email: user.email,
          accountId: user.account_id,
          userName: [user.first_name, user.last_name].filter(Boolean).join(" ") || user.email,
          zoomPlan: user.type === 1 ? "Basic" : user.type === 2 ? "Licensed" : String(user.type ?? ""),
        });
      }
    } catch {
      /* non-fatal */
    }

    return back(req, "connected=1");
  } catch {
    return back(req, "error=oauth_failed");
  }
}
