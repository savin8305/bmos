import { cookies } from "next/headers";
import { randomBytes, scryptSync, timingSafeEqual, createHmac } from "crypto";
import type { PlanId } from "./plans";

/**
 * Phase 19 (Stage 1) — Authentication, with ZERO new dependencies.
 *
 * Password hashing uses Node's built-in scrypt (salted, constant-time compare).
 * Sessions are stateless HMAC-signed tokens (JWT-shaped: payload.signature) in
 * an httpOnly cookie — no Session table, no library. The same secret is used by
 * middleware (Web Crypto) to gate routes at the edge.
 */

export const SESSION_COOKIE = "bizmemory_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export function authSecret(): string {
  const s = process.env.AUTH_SECRET;
  const INSECURE_FALLBACK = "bizmemory-dev-insecure-secret-change-me";
  if (process.env.NODE_ENV === "production") {
    if (!s || s.length < 32 || s === INSECURE_FALLBACK) {
      throw new Error("AUTH_SECRET must be set to a strong (>=32 char) secret in production");
    }
    return s;
  }
  if (s && s.length >= 16) return s;
  // Dev fallback so the app boots without config; warn loudly.
  console.warn("[auth] AUTH_SECRET is not set — using an insecure fallback. Set AUTH_SECRET in env.");
  return INSECURE_FALLBACK;
}

// --- password hashing -------------------------------------------------------

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const hashBuf = Buffer.from(hash, "hex");
  const test = scryptSync(password, salt, 64);
  return hashBuf.length === test.length && timingSafeEqual(hashBuf, test);
}

// --- session token (HMAC, base64url payload.signature) ----------------------

export interface SessionPayload {
  uid: string;
  bid: string; // businessId
  plan: PlanId;
  role: string;
  email: string;
  exp: number; // unix seconds
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function sign(data: string): string {
  return createHmac("sha256", authSecret()).update(data).digest("base64url");
}

export function createSessionToken(payload: Omit<SessionPayload, "exp">): string {
  const full: SessionPayload = { ...payload, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS };
  const data = b64url(JSON.stringify(full));
  return `${data}.${sign(data)}`;
}

export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;
  const expected = sign(data);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString()) as SessionPayload;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function sessionCookieOptions(maxAge = SESSION_TTL_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

/** Read + verify the session from the request cookies (server components / routes). */
export function getSession(): SessionPayload | null {
  try {
    const token = cookies().get(SESSION_COOKIE)?.value;
    return verifySessionToken(token);
  } catch {
    return null;
  }
}
