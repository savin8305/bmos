import { differenceInCalendarDays } from "date-fns";

/** Indian-format currency, e.g. ₹1,18,000. */
export function formatINR(amount: number, currency = "INR"): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount || 0);
  } catch {
    return `₹${Math.round(amount || 0).toLocaleString("en-IN")}`;
  }
}

export type InvoiceStatus =
  | "unpaid"
  | "partial"
  | "paid"
  | "overdue"
  | "disputed"
  | "written_off";

interface InvoiceLike {
  dueDate: Date | string;
  status: string;
  amount: number;
  paidAmount: number;
}

/** Whole days past the due date (0 if not yet due or already paid). */
export function daysOverdue(inv: InvoiceLike, now: Date = new Date()): number {
  if (inv.status === "paid" || inv.status === "written_off") return 0;
  const due = typeof inv.dueDate === "string" ? new Date(inv.dueDate) : inv.dueDate;
  const d = differenceInCalendarDays(now, due);
  return d > 0 ? d : 0;
}

/** Display status accounting for past-due unpaid/partial invoices. */
export function effectiveInvoiceStatus(inv: InvoiceLike, now: Date = new Date()): InvoiceStatus {
  const s = inv.status as InvoiceStatus;
  if ((s === "unpaid" || s === "partial") && daysOverdue(inv, now) > 0) return "overdue";
  return s;
}

export const AGING_BUCKETS = ["Current", "1-30", "31-60", "61-90", "90+"] as const;
export type AgingBucket = (typeof AGING_BUCKETS)[number];

export function agingBucket(inv: InvoiceLike, now: Date = new Date()): AgingBucket {
  const d = daysOverdue(inv, now);
  if (d <= 0) return "Current";
  if (d <= 30) return "1-30";
  if (d <= 60) return "31-60";
  if (d <= 90) return "61-90";
  return "90+";
}

/**
 * Risk score (0–100) for an unpaid/partial invoice, per the spec rubric.
 * `clientHadLate` / `clientGoodHistory` come from the client's other invoices.
 */
export function computeInvoiceRisk(
  inv: InvoiceLike,
  opts: { clientHadLate?: boolean; clientGoodHistory?: boolean } = {},
  now: Date = new Date(),
): { score: number; reason: string } {
  const d = daysOverdue(inv, now);
  let score = 0;
  const reasons: string[] = [];

  if (d >= 60) {
    score += 90;
    reasons.push(`${d} days overdue`);
  } else if (d >= 31) {
    score += 70;
    reasons.push(`${d} days overdue`);
  } else if (d >= 16) {
    score += 50;
    reasons.push(`${d} days overdue`);
  } else if (d >= 1) {
    score += 30;
    reasons.push(`${d} days overdue`);
  }

  if (opts.clientHadLate) {
    score += 10;
    reasons.push("client has paid late before");
  }
  if (inv.amount > 100_000) {
    score += 10;
    reasons.push("high value (> ₹1,00,000)");
  }
  if (opts.clientGoodHistory) {
    score -= 10;
    reasons.push("client usually pays on time");
  }

  score = Math.max(0, Math.min(100, score));
  return { score, reason: reasons.join("; ") || "on track" };
}
