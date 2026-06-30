/**
 * Robust WhatsApp chat-export parser.
 *
 * WhatsApp exports two broad line formats:
 *   Android:  [DD/MM/YYYY, HH:MM:SS] Name: message
 *   iOS:      DD/MM/YYYY, HH:MM - Name: message
 *
 * Both may use 12-hour times (with am/pm), 2- or 4-digit years, and either
 * DD/MM or MM/DD ordering depending on the phone's locale. System notices
 * (encryption, joins/leaves) and media placeholders ("<Media omitted>") are
 * detected and excluded from the business messages.
 */

export interface WhatsAppMessage {
  timestamp: Date;
  sender: string;
  message: string;
  isSystemMessage: boolean;
}

export interface WhatsAppParseResult {
  /** Real, non-system messages with media placeholders removed. */
  messages: WhatsAppMessage[];
  participants: string[];
  dateRange: { start: Date | null; end: Date | null };
  totalMessages: number; // count of parsed lines (incl. system)
  format: "android" | "ios" | "mixed" | "unknown";
}

export interface MessageGroup {
  sender: string;
  timestamp: Date;
  messages: string[];
  combined: string;
}

// A line that BEGINS a message. iOS has no leading "[", Android requires it,
// so the two are mutually exclusive and we can try both per line.
const ANDROID_HEADER =
  /^‎?\[(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?\s*(?:[APap]\.?\s?[Mm]\.?)?)\]\s?(.*)$/;
const IOS_HEADER =
  /^‎?(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?\s*(?:[APap]\.?\s?[Mm]\.?)?)\s+-\s+(.*)$/;

const SYSTEM_PATTERNS: RegExp[] = [
  /end-to-end encrypted/i,
  /messages and calls are/i,
  /created (this )?group/i,
  /created group/i,
  /\badded\b/i,
  /\bleft\b/i,
  /\bremoved\b/i,
  /changed the subject/i,
  /changed this group's icon/i,
  /changed the group description/i,
  /changed their phone number/i,
  /changed to \+/i,
  /joined using this group's invite link/i,
  /now an admin/i,
  /no longer an admin/i,
  /security code (with|changed)/i,
  /this message was deleted/i,
  /you deleted this message/i,
  /missed (voice|video) call/i,
  /waiting for this message/i,
  /turned on disappearing messages/i,
  /pinned a message/i,
];

const MEDIA_PLACEHOLDERS: RegExp[] = [
  /^<media omitted>$/i,
  /^‎?(image|video|audio|sticker|gif|document|contact card) omitted$/i,
  /omitted$/i,
  /^null$/i,
];

function looksLikeSystem(message: string): boolean {
  const m = message.trim();
  if (!m) return true;
  if (MEDIA_PLACEHOLDERS.some((re) => re.test(m))) return true;
  return SYSTEM_PATTERNS.some((re) => re.test(m));
}

/** Decide whether dates are day-first (DD/MM) or month-first (MM/DD). */
function detectDayFirst(dateTokens: string[]): boolean {
  for (const tok of dateTokens) {
    const parts = tok.split(/[/.-]/).map((n) => parseInt(n, 10));
    if (parts.length >= 2) {
      if (parts[0] > 12) return true; // first field can only be a day
      if (parts[1] > 12) return false; // second field can only be a day
    }
  }
  return true; // WhatsApp default for most locales is DD/MM
}

function parseDateTime(dateStr: string, timeStr: string, dayFirst: boolean): Date {
  const dp = dateStr.split(/[/.-]/).map((n) => parseInt(n, 10));
  let day: number, month: number, year: number;
  if (dayFirst) {
    [day, month, year] = dp;
  } else {
    [month, day, year] = dp;
  }
  if (year < 100) year += 2000;

  // Time, possibly with am/pm.
  const timeMatch = timeStr
    .trim()
    .match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([APap])?\.?\s?[Mm]?\.?/);
  let hours = 0,
    minutes = 0,
    seconds = 0;
  if (timeMatch) {
    hours = parseInt(timeMatch[1], 10);
    minutes = parseInt(timeMatch[2], 10);
    seconds = timeMatch[3] ? parseInt(timeMatch[3], 10) : 0;
    const ampm = timeMatch[4]?.toLowerCase();
    if (ampm === "p" && hours < 12) hours += 12;
    if (ampm === "a" && hours === 12) hours = 0;
  }
  return new Date(year, (month || 1) - 1, day || 1, hours, minutes, seconds);
}

