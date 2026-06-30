import { NextRequest } from "next/server";

/**
 * Authorize a cron request. If CRON_SECRET is set, the caller must supply it
 * via `Authorization: Bearer <secret>` (Vercel Cron) or `?secret=<secret>`.
 * In production a missing/empty secret is treated as UNAUTHORIZED (fail closed).
 * In dev/test a missing secret authorizes with a loud warning so manual cron
 * testing still works.
 */
export function isCronAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") return false;
    console.warn("[cron] CRON_SECRET is not set — allowing request (dev only). Set CRON_SECRET in env.");
    return true;
  }
  const auth = req.headers.get("authorization");
  const fromHeader = auth?.startsWith("Bearer ") ? auth.slice(7) : null;
  const fromQuery = req.nextUrl.searchParams.get("secret");
  return fromHeader === secret || fromQuery === secret;
}
