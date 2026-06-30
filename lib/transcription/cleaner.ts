/**
 * Phase 9 — transcript cleaners. Pure functions that normalize the many
 * transcript formats (VTT, SRT, Zoom JSON, Google Meet TXT) into a uniform
 * "[Speaker]: text" plain transcript the extractor can read.
 */

export type TranscriptFormat = "vtt" | "srt" | "json" | "gmeet" | "plain";

/** Collapse consecutive lines from the same speaker; append unlabeled lines. */
function collapse(lines: string[]): string {
  const out: { speaker: string | null; text: string }[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^\[([^\]]+)\]:\s*(.*)$/);
    if (m) {
      const speaker = m[1].trim();
      const text = m[2].trim();
      const last = out[out.length - 1];
      if (last && last.speaker === speaker) last.text += " " + text;
      else out.push({ speaker, text });
    } else {
      const last = out[out.length - 1];
      if (last) last.text += " " + line;
      else out.push({ speaker: null, text: line });
    }
  }
  return out.map((o) => (o.speaker ? `[${o.speaker}]: ${o.text}` : o.text)).join("\n");
}

export function cleanVTT(raw: string): string {
  const lines: string[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    if (/^WEBVTT/i.test(t)) continue;
    if (t.includes("-->")) continue; // timestamp cue
    if (/^\d+$/.test(t)) continue; // cue index
    if (/^(NOTE|STYLE|REGION)\b/.test(t)) continue;
    // <v Speaker>text</v>
    const v = t.match(/^<v\s+([^>]+)>(.*)$/i);
    if (v) {
      lines.push(`[${v[1].trim()}]: ${v[2].replace(/<\/v>/i, "").trim()}`);
      continue;
    }
    // "Speaker: text"
    lines.push(t.replace(/<[^>]+>/g, "").trim());
  }
  return collapse(lines);
}

export function cleanSRT(raw: string): string {
  const lines: string[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    if (/^\d+$/.test(t)) continue; // sequence number
    if (t.includes("-->")) continue; // timestamp
    lines.push(t.replace(/<[^>]+>/g, "").trim());
  }
  return collapse(lines);
}

export function cleanZoomJSON(raw: string): string {
  try {
    const data = JSON.parse(raw);
    // Common shapes: [{speaker,text}], {transcript:"..."}, {timeline:[{users:[],text}]}
    const segments: string[] = [];
    const pushSeg = (speaker: unknown, text: unknown) => {
      const s = speaker ? String(speaker).trim() : "";
      const txt = text ? String(text).trim() : "";
      if (txt) segments.push(s ? `[${s}]: ${txt}` : txt);
    };
    if (Array.isArray(data)) {
      for (const item of data) {
        if (item && typeof item === "object") {
          pushSeg(
            (item as Record<string, unknown>).speaker ??
              (item as Record<string, unknown>).username ??
              (item as Record<string, unknown>).user,
            (item as Record<string, unknown>).text ?? (item as Record<string, unknown>).content,
          );
        }
      }
    } else if (data && typeof data === "object") {
      const obj = data as Record<string, unknown>;
      if (typeof obj.transcript === "string") return cleanVTT(obj.transcript);
      const timeline = (obj.timeline ?? obj.segments) as unknown[] | undefined;
      if (Array.isArray(timeline)) {
        for (const item of timeline) {
          if (item && typeof item === "object") {
            const r = item as Record<string, unknown>;
            pushSeg(r.speaker ?? r.user ?? r.username, r.text ?? r.content);
          }
        }
      }
    }
    return segments.length ? collapse(segments) : raw.trim();
  } catch {
    return raw.trim();
  }
}

/** Google Meet TXT: "Name\n0:01\ntext" blocks separated by blank lines. */
export function cleanGoogleMeetTXT(raw: string): string {
  const blocks = raw.split(/\r?\n\s*\r?\n/);
  const lines: string[] = [];
  for (const block of blocks) {
    const parts = block.split(/\r?\n/).map((p) => p.trim()).filter(Boolean);
    if (parts.length < 2) {
      if (parts[0]) lines.push(parts[0]);
      continue;
    }
    const name = parts[0];
    // second line is usually a timestamp (0:01 / 00:01:02); drop it if so
    const rest = /^\d{1,2}:\d{2}(:\d{2})?$/.test(parts[1]) ? parts.slice(2) : parts.slice(1);
    if (rest.length) lines.push(`[${name}]: ${rest.join(" ")}`);
  }
  return collapse(lines);
}

export function detectFormat(raw: string): TranscriptFormat {
  const t = raw.trim();
  if (/^WEBVTT/i.test(t)) return "vtt";
  if (t.startsWith("{") || t.startsWith("[")) {
    try {
      JSON.parse(t);
      return "json";
    } catch {
      /* not json */
    }
  }
  if (/^\d+\s*\r?\n\d{2}:\d{2}:\d{2},\d{3}\s*-->/m.test(raw)) return "srt";
  // Google Meet TXT heuristic: "Name\n0:01\n..." patterns
  if (/\r?\n\d{1,2}:\d{2}(:\d{2})?\r?\n/.test(raw)) return "gmeet";
  return "plain";
}

export function cleanByFormat(raw: string, format: TranscriptFormat): string {
  switch (format) {
    case "vtt":
      return cleanVTT(raw);
    case "srt":
      return cleanSRT(raw);
    case "json":
      return cleanZoomJSON(raw);
    case "gmeet":
      return cleanGoogleMeetTXT(raw);
    default:
      return raw.trim();
  }
}

/** Unique speaker names from a cleaned "[Name]: ..." transcript. */
export function extractSpeakers(cleaned: string): string[] {
  const set = new Set<string>();
  for (const m of cleaned.matchAll(/^\[([^\]]+)\]:/gm)) set.add(m[1].trim());
  return Array.from(set);
}
