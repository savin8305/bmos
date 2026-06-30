import {
  getIntegration,
  saveIntegration,
  microsoftAuthBase,
  MICROSOFT_SCOPES,
} from "@/lib/integrations";

/**
 * Phase 9 — shared Microsoft Graph client (fetch-based, zero deps). Used by
 * Outlook email, Outlook calendar, and Teams. Auto-refreshes the access token.
 */

const GRAPH = "https://graph.microsoft.com/v1.0";

/** Returns a valid Graph access token, refreshing + persisting if expired. */
export async function getMicrosoftToken(): Promise<string> {
  const integration = await getIntegration("microsoft");
  if (!integration) throw new Error("Microsoft is not connected.");

  const valid = integration.expiresAt && integration.expiresAt.getTime() - Date.now() > 60_000;
  if (valid) return integration.accessToken;
  if (!integration.refreshToken) return integration.accessToken;

  const res = await fetch(`${microsoftAuthBase()}/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: integration.refreshToken,
      client_id: process.env.MICROSOFT_CLIENT_ID as string,
      client_secret: process.env.MICROSOFT_CLIENT_SECRET as string,
      scope: MICROSOFT_SCOPES.join(" "),
    }),
  });
  if (!res.ok) throw new Error(`Microsoft token refresh failed (${res.status}).`);
  const tok = (await res.json()) as { access_token: string; refresh_token?: string; expires_in?: number };
  await saveIntegration({
    type: "microsoft",
    accessToken: tok.access_token,
    refreshToken: tok.refresh_token ?? integration.refreshToken,
    expiresAt: tok.expires_in ? new Date(Date.now() + tok.expires_in * 1000) : null,
  });
  return tok.access_token;
}

/** Authenticated Graph GET (retries once on 401 after a token refresh). */
export async function graphGet<T = unknown>(endpoint: string, params?: Record<string, string>): Promise<T> {
  const url = new URL(GRAPH + endpoint);
  if (params) for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  let token = await getMicrosoftToken();
  let res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401) {
    token = await getMicrosoftToken();
    res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  }
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Graph ${endpoint} failed (${res.status}): ${text.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

/** GET that follows @odata.nextLink and concatenates every page's `value`. */
export async function graphGetAll<T = unknown>(
  endpoint: string,
  params?: Record<string, string>,
  maxPages = 20,
): Promise<T[]> {
  const out: T[] = [];
  const url = new URL(GRAPH + endpoint);
  if (params) for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  let next: string | null = url.toString();
  let pages = 0;
  while (next && pages < maxPages) {
    let token = await getMicrosoftToken();
    let res: Response = await fetch(next, { headers: { Authorization: `Bearer ${token}` } });
    if (res.status === 401) {
      token = await getMicrosoftToken();
      res = await fetch(next, { headers: { Authorization: `Bearer ${token}` } });
    }
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Graph ${endpoint} failed (${res.status}): ${text.slice(0, 200)}`);
    }
    const json = (await res.json()) as { value?: T[]; "@odata.nextLink"?: string };
    if (Array.isArray(json.value)) out.push(...json.value);
    next = json["@odata.nextLink"] ?? null;
    pages++;
  }
  return out;
}
