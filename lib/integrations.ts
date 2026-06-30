import { google } from "googleapis";
import { WebClient } from "@slack/web-api";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { runAsSystem } from "./tenant";
import type { IntegrationType } from "./types";

/**
 * Integration token storage + provider client factories (Gmail, Slack).
 * Tokens live in the Integration table (one row per type). Metadata holds
 * provider-specific state (connected account, last sync, monitored channels…).
 */

export interface IntegrationMetadata {
  email?: string;
  workspace?: string;
  teamId?: string;
  lastSyncedAt?: string;
  itemsProcessed?: number;
  commitmentsFound?: number;
  autoSync?: boolean;
  channels?: { id: string; name: string; monitored: boolean; lastSyncedAt?: string }[];
  [key: string]: unknown;
}

// --- generic CRUD -----------------------------------------------------------

export async function getIntegration(type: IntegrationType) {
  // findFirst (not findUnique): `type` is unique only per-tenant now, and the
  // tenant interceptor AND-s the active business into the where automatically.
  return prisma.integration.findFirst({ where: { type } });
}

/** All active integrations of a type across EVERY tenant — for crons (system). */
export async function listAllIntegrations(type: IntegrationType) {
  return runAsSystem(() => prisma.integration.findMany({ where: { type, active: true } }));
}

/** Which tenant owns a Slack workspace — for the (sessionless) signed webhook. */
export async function resolveBusinessIdForSlackTeam(teamId: string): Promise<string | null> {
  const rows = await runAsSystem(() =>
    prisma.integration.findMany({ where: { type: "slack", active: true } }),
  );
  const hit = rows.find((r) => (r.metadata as { teamId?: string } | null)?.teamId === teamId);
  return hit?.businessId ?? null;
}

export async function getMetadata(type: IntegrationType): Promise<IntegrationMetadata> {
  const row = await getIntegration(type);
  return (row?.metadata ?? {}) as unknown as IntegrationMetadata;
}

export async function saveIntegration(opts: {
  type: IntegrationType;
  accessToken: string;
  refreshToken?: string | null;
  expiresAt?: Date | null;
  metadata?: IntegrationMetadata;
}) {
  // Scoped find-then-write (upsert can't be used: the unique key is now the
  // composite [businessId, type]). The tenant interceptor scopes the find and
  // stamps businessId on create.
  const existing = await prisma.integration.findFirst({ where: { type: opts.type } });
  if (existing) {
    return prisma.integration.update({
      where: { id: existing.id },
      data: {
        accessToken: opts.accessToken,
        ...(opts.refreshToken ? { refreshToken: opts.refreshToken } : {}),
        expiresAt: opts.expiresAt ?? null,
        ...(opts.metadata ? { metadata: opts.metadata as Prisma.InputJsonValue } : {}),
        active: true,
      },
    });
  }
  return prisma.integration.create({
    data: {
      type: opts.type,
      accessToken: opts.accessToken,
      refreshToken: opts.refreshToken ?? null,
      expiresAt: opts.expiresAt ?? null,
      metadata: (opts.metadata ?? {}) as Prisma.InputJsonValue,
      active: true,
    },
  });
}

export async function mergeMetadata(type: IntegrationType, patch: IntegrationMetadata) {
  const row = await prisma.integration.findFirst({ where: { type } });
  if (!row) return;
  const current = (row.metadata ?? {}) as unknown as IntegrationMetadata;
  await prisma.integration.update({
    where: { id: row.id },
    data: { metadata: { ...current, ...patch } as Prisma.InputJsonValue },
  });
}

export async function disconnectIntegration(type: IntegrationType) {
  // deleteMany is tenant-scoped by the interceptor → only this tenant's row.
  await prisma.integration.deleteMany({ where: { type } });
}

// --- Google / Gmail ---------------------------------------------------------

export const GMAIL_SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/userinfo.email",
  // Phase 9: same Google OAuth app, added scopes for Calendar + Meet (Drive).
  // Existing Gmail users must reconnect once to grant these.
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/drive.readonly",
];

export function hasGoogleConfig(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function googleOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI || "http://localhost:3000/api/auth/google/callback",
  );
}

/**
 * Returns an authorized Gmail client for the stored integration. Persists
 * refreshed access tokens automatically. Throws if Gmail isn't connected.
 */
export async function gmailClient() {
  const integration = await getIntegration("gmail");
  if (!integration) throw new Error("Gmail is not connected.");

  const auth = googleOAuthClient();
  auth.setCredentials({
    access_token: integration.accessToken,
    refresh_token: integration.refreshToken ?? undefined,
    expiry_date: integration.expiresAt ? integration.expiresAt.getTime() : undefined,
  });

  // Persist tokens when the library refreshes them.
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
      .catch((e) => console.error("[gmail] token persist failed:", e));
  });

  return google.gmail({ version: "v1", auth });
}

// --- Slack ------------------------------------------------------------------

export const SLACK_SCOPES = ["channels:history", "channels:read", "users:read", "im:history"];

export function hasSlackConfig(): boolean {
  return Boolean(process.env.SLACK_CLIENT_ID && process.env.SLACK_CLIENT_SECRET);
}

export async function slackClient(): Promise<WebClient> {
  const integration = await getIntegration("slack");
  if (!integration) throw new Error("Slack is not connected.");
  return new WebClient(integration.accessToken);
}

// --- Zoom (Phase 9) ---------------------------------------------------------

export const ZOOM_SCOPES = ["recording:read", "meeting:read", "user:read"];

export function hasZoomConfig(): boolean {
  return Boolean(process.env.ZOOM_CLIENT_ID && process.env.ZOOM_CLIENT_SECRET);
}

export function zoomRedirectUri(): string {
  return process.env.ZOOM_REDIRECT_URI || "http://localhost:3000/api/auth/zoom/callback";
}

/** Basic auth header for Zoom OAuth token endpoints. */
export function zoomBasicAuth(): string {
  const raw = `${process.env.ZOOM_CLIENT_ID}:${process.env.ZOOM_CLIENT_SECRET}`;
  return "Basic " + Buffer.from(raw).toString("base64");
}

// --- Microsoft 365 (Phase 9: Outlook + Calendar + Teams, one OAuth app) -----

/** Delegated Microsoft Graph scopes — one consent covers all three features. */
export const MICROSOFT_SCOPES = [
  "offline_access",
  "User.Read",
  "Mail.Read",
  "Calendars.Read",
  "OnlineMeetings.Read",
  "ChannelMessage.Read.All",
  "Chat.Read",
  "Team.ReadBasic.All",
  "Channel.ReadBasic.All",
];

export function hasMicrosoftConfig(): boolean {
  return Boolean(process.env.MICROSOFT_CLIENT_ID && process.env.MICROSOFT_CLIENT_SECRET);
}

export function microsoftTenant(): string {
  return process.env.MICROSOFT_TENANT_ID || "common";
}

export function microsoftRedirectUri(): string {
  return process.env.MICROSOFT_REDIRECT_URI || "http://localhost:3000/api/auth/microsoft/callback";
}

export function microsoftAuthBase(): string {
  return `https://login.microsoftonline.com/${microsoftTenant()}/oauth2/v2.0`;
}
