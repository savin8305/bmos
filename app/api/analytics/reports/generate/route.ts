import { NextRequest, NextResponse } from "next/server";
import { isWithinInterval } from "date-fns";
import { prisma } from "@/lib/prisma";
import { computeOverview, periodRange } from "@/lib/analytics";
import { formatINR, effectiveInvoiceStatus } from "@/lib/invoices";
import { isOverdue } from "@/lib/dates";
import type { ReportConfig, ReportType } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Local to this route (a copy also lives in the PDF export route + builder page).
// NOT exported: Next.js route files may only export HTTP handlers + config.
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

/** Build the tabular report for a given config (pure data, no rendering). */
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
    const rows = groupRows(baseRows, columns, config.groupBy, {
      owner: 0,
      client: 2,
      project: 3,
    });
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

/** Group rows by a column and insert a subtotal/count row per group. */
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

/** POST /api/analytics/reports/generate — build a tabular report from a config. */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { config?: unknown };
    const config = parseConfig(body?.config);
    const result = await generateReport(config);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[analytics/reports/generate] failed:", err);
    return NextResponse.json({ error: "Could not generate report." }, { status: 500 });
  }
}
