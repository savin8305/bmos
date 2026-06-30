import { NextRequest, NextResponse } from "next/server";
import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";
import { isWithinInterval, format } from "date-fns";
import { prisma } from "@/lib/prisma";
import { computeOverview, periodRange } from "@/lib/analytics";
import { formatINR, effectiveInvoiceStatus } from "@/lib/invoices";
import { isOverdue } from "@/lib/dates";
import type { ReportConfig, ReportType } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ReportResult {
  title: string;
  columns: string[];
  rows: (string | number)[][];
  summary: Record<string, string | number>;
}

const TITLES: Record<ReportType, string> = {
  commitments: "Commitments Report",
  invoices: "Invoices & Collections Report",
  clients: "Client Health Report",
  team: "Team Performance Report",
  executive: "Executive Summary",
};

function parseConfig(raw: unknown): ReportConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const types: ReportType[] = ["commitments", "invoices", "clients", "team", "executive"];
  const type = types.includes(r.type as ReportType) ? (r.type as ReportType) : "commitments";
  const f = (r.filters && typeof r.filters === "object" ? r.filters : {}) as Record<string, unknown>;
  return {
    type,
    from: r.from ? String(r.from) : undefined,
    to: r.to ? String(r.to) : undefined,
    filters: {
      client: f.client ? String(f.client) : undefined,
      owner: f.owner ? String(f.owner) : undefined,
      project: f.project ? String(f.project) : undefined,
      status: f.status ? String(f.status) : undefined,
      source: f.source ? String(f.source) : undefined,
    },
    groupBy: (r.groupBy as ReportConfig["groupBy"]) ?? "none",
    columns: Array.isArray(r.columns) ? (r.columns as string[]) : undefined,
  };
}

const matches = (value: string | null | undefined, filter?: string) =>
  !filter || (value ?? "").toLowerCase().includes(filter.toLowerCase());

const dateInRange = (d: Date | string | null | undefined, from?: Date, to?: Date) => {
  if (!from || !to) return true;
  if (!d) return false;
  return isWithinInterval(new Date(d), { start: from, end: to });
};

async function loadAnalyticsData() {
  const [commitments, invoices, clients, projects, payments] = await Promise.all([
    prisma.commitment.findMany(),
    prisma.invoice.findMany(),
    prisma.client.findMany(),
    prisma.project.findMany(),
    prisma.paymentHistory.findMany(),
  ]);
  return { commitments, invoices, clients, projects, payments };
}

function groupRows(
  rows: (string | number)[][],
  columns: string[],
  groupBy: ReportConfig["groupBy"],
  colIndex: Record<string, number>,
): (string | number)[][] {
  if (!groupBy || groupBy === "none") return rows;
  const idx = colIndex[groupBy];
  if (idx === undefined) return rows;
  const groups = new Map<string, (string | number)[][]>();
  for (const row of rows) {
    const key = String(row[idx] ?? "—");
    const arr = groups.get(key) ?? [];
    arr.push(row);
    groups.set(key, arr);
  }
  const out: (string | number)[][] = [];
  for (const [key, groupRowsArr] of groups) {
    for (const r of groupRowsArr) out.push(r);
    const subtotal: (string | number)[] = columns.map(() => "");
    subtotal[0] = `${key} — ${groupRowsArr.length} item${groupRowsArr.length === 1 ? "" : "s"}`;
    out.push(subtotal);
  }
  return out;
}

