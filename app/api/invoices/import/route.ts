import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseCSV, parseFlexibleDate } from "@/lib/csv";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ParsedRow {
  invoiceNumber: string;
  clientName: string;
  amount: number;
  issueDate: string | null;
  dueDate: string | null;
  status: string;
  description: string;
  error?: string;
}

const HEADER_ALIASES: Record<string, string[]> = {
  invoiceNumber: ["invoice number", "invoice no", "invoice#", "invoiceno", "number", "inv"],
  clientName: ["client name", "client", "party", "customer", "account"],
  amount: ["amount", "total", "value"],
  issueDate: ["issue date", "issuedate", "date", "invoice date"],
  dueDate: ["due date", "duedate", "due"],
  status: ["status"],
  description: ["description", "narration", "notes"],
};

function buildColumnMap(header: string[]): Record<string, number> {
  const map: Record<string, number> = {};
  header.forEach((h, i) => {
    const key = h.trim().toLowerCase();
    for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
      if (aliases.includes(key) && map[field] === undefined) map[field] = i;
    }
  });
  return map;
}

function parseRows(csv: string): ParsedRow[] {
  const rows = parseCSV(csv);
  if (rows.length === 0) return [];
  const col = buildColumnMap(rows[0]);
  const hasHeader = Object.keys(col).length >= 3;
  const dataRows = hasHeader ? rows.slice(1) : rows;
  // Fallback to positional mapping if no recognizable header.
  const idx = hasHeader
    ? col
    : { invoiceNumber: 0, clientName: 1, amount: 2, issueDate: 3, dueDate: 4, status: 5, description: 6 };

  return dataRows.map((r) => {
    const get = (k: string) => (idx[k] !== undefined ? (r[idx[k]] ?? "").trim() : "");
    const amount = parseFloat(get("amount").replace(/[^\d.-]/g, ""));
    const issue = parseFlexibleDate(get("issueDate"));
    const due = parseFlexibleDate(get("dueDate"));
    const row: ParsedRow = {
      invoiceNumber: get("invoiceNumber"),
      clientName: get("clientName"),
      amount: isNaN(amount) ? 0 : amount,
      issueDate: issue ? issue.toISOString() : null,
      dueDate: due ? due.toISOString() : null,
      status: get("status").toLowerCase() || "unpaid",
      description: get("description"),
    };
    if (!row.invoiceNumber || !row.clientName || !row.amount || !row.dueDate) {
      row.error = "Missing invoice number, client, amount, or due date.";
    }
    return row;
  });
}

/**
 * POST /api/invoices/import
 * Body: { csv: string, commit?: boolean }.
 * commit=false (default) → returns a parsed preview; commit=true → upserts by invoiceNumber.
 */
export async function POST(req: NextRequest) {
  let body: { csv?: string; commit?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (!body.csv || !body.csv.trim()) {
    return NextResponse.json({ error: "No CSV content provided." }, { status: 400 });
  }

  const rows = parseRows(body.csv);
  if (!body.commit) {
    return NextResponse.json({ preview: rows, total: rows.length });
  }

  let imported = 0;
  let updated = 0;
  let skipped = 0;
  for (const row of rows) {
    if (row.error || !row.dueDate) {
      skipped++;
      continue;
    }
    try {
      const client = await prisma.client.findFirst({
        where: { name: { equals: row.clientName, mode: "insensitive" } },
      });
      const data = {
        invoiceNumber: row.invoiceNumber,
        clientName: row.clientName,
        clientId: client?.id ?? null,
        amount: row.amount,
        issueDate: row.issueDate ? new Date(row.issueDate) : new Date(row.dueDate),
        dueDate: new Date(row.dueDate),
        status: row.status,
        description: row.description || null,
        source: "manual",
      };
      const existing = await prisma.invoice.findFirst({ where: { invoiceNumber: row.invoiceNumber } });
      if (existing) {
        await prisma.invoice.update({ where: { id: existing.id }, data });
        updated++;
      } else {
        await prisma.invoice.create({ data });
        imported++;
      }
    } catch (err) {
      console.error("[invoices/import] row failed:", err);
      skipped++;
    }
  }

  return NextResponse.json({ imported, updated, skipped, total: rows.length });
}