/** Split "Name: text" into sender + message, or return null if there's no sender. */
function splitSender(rest: string): { sender: string; message: string } | null {
  const idx = rest.indexOf(": ");
  if (idx === -1 || idx > 60) return null;
  const sender = rest.slice(0, idx).trim();
  // Reject "senders" that look like sentences (contain newlines) or are empty.
  if (!sender || sender.includes("\n")) return null;
  return { sender, message: rest.slice(idx + 2) };
}

export function parseWhatsAppExport(text: string): WhatsAppParseResult {
  // Normalize line endings and strip the LTR/RTL marks WhatsApp injects.
  const lines = text.replace(/\r\n?/g, "\n").split("\n");

  // First pass: collect date tokens to decide day-first vs month-first.
  const dateTokens: string[] = [];
  for (const line of lines) {
    const m = ANDROID_HEADER.exec(line) || IOS_HEADER.exec(line);
    if (m) dateTokens.push(m[1]);
  }
  const dayFirst = detectDayFirst(dateTokens);

  const parsed: WhatsAppMessage[] = [];
  let androidHits = 0;
  let iosHits = 0;
  let current: WhatsAppMessage | null = null;

  const pushCurrent = () => {
    if (current) {
      current.message = current.message.replace(/‎/g, "").trim();
      if (!current.isSystemMessage) current.isSystemMessage = looksLikeSystem(current.message);
      parsed.push(current);
      current = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine;
    const androidMatch = ANDROID_HEADER.exec(line);
    const iosMatch = !androidMatch ? IOS_HEADER.exec(line) : null;
    const match = androidMatch || iosMatch;

    if (match) {
      if (androidMatch) androidHits++;
      else iosHits++;
      pushCurrent();

      const [, dateStr, timeStr, rest] = match;
      const timestamp = parseDateTime(dateStr, timeStr, dayFirst);
      const split = splitSender(rest);
      if (split) {
        current = {
          timestamp,
          sender: split.sender,
          message: split.message,
          isSystemMessage: false,
        };
      } else {
        // No "Name:" → system/notice line.
        current = { timestamp, sender: "System", message: rest, isSystemMessage: true };
      }
    } else if (current) {
      // Continuation of a multi-line message.
      current.message += "\n" + line;
    }
    // Lines before the first header (rare) are ignored.
  }
  pushCurrent();

  const realMessages = parsed.filter((m) => !m.isSystemMessage && m.message.trim().length > 0);
  const participants = Array.from(new Set(realMessages.map((m) => m.sender))).sort();
  const timestamps = parsed.map((m) => m.timestamp.getTime()).filter((t) => !isNaN(t));

  const format: WhatsAppParseResult["format"] =
    androidHits && iosHits
      ? "mixed"
      : androidHits
        ? "android"
        : iosHits
          ? "ios"
          : "unknown";

  return {
    messages: realMessages,
    participants,
    dateRange: {
      start: timestamps.length ? new Date(Math.min(...timestamps)) : null,
      end: timestamps.length ? new Date(Math.max(...timestamps)) : null,
    },
    totalMessages: parsed.length,
    format,
  };
}

/** Merge consecutive messages from the same sender within `windowMinutes`. */
export function groupMessages(
  messages: WhatsAppMessage[],
  windowMinutes = 5,
): MessageGroup[] {
  const groups: MessageGroup[] = [];
  const windowMs = windowMinutes * 60_000;

  for (const msg of messages) {
    const last = groups[groups.length - 1];
    if (
      last &&
      last.sender === msg.sender &&
      msg.timestamp.getTime() - last.timestamp.getTime() <= windowMs
    ) {
      last.messages.push(msg.message);
      last.combined += "\n" + msg.message;
    } else {
      groups.push({
        sender: msg.sender,
        timestamp: msg.timestamp,
        messages: [msg.message],
        combined: msg.message,
      });
    }
  }
  return groups;
}

/** Split messages into overlapping windows for batched AI processing. */
export function chunkMessages(
  messages: WhatsAppMessage[],
  size = 30,
  overlap = 5,
): WhatsAppMessage[][] {
  if (messages.length === 0) return [];
  const step = Math.max(1, size - overlap);
  const chunks: WhatsAppMessage[][] = [];
  for (let i = 0; i < messages.length; i += step) {
    chunks.push(messages.slice(i, i + size));
    if (i + size >= messages.length) break;
  }
  return chunks;
}

/** Render a window of messages as a readable transcript for the AI prompt. */
export function formatTranscript(messages: WhatsAppMessage[]): string {
  return messages
    .map((m) => {
      const t = isNaN(m.timestamp.getTime())
        ? ""
        : `[${m.timestamp.toISOString().slice(0, 16).replace("T", " ")}] `;
      return `${t}${m.sender}: ${m.message}`;
    })
    .join("\n");
}