/** Build the tabular report for a given config (mirrors the generate route). */
async function generateReport(config: ReportConfig): Promise<ReportResult> {
  const title = TITLES[config.type];
  const hasRange = !!(config.from && config.to);
  const from = config.from ? new Date(config.from) : undefined;
  const to = config.to ? new Date(config.to) : undefined;
  const filters = config.filters ?? {};

  if (config.type === "commitments") {
    const commitments = await prisma.commitment.findMany({ orderBy: { createdAt: "desc" } });
    const filtered = commitments.filter(
      (c) =>
        matches(c.owner, filters.owner) &&
        matches(c.client, filters.client) &&
        matches(c.project, filters.project) &&
        matches(c.status, filters.status) &&
        matches(c.sourceType, filters.source) &&
        dateInRange(c.createdAt, from, to),
    );
    const columns = ["Owner", "Task", "Client", "Project", "Deadline", "Status", "Priority"];
    const baseRows: (string | number)[][] = filtered.map((c) => [
      c.owner,
      c.task,
      c.client ?? "—",
      c.project ?? "—",
      c.deadline ? new Date(c.deadline).toISOString().slice(0, 10) : "—",
      c.status,
      c.priority,
    ]);
    const rows = groupRows(baseRows, columns, config.groupBy, { owner: 0, client: 2, project: 3 });
    return {
      title,
      columns,
      rows,
      summary: {
        Total: filtered.length,
        Open: filtered.filter((c) => c.status === "open").length,
        Overdue: filtered.filter((c) => isOverdue(c.deadline, c.status) || c.status === "overdue").length,
        Completed: filtered.filter((c) => c.status === "done").length,
      },
    };
  }

  if (config.type === "invoices") {
    const invoices = await prisma.invoice.findMany({ orderBy: { issueDate: "desc" } });
    const filtered = invoices.filter(
      (i) =>
        matches(i.clientName, filters.client) &&
        matches(i.status, filters.status) &&
        dateInRange(i.issueDate, from, to),
    );
    const columns = ["Invoice No", "Client", "Amount", "Issue", "Due", "Status", "Paid"];
    const baseRows: (string | number)[][] = filtered.map((i) => [
      i.invoiceNumber,
      i.clientName,
      formatINR(i.amount, i.currency),
      new Date(i.issueDate).toISOString().slice(0, 10),
      new Date(i.dueDate).toISOString().slice(0, 10),
      effectiveInvoiceStatus(i),
      formatINR(i.paidAmount, i.currency),
    ]);
    const rows = groupRows(baseRows, columns, config.groupBy, { client: 1 });
    const totalInvoiced = filtered.reduce((s, i) => s + i.amount, 0);
    const totalPaid = filtered.reduce((s, i) => s + i.paidAmount, 0);
    return {
      title,
      columns,
      rows,
      summary: {
        Invoices: filtered.length,
        "Total Invoiced": formatINR(totalInvoiced),
        "Total Collected": formatINR(totalPaid),
        Outstanding: formatINR(totalInvoiced - totalPaid),
      },
    };
  }

  if (config.type === "clients") {
    const [clients, commitments, invoices] = await Promise.all([
      prisma.client.findMany({ orderBy: { riskScore: "desc" } }),
      prisma.commitment.findMany({ select: { clientId: true, client: true, status: true } }),
      prisma.invoice.findMany({ select: { clientId: true, clientName: true, amount: true, paidAmount: true } }),
    ]);
    const columns = ["Name", "Status", "Risk Score", "Open Commitments", "Outstanding"];
    const filtered = clients.filter((c) => matches(c.name, filters.client));
    const baseRows: (string | number)[][] = filtered.map((c) => {
      const openCommits = commitments.filter(
        (m) => (m.clientId === c.id || m.client === c.name) && (m.status === "open" || m.status === "overdue"),
      ).length;
      const outstanding = invoices
        .filter((i) => i.clientId === c.id || i.clientName === c.name)
        .reduce((s, i) => s + (i.amount - i.paidAmount), 0);
      return [c.name, c.status, c.riskScore, openCommits, formatINR(outstanding)];
    });
    const rows = groupRows(baseRows, columns, config.groupBy, {});
    return {
      title,
      columns,
      rows,
      summary: {
        Clients: filtered.length,
        "At Risk": filtered.filter((c) => c.riskScore >= 60 || c.status === "at-risk").length,
        Churned: filtered.filter((c) => c.status === "churned").length,
      },
    };
  }

  if (config.type === "team") {
    const data = await loadAnalyticsData();
    const range = periodRange(hasRange ? "custom" : "30d", config.from, config.to);
    const overview = computeOverview(data, range);
    const columns = ["Member", "Assigned", "Completed", "Overdue", "Completion %", "Avg Days"];
    const members = overview.team.byOwner.filter((m) => matches(m.name, filters.owner));
    const baseRows: (string | number)[][] = members.map((m) => [
      m.name,
      m.assigned,
      m.completed,
      m.overdue,
      `${m.completionRate}%`,
      m.avgDays,
    ]);
    const rows = groupRows(baseRows, columns, config.groupBy, { owner: 0 });
    return {
      title,
      columns,
      rows,
      summary: {
        Members: members.length,
        Assigned: members.reduce((s, m) => s + m.assigned, 0),
        Completed: members.reduce((s, m) => s + m.completed, 0),
        Overdue: members.reduce((s, m) => s + m.overdue, 0),
      },
    };
  }

  // executive
  const data = await loadAnalyticsData();
  const range = periodRange(hasRange ? "custom" : "30d", config.from, config.to);
  const overview = computeOverview(data, range);
  return {
    title,
    columns: [],
    rows: [],
    summary: {
      Period: overview.period.label,
      "Commitments (total)": overview.commitments.total,
      "Completion Rate": `${overview.commitments.completionRate}%`,
      Overdue: overview.commitments.overdue,
      "Total Invoiced": formatINR(overview.invoices.totalInvoiced),
      "Total Collected": formatINR(overview.invoices.totalCollected),
      "Collection Rate": `${overview.invoices.collectionRate}%`,
      "Overdue Amount": formatINR(overview.invoices.totalOverdue),
      "Active Clients": overview.clients.active,
      "At-Risk Clients": overview.clients.atRisk,
    },
  };
}

