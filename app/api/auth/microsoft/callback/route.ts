import { NextRequest, NextResponse } from "next/server";
import {
  hasMicrosoftConfig,
  microsoftAuthBase,
  microsoftRedirectUri,
  saveIntegration,
  mergeMetadata,
} from "@/lib/integrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const back = (req: NextRequest, q: string) =>
  NextResponse.redirect(new URL(`/settings/integrations/microsoft?${q}`, req.url));

/** Decode a JWT payload (no verification — token came over TLS from the IdP). */
function decodeJwt(token: string): Record<string, unknown> {
  try {
    const payload = token.split(".")[1];
    const json = Buffer.from(payload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    return JSON.parse(json);
  } catch {
    return {};
  }
}

/** GET /api/auth/microsoft/callback — exchange code, store the integration. */
export async function GET(req: NextRequest) {
  if (!hasMicrosoftConfig()) return back(req, "error=not_configured");
  const code = new URL(req.url).searchParams.get("code");
  if (!code) return back(req, "error=no_code");

  try {
    const res = await fetch(`${microsoftAuthBase()}/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: microsoftRedirectUri(),
        client_id: process.env.MICROSOFT_CLIENT_ID as string,
        client_secret: process.env.MICROSOFT_CLIENT_SECRET as string,
      }),
    });
    if (!res.ok) throw new Error(`token exchange failed (${res.status})`);
    const tok = (await res.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
      id_token?: string;
    };

    const claims = tok.id_token ? decodeJwt(tok.id_token) : {};
    await saveIntegration({
      type: "microsoft",
      accessToken: tok.access_token,
      refreshToken: tok.refresh_token ?? null,
      expiresAt: tok.expires_in ? new Date(Date.now() + tok.expires_in * 1000) : null,
    });
    await mergeMetadata("microsoft", {
      name: (claims.name as string) ?? null,
      email: (claims.preferred_username as string) ?? (claims.email as string) ?? null,
      tenantId: (claims.tid as string) ?? null,
      userId: (claims.oid as string) ?? null,
      scopes: tok.scope ?? "",
    });

    return back(req, "connected=1");
  } catch {
    return back(req, "error=oauth_failed");
  }
}
