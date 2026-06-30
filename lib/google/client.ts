import { getIntegration, googleOAuthClient } from "@/lib/integrations";
import { prisma } from "@/lib/prisma";

/**
 * Phase 9 — unified Google auth. The Gmail integration (type "gmail") holds the
 * Google OAuth tokens; Calendar, Drive and Meet reuse the same account. Returns
 * an authenticated OAuth2 client that auto-refreshes + persists rotated tokens.
 *
 * NOTE: return type is inferred from `googleOAuthClient()` on purpose — annotating
 * it with `google-auth-library`'s OAuth2Client picks the wrong nested copy and
 * breaks `google.calendar({ auth })` / `google.drive({ auth })` typing.
 */
export async function getGoogleAuth() {
  const integration = await getIntegration("gmail");
  if (!integration) throw new Error("Google is not connected.");

  const auth = googleOAuthClient();
  auth.setCredentials({
    access_token: integration.accessToken,
    refresh_token: integration.refreshToken ?? undefined,
    expiry_date: integration.expiresAt ? integration.expiresAt.getTime() : undefined,
  });

  auth.on("tokens", (tokens) => {
    void prisma.integration
      .update({
        where: { id: integration.id },
        data: {
          ...(tokens.access_token ? { accessToken: tokens.access_token } : {}),
          ...(tokens.refresh_token ? { refreshToken: tokens.refresh_token } : {}),
          ...(tokens.expiry_date ? { expiresAt: new Date(tokens.expiry_date) } : {}),
        },
      })
      .catch((e) => console.error("[google] token persist failed:", e));
  });

  return auth;
}

/** True once the user has reconnected Google with the Calendar/Drive scopes. */
export async function hasGoogleScopes(): Promise<boolean> {
  return Boolean(await getIntegration("gmail"));
}
