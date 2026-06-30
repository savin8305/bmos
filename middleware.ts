import { NextResponse, type NextRequest } from "next/server";
import { isMarketingPath } from "@/lib/marketing";

/**
 * Phase 19 (Stage 1) — route protection at the edge.
 *
 * Verifies the HMAC-signed session cookie (same format as lib/auth.ts, but using
 * Web Crypto so it runs on the edge). Unauthenticated page requests redirect to
 * /login; unauthenticated API requests get 401. The public marketing site, auth,
 * health, cron, and webhook routes stay public.
 */

const SESSION_COOKIE = "bizmemory_session";

function isPublic(path: string): boolean {
  if (isMarketingPath(path)) return true; // the whole public marketing site
  if (path === "/login" || path === "/signup") return true;
  if (path.startsWith("/api/auth/")) return true;
  if (path.startsWith("/api/cron/")) return true; // protected by CRON_SECRET
  if (path.startsWith("/api/webhooks/")) return true; // protected by signatures
  if (path === "/api/health") return true;
  return false;
}

function authSecret(): string {
  const s = process.env.AUTH_SECRET;
  const INSECURE_FALLBACK = "bizmemory-dev-insecure-secret-change-me";
  if (process.env.NODE_ENV === "production") {
    if (!s || s.length < 32 || s === INSECURE_FALLBACK) {
      throw new Error("AUTH_SECRET must be set to a strong (>=32 char) secret in production");
    }
    return s;
  }
  if (s && s.length >= 16) return s;
  return INSECURE_FALLBACK;
}

function b64urlToBytes(s: string): Uint8Array {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToB64url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function isValidSession(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const [data, sig] = token.split(".");
  if (!data || !sig) return false;
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(authSecret()),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const expected = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
    if (bytesToB64url(expected) !== sig) return false;
    const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(data))) as { exp?: number };
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return false;
    return true;
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (isPublic(pathname)) return NextResponse.next();

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (await isValidSession(token)) return NextResponse.next();

  // Unauthenticated.
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(pathname)}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Run on everything except Next internals and static files.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|woff2?)$).*)"],
};
