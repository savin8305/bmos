import * as chrono from "chrono-node";
import {
  formatDistanceToNowStrict,
  isToday,
  isPast,
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  format,
} from "date-fns";

/**
 * Parse a free-text deadline ("Friday", "next week", "by EOD", "15th",
 * "June 30") into a concrete Date, or null if it can't be understood.
 *
 * chrono handles the heavy lifting; we add a couple of business-specific
 * normalizations ("EOD", "end of day", "COB") and default vague times to 5pm.
 */
export function parseDeadline(raw: string | null | undefined, ref: Date = new Date()): Date | null {
  if (!raw) return null;

  const normalized = raw
    .toLowerCase()
    .replace(/\beod\b/g, "5pm")
    .replace(/\bend of day\b/g, "5pm")
    .replace(/\bcob\b/g, "5pm")
    .replace(/\bclose of business\b/g, "5pm");

  const results = chrono.parse(normalized, ref, { forwardDate: true });
  if (!results.length) return null;

  const result = results[0];
  const date = result.start.date();
  // If no specific time was mentioned, default to 5pm so "Friday" means
  // end-of-day Friday rather than midnight.
  if (!result.start.isCertain("hour")) {
    date.setHours(17, 0, 0, 0);
  }
  return isNaN(date.getTime()) ? null : date;
}

/** Human relative time, e.g. "in 2 days", "yesterday", "in 3 hours". */
export function relativeTime(date: Date | string | null | undefined): string {
  if (!date) return "No deadline";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "No deadline";
  if (isToday(d)) return "Today";
  return formatDistanceToNowStrict(d, { addSuffix: true });
}

/** Absolute date, e.g. "Jun 25, 2026, 5:00 PM". */
export function absoluteTime(date: Date | string | null | undefined): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "";
  return format(d, "MMM d, yyyy, h:mm a");
}

/** A commitment is overdue if it's still open and its deadline has passed. */
export function isOverdue(deadline: Date | string | null | undefined, status: string): boolean {
  if (status === "done" || status === "cancelled") return false;
  if (!deadline) return false;
  const d = typeof deadline === "string" ? new Date(deadline) : deadline;
  if (isNaN(d.getTime())) return false;
  return isPast(d) && !isToday(d);
}

export function isDueToday(deadline: Date | string | null | undefined): boolean {
  if (!deadline) return false;
  const d = typeof deadline === "string" ? new Date(deadline) : deadline;
  if (isNaN(d.getTime())) return false;
  return isToday(d);
}

export const todayRange = () => ({ start: startOfDay(new Date()), end: endOfDay(new Date()) });
export const weekRange = () => ({
  start: startOfWeek(new Date(), { weekStartsOn: 1 }),
  end: endOfWeek(new Date(), { weekStartsOn: 1 }),
});

export function todayLabel(): string {
  return format(new Date(), "EEEE, MMMM d, yyyy");
}

/** Milliseconds at the start of today (used for "due soon" math). */
export function startOfDayLike(): number {
  return startOfDay(new Date()).getTime();
}
