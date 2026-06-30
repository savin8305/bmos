import { google } from "googleapis";
import { getGoogleAuth } from "./client";

/**
 * Phase 9 — Google Drive helpers for Google Meet recordings/transcripts.
 * Meet saves recordings (.mp4) and, when enabled, transcripts (.txt) to a
 * "Meet Recordings" folder. We read transcripts (audio→Whisper is deferred).
 */

export interface DriveFile {
  id: string;
  name: string;
  createdTime: string;
  size?: string;
  mimeType?: string;
}

export async function searchDriveFiles(q: string, pageSize = 50): Promise<DriveFile[]> {
  const auth = await getGoogleAuth();
  const drive = google.drive({ version: "v3", auth });
  const res = await drive.files.list({
    q,
    orderBy: "createdTime desc",
    pageSize,
    fields: "files(id,name,createdTime,size,mimeType)",
    spaces: "drive",
  });
  return (res.data.files ?? []).filter((f): f is DriveFile => Boolean(f.id && f.name && f.createdTime));
}

/** Download a small text file (transcript) as UTF-8. */
export async function downloadDriveTextFile(fileId: string): Promise<string> {
  const auth = await getGoogleAuth();
  const drive = google.drive({ version: "v3", auth });
  const res = await drive.files.get({ fileId, alt: "media" }, { responseType: "text" });
  return typeof res.data === "string" ? res.data : String(res.data ?? "");
}