const styles = StyleSheet.create({
  page: { padding: 32, fontSize: 9, fontFamily: "Helvetica", color: "#0f172a" },
  title: { fontSize: 18, fontFamily: "Helvetica-Bold", marginBottom: 4 },
  range: { fontSize: 10, color: "#64748b", marginBottom: 16 },
  table: { borderWidth: 1, borderColor: "#e2e8f0", borderRadius: 4, marginBottom: 16 },
  headerRow: { flexDirection: "row", backgroundColor: "#f1f5f9", borderBottomWidth: 1, borderBottomColor: "#e2e8f0" },
  row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#f1f5f9" },
  cell: { flex: 1, padding: 5 },
  headerCell: { flex: 1, padding: 5, fontFamily: "Helvetica-Bold" },
  sectionTitle: { fontSize: 12, fontFamily: "Helvetica-Bold", marginBottom: 6 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  summaryLabel: { color: "#64748b" },
  summaryValue: { fontFamily: "Helvetica-Bold" },
});

function buildDocument(result: ReportResult, config: ReportConfig) {
  const rangeLabel =
    config.from && config.to
      ? `${format(new Date(config.from), "dd MMM yyyy")} – ${format(new Date(config.to), "dd MMM yyyy")}`
      : "All time";

  const headerCells = result.columns.map((c, i) =>
    React.createElement(Text, { key: `h-${i}`, style: styles.headerCell }, c),
  );
  const headerRow =
    result.columns.length > 0
      ? React.createElement(View, { style: styles.headerRow }, headerCells)
      : null;

  const dataRows = result.rows.map((row, ri) =>
    React.createElement(
      View,
      { key: `r-${ri}`, style: styles.row },
      row.map((cell, ci) => React.createElement(Text, { key: `c-${ri}-${ci}`, style: styles.cell }, String(cell))),
    ),
  );

  const table =
    result.columns.length > 0
      ? React.createElement(View, { style: styles.table }, headerRow, ...dataRows)
      : null;

  const summaryRows = Object.entries(result.summary).map(([label, value], i) =>
    React.createElement(
      View,
      { key: `s-${i}`, style: styles.summaryRow },
      React.createElement(Text, { style: styles.summaryLabel }, label),
      React.createElement(Text, { style: styles.summaryValue }, String(value)),
    ),
  );

  const content = [
    React.createElement(Text, { key: "title", style: styles.title }, result.title),
    React.createElement(Text, { key: "range", style: styles.range }, rangeLabel),
    table,
    React.createElement(Text, { key: "summary-title", style: styles.sectionTitle }, "Summary"),
    ...summaryRows,
  ];

  return React.createElement(
    Document,
    {},
    React.createElement(Page, { size: "A4", style: styles.page }, ...content),
  );
}

/** POST /api/analytics/reports/export/pdf — render the report as a PDF. */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { config?: unknown };
    const config = parseConfig(body?.config);
    const result = await generateReport(config);
    const doc = buildDocument(result, config);
    const buffer = await renderToBuffer(doc);
    // Wrap the Node Buffer in a Uint8Array so it satisfies the BodyInit type.
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "attachment; filename=report.pdf",
      },
    });
  } catch (err) {
    console.error("[analytics/reports/export/pdf] failed:", err);
    return NextResponse.json({ error: "Could not export PDF." }, { status: 500 });
  }
}
