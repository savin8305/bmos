import { getIntegration, saveIntegration, zoomBasicAuth } from "@/lib/integrations";

/**
 * Phase 9 — Zoom API client (fetch-based, zero deps). Auto-refreshes the access
 * token and exposes thin helpers over the Zoom REST API.
 */

const API = "https://api.zoom.us/v2";
const TOKEN_URL = "https://zoom.us/oauth/token";

/** Returns a valid access token, refreshing (and persisting) if expired. */
export async function getZoomToken(): Promise<string> {
  const integration = await getIntegration("zoom");
  if (!integration) throw new Error("Zoom is not connected.");

  const stillValid = integration.expiresAt && integration.expiresAt.getTime() - Date.now() > 60_000;
  if (stillValid) return integration.accessToken;

  if (!integration.refreshToken) return integration.accessToken;

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: zoomBasicAuth(),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: integration.refreshToken,
    }),
  });
  if (!res.ok) {
    throw new Error(`Zoom token refresh failed (${res.status}).`);
  }
  const tok = (await res.json()) as { access_token: string; refresh_token?: string; expires_in?: number };
  await saveIntegration({
    type: "zoom",
    accessToken: tok.access_token,
    refreshToken: tok.refresh_token ?? integration.refreshToken,
    expiresAt: tok.expires_in ? new Date(Date.now() + tok.expires_in * 1000) : null,
  });
  return tok.access_token;
}

/** Authenticated GET against the Zoom API; retries once on 401 (token rotation). */
export async function zoomGet<T = unknown>(path: string, params?: Record<string, string | number>): Promise<T> {
  const url = new URL(API + path);
  if (params) for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));

  let token = await getZoomToken();
  let res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401) {
    token = await getZoomToken();
    res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  }
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Zoom API ${path} failed (${res.status}): ${text.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

export interface ZoomRecordingFile {
  id?: string;
  file_type?: string; // MP4 | M4A | TRANSCRIPT | CHAT | ...
  recording_type?: string; // audio_transcript | shared_screen_with_speaker_view | ...
  download_url?: string;
  file_size?: number;
}
export interface ZoomMeetingRecording {
  uuid: string;
  id: number;
  topic?: string;
  host_email?: string;
  start_time?: string;
  duration?: number; // minutes
  recording_files?: ZoomRecordingFile[];
}

/** Cloud recordings for the authed user within a date window (YYYY-MM-DD). */
export async function listZoomRecordings(from: string, to: string) {
  return zoomGet<{ meetings: ZoomMeetingRecording[]; next_page_token?: string }>("/users/me/recordings", {
    from,
    to,
    page_size: 300,
  });
}

/** Pick the best file to extract from: pre-made transcript first, else audio/video. */
export function pickRecordingFile(files: ZoomRecordingFile[] = []): {
  transcript?: ZoomRecordingFile;
  media?: ZoomRecordingFile;
} {
  const transcript = files.find(
    (f) => f.file_type === "TRANSCRIPT" || f.recording_type === "audio_transcript",
  );
  const media =
    files.find((f) => f.recording_type === "shared_screen_with_speaker_view" && f.file_type === "MP4") ||
    files.find((f) => f.file_type === "M4A") ||
    files.find((f) => f.file_type === "MP4");
  return { transcript, media };
}

/** Download a recording file (transcript) as text, with the bearer token. */
export async function downloadZoomFile(downloadUrl: string): Promise<string> {
  const token = await getZoomToken();
  const res = await fetch(downloadUrl, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Zoom download failed (${res.status}).`);
  return res.text();
}
